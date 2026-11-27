import {
  DIGITAL_PAYMENT_KIND, enabledLangs, gatewayAmountMatches, isDigitalLang, isValidEmail, isValidSlug,
  newDigitalOrderNo, parseAttribution, productNameFor, renderDigitalEmail, type DigitalLang,
} from "./digitalProductPolicy";

/**
 * Checkout, payment settlement and download authorization for digital products.
 *
 * This file holds the decisions and takes its database and payment gateway as arguments
 * (`DigitalStore`, `DigitalGateway`), so it never imports the database itself. Production
 * wiring is in digitalProductStore.ts; digitalProductCore.test.ts runs the same code
 * against an in-memory store.
 *
 * It never touches courses, plans or enrollments: a buyer gets download rights only.
 */
export type CoreProduct = {
  id: number; slug: string; name: string; nameEn: string | null; priceUsdCents: number;
  status: "draft" | "active" | "archived"; langZhEnabled: boolean; langEnEnabled: boolean;
};
export type CoreUser = { id: number; name: string; email: string; isActive: boolean };
export type CorePurchase = {
  id: number; orderNo: string; userId: number | null; productId: number; lang: DigitalLang;
  productName: string; priceUsdCents: number; gateway: "airwallex" | "stripe"; gatewayPaymentId: string | null;
  status: "pending" | "paid" | "refunded" | "duplicate";
  buyerName: string; buyerEmail: string; buyerPasswordHash: string | null; accountExisting: boolean | null;
};
export type CoreFile = { id: number; productId: number; lang: DigitalLang; fileName: string; storagePath: string; contentType: string; sizeBytes: number };

/** Operations that must run inside one database transaction. */
export interface DigitalTx {
  /** Row lock: concurrent settlements of the same order wait here. */
  lockPurchase(id: number): Promise<CorePurchase | null>;
  findUserByEmail(email: string): Promise<CoreUser | null>;
  /** Must return the existing account instead of failing when the email was just registered. */
  createUser(input: { name: string; email: string; passwordHash: string }): Promise<CoreUser>;
  activateUser(userId: number): Promise<void>;
  hasPaidPurchase(userId: number, productId: number, lang: DigitalLang): Promise<boolean>;
  markPaid(id: number, input: { userId: number; accountExisting: boolean; paidAt: Date }): Promise<void>;
  markDuplicate(id: number, input: { userId: number; accountExisting: boolean; paidAt: Date }): Promise<void>;
  getProduct(id: number): Promise<CoreProduct | null>;
  getEmailTemplate(productId: number, lang: DigitalLang): Promise<{ subject: string; body: string } | null>;
  /** Durable outbox insert, unique per eventKey. Returns the notification id. */
  enqueueEmail(input: { eventKey: string; reference: string; userId: number; to: string; subject: string; html: string }): Promise<string>;
  setEmailQueued(id: number, notificationId: string, at: Date): Promise<void>;
}

export interface DigitalStore {
  transaction<T>(fn: (tx: DigitalTx) => Promise<T>): Promise<T>;
  findProductBySlug(slug: string): Promise<CoreProduct | null>;
  findUserByEmail(email: string): Promise<CoreUser | null>;
  hasPaidPurchase(userId: number, productId: number, lang: DigitalLang): Promise<boolean>;
  createPendingPurchase(input: {
    orderNo: string; productId: number; lang: DigitalLang; productName: string; priceUsdCents: number;
    gateway: "airwallex"; buyerName: string; buyerEmail: string; buyerPasswordHash: string | null; attribution: string | null;
  }): Promise<CorePurchase>;
  attachGatewayPayment(purchaseId: number, gatewayPaymentId: string): Promise<void>;
  findPurchaseByGatewayPayment(gateway: "airwallex" | "stripe", gatewayPaymentId: string): Promise<CorePurchase | null>;
  findPurchaseByOrderNo(orderNo: string): Promise<CorePurchase | null>;
  findFile(fileId: number): Promise<CoreFile | null>;
  findPaidPurchase(userId: number, productId: number, lang: DigitalLang): Promise<CorePurchase | null>;
  logDownload(input: { userId: number; purchaseId: number; fileId: number; fileName: string; ipAddress: string | null }): Promise<void>;
}

export type GatewayIntent = { id: string; status: string; amount: number; currency: string; merchantOrderId: string | null };
export interface DigitalGateway {
  isConfigured(): boolean;
  createIntent(input: { amountUsd: number; orderNo: string; metadata: Record<string, string> }): Promise<{ id: string; clientSecret: string }>;
  checkoutUrl(input: { intentId: string; clientSecret: string; successUrl: string; failUrl: string; customerEmail: string; customerName: string }): string;
  /** Authoritative read from the provider. Settlement trusts only this. */
  retrieveIntent(id: string): Promise<GatewayIntent>;
}

export type CheckoutResult =
  | { ok: true; url: string; orderNo: string }
  | { ok: false; status: 400 | 404 | 409 | 503; code: string; message: string };

const say = (lang: DigitalLang | null, zh: string, en: string) => (lang === "en" ? en : zh);

export async function startDigitalCheckout(deps: {
  store: DigitalStore; gateway: DigitalGateway; hashPassword: (password: string) => Promise<string>; baseUrl: string;
}, input: { slug: unknown; lang: unknown; name: unknown; email: unknown; password: unknown; attribution?: unknown }): Promise<CheckoutResult> {
  const lang = isDigitalLang(input.lang) ? input.lang : null;
  if (!isValidSlug(input.slug)) return { ok: false, status: 404, code: "NOT_FOUND", message: say(lang, "找不到這個商品", "Product not found") };
  if (!lang) return { ok: false, status: 400, code: "LANG_INVALID", message: "請選擇語言版本 / Please choose a language edition" };
  const name = typeof input.name === "string" ? input.name.trim().slice(0, 100) : "";
  const email = typeof input.email === "string" ? input.email.trim() : "";
  const password = typeof input.password === "string" ? input.password : "";
  if (!name) return { ok: false, status: 400, code: "NAME_REQUIRED", message: say(lang, "請填寫姓名", "Please enter your name") };
  if (!isValidEmail(email)) return { ok: false, status: 400, code: "EMAIL_INVALID", message: say(lang, "請填寫正確的 Email", "Please enter a valid email") };
  if (password.length < 6 || password.length > 200) {
    return { ok: false, status: 400, code: "PASSWORD_TOO_SHORT", message: say(lang, "密碼至少需要 6 個字元", "Password must be at least 6 characters") };
  }

  // The product, its price and whether it is on sale all come from the database. Nothing
  // about price is read from the request. Drafts and archived products answer like missing ones.
  const product = await deps.store.findProductBySlug(input.slug);
  if (!product || product.status !== "active") {
    return { ok: false, status: 404, code: "NOT_FOUND", message: say(lang, "找不到這個商品", "Product not found") };
  }
  if (!enabledLangs(product).includes(lang)) {
    return { ok: false, status: 400, code: "LANG_UNAVAILABLE", message: say(lang, "這個商品沒有這個語言版本", "This edition is not available") };
  }
  if (!deps.gateway.isConfigured()) {
    return { ok: false, status: 503, code: "GATEWAY_UNAVAILABLE", message: say(lang, "付款功能目前未啟用", "Payment is not available right now") };
  }

  const existing = await deps.store.findUserByEmail(email);
  if (existing && await deps.store.hasPaidPurchase(existing.id, product.id, lang)) {
    return { ok: false, status: 409, code: "ALREADY_OWNED",
      message: say(lang, "這個 Email 已經買過這個版本，請登入會員後台到「我的下載」下載。", "This email already owns this edition. Sign in and open My Downloads.") };
  }

  // An existing member keeps their password: the one typed here is discarded, never stored.
  const buyerPasswordHash = existing ? null : await deps.hashPassword(password);
  const orderNo = newDigitalOrderNo();
  const purchase = await deps.store.createPendingPurchase({
    orderNo, productId: product.id, lang, productName: productNameFor(product, lang),
    priceUsdCents: product.priceUsdCents, gateway: "airwallex",
    buyerName: name, buyerEmail: email, buyerPasswordHash, attribution: parseAttribution(input.attribution),
  });

  const intent = await deps.gateway.createIntent({
    amountUsd: product.priceUsdCents / 100, orderNo,
    metadata: { kind: DIGITAL_PAYMENT_KIND, type: DIGITAL_PAYMENT_KIND, orderNo, productSlug: product.slug, lang },
  });
  // Link the order to the payment before the buyer can pay, so a callback can always find it.
  await deps.store.attachGatewayPayment(purchase.id, intent.id);

  const slug = encodeURIComponent(product.slug);
  const url = deps.gateway.checkoutUrl({
    intentId: intent.id, clientSecret: intent.clientSecret,
    successUrl: `${deps.baseUrl}/digital/${slug}/success?order=${orderNo}&lang=${lang}`,
    failUrl: `${deps.baseUrl}/digital/${slug}/checkout?lang=${lang}`,
    customerEmail: email, customerName: name,
  });
  return { ok: true, url, orderNo };
}

export type SettleOutcome =
  | "paid"            // this call recorded the payment and queued the one mail
  | "already"         // recorded earlier; nothing done
  | "duplicate"       // paid, but the account already owned it: flagged for manual refund
  | "unknown"         // no order for this payment id
  | "not_paid"        // provider says the payment has not succeeded
  | "mismatch";       // provider amount / currency / order number differ from the order

/**
 * Records a successful payment exactly once. Safe to call from the webhook and from the
 * success page at the same time, and safe to call again when the webhook is re-sent.
 */
export async function settleDigitalPayment(deps: {
  store: DigitalStore; gateway: DigitalGateway; baseUrl: string; now?: () => Date;
  log?: (message: string) => void;
}, input: { gateway: "airwallex"; gatewayPaymentId: string }): Promise<{ outcome: SettleOutcome; purchaseId?: number }> {
  const log = deps.log ?? (() => {});
  const found = await deps.store.findPurchaseByGatewayPayment(input.gateway, input.gatewayPaymentId);
  if (!found) return { outcome: "unknown" };
  if (found.status !== "pending") return { outcome: "already", purchaseId: found.id };

  // Never trust the caller for the result: ask the provider what happened to this payment.
  const intent = await deps.gateway.retrieveIntent(input.gatewayPaymentId);
  if (intent.id !== input.gatewayPaymentId || intent.status !== "SUCCEEDED") return { outcome: "not_paid", purchaseId: found.id };
  if (!gatewayAmountMatches(intent.amount, intent.currency, found.priceUsdCents) || intent.merchantOrderId !== found.orderNo) {
    log(`Digital purchase ${found.id}: provider amount, currency or order number does not match the order; not fulfilled`);
    return { outcome: "mismatch", purchaseId: found.id };
  }

  const now = (deps.now ?? (() => new Date()))();
  return deps.store.transaction(async tx => {
    const purchase = await tx.lockPurchase(found.id);
    if (!purchase) return { outcome: "unknown" as const };
    if (purchase.status !== "pending") return { outcome: "already" as const, purchaseId: purchase.id };

    let user = await tx.findUserByEmail(purchase.buyerEmail);
    const accountExisting = Boolean(user);
    if (!user) {
      if (!purchase.buyerPasswordHash) throw new Error("Digital purchase has no account and no password to create one");
      user = await tx.createUser({ name: purchase.buyerName, email: purchase.buyerEmail, passwordHash: purchase.buyerPasswordHash });
    } else if (!user.isActive) {
      // Login refuses inactive accounts; a paying buyer must be able to reach their download.
      // Only the flag changes. The password and every course right stay as they were.
      await tx.activateUser(user.id);
    }

    if (await tx.hasPaidPurchase(user.id, purchase.productId, purchase.lang)) {
      await tx.markDuplicate(purchase.id, { userId: user.id, accountExisting, paidAt: now });
      log(`Digital purchase ${purchase.id}: buyer already owns this edition; flagged as duplicate for manual refund`);
      return { outcome: "duplicate" as const, purchaseId: purchase.id };
    }
    await tx.markPaid(purchase.id, { userId: user.id, accountExisting, paidAt: now });

    const product = await tx.getProduct(purchase.productId);
    const mail = renderDigitalEmail({
      lang: purchase.lang,
      template: await tx.getEmailTemplate(purchase.productId, purchase.lang),
      vars: {
        name: purchase.buyerName, orderId: purchase.orderNo, downloadUrl: digitalDownloadsUrl(deps.baseUrl),
        productName: product ? productNameFor(product, purchase.lang) : purchase.productName,
      },
    });
    // Same transaction as the payment record: one order can only ever queue one mail.
    const notificationId = await tx.enqueueEmail({
      eventKey: `digital-purchase:${purchase.id}`, reference: purchase.orderNo, userId: user.id,
      to: user.email, subject: mail.subject, html: mail.html,
    });
    await tx.setEmailQueued(purchase.id, notificationId, now);
    return { outcome: "paid" as const, purchaseId: purchase.id };
  });
}

export function digitalDownloadsUrl(baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/student-portal/my-downloads`;
}

export type DownloadDecision =
  | { ok: true; file: CoreFile; purchase: CorePurchase }
  | { ok: false; status: 401 | 403; message: string };

/**
 * Who may download a file: only a signed-in account holding a PAID purchase of that
 * product in that file's language. Unknown file ids answer exactly like someone else's
 * file, so ids cannot be probed.
 */
export async function authorizeDigitalDownload(store: DigitalStore, input: { userId: number | undefined; fileId: unknown }): Promise<DownloadDecision> {
  if (!input.userId) return { ok: false, status: 401, message: "未登入" };
  const denied: DownloadDecision = { ok: false, status: 403, message: "您沒有這個檔案的下載權限" };
  const fileId = Number(input.fileId);
  if (!Number.isInteger(fileId) || fileId <= 0) return denied;
  const file = await store.findFile(fileId);
  if (!file) return denied;
  const purchase = await store.findPaidPurchase(input.userId, file.productId, file.lang);
  if (!purchase || purchase.status !== "paid" || purchase.userId !== input.userId) return denied;
  return { ok: true, file, purchase };
}
