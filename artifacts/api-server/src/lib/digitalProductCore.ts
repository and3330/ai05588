import {
  attributionWithReferral, DIGITAL_PAYMENT_KIND, digitalReferralAmounts, digitalReferralDescription, editionFor, enabledLangs,
  isDigitalGatewayName, isDigitalLocalGateway, isDigitalLang, isValidEmail, isValidSlug, newDigitalOrderNo, normalizeReferralCode, parseAttribution,
  productNameFor, referralCodeFromAttribution, renderDigitalEmail, type DigitalGatewayName, type DigitalLang,
} from "./digitalProductPolicy";

/**
 * Checkout, payment settlement and download authorization for digital products.
 *
 * This file holds the decisions and takes its database and payment gateways as arguments
 * (`DigitalStore`, `DigitalGateway`), so it never imports the database itself. Production
 * wiring is in digitalProductStore.ts; digitalProductCore.test.ts runs the same code
 * against an in-memory store.
 *
 * It never writes courses, plans or enrollments: a buyer gets download rights only.
 * The one thing it shares with courses is the referral ledger: a paid order books the
 * referrer's commission (see `bookDigitalReferral`).
 */
export type CoreProduct = {
  id: number; slug: string; name: string; nameEn: string | null; priceUsdCents: number;
  priceTwd?: number | null;
  status: "draft" | "active" | "archived"; langZhEnabled: boolean; langEnEnabled: boolean;
};
export type CoreUser = { id: number; name: string; email: string; isActive: boolean };
export type CorePurchase = {
  id: number; orderNo: string; userId: number | null; productId: number; lang: DigitalLang;
  productName: string; priceUsdCents: number; gateway: DigitalGatewayName; gatewayPaymentId: string | null;
  priceTwd?: number | null; currency?: string;
  status: "pending" | "paid" | "refunded" | "duplicate";
  buyerName: string; buyerEmail: string; buyerPasswordHash: string | null; accountExisting: boolean | null;
  /** JSON text kept with the order: utm values and, when the buyer came through one, the referral code. */
  attribution?: string | null;
};
export type CoreFile = { id: number; productId: number; lang: DigitalLang; fileName: string; storagePath: string; contentType: string; sizeBytes: number };

/** One paid sale as the order centre and the finance reports will see it. */
export type FinanceSale = {
  userId: number; orderNo: string; productName: string; productSlug: string | null; lang: DigitalLang;
  priceUsdCents: number; gateway: DigitalGatewayName; gatewayPaymentId: string; paidAt: Date;
  priceTwd?: number | null; currency?: string; gatewayTradeNo?: string;
};

/** One line of the referral ledger for a digital order. Amounts are whole New Taiwan dollars. */
export type DigitalCommission = {
  referrerId: number; refereeId: number; purchaseId: number; orderAmountTwd: number; commissionTwd: number; description: string;
};

/** The referral side of a settlement. Runs in the same transaction as the payment record. */
export interface DigitalReferralTx {
  /** `users.referred_by` of the buyer. */
  getReferredBy(userId: number): Promise<number | null>;
  /** The account that owns this referral code, or null when nobody does. */
  findReferrerIdByCode(code: string): Promise<number | null>;
  /** Writes `users.referred_by` only while it is still empty. */
  bindReferrer(userId: number, referrerId: number): Promise<void>;
  hasReferralCommission(purchaseId: number): Promise<boolean>;
  /** Inserts one pending line of type `digital_product` carrying the purchase id. */
  insertReferralCommission(commission: DigitalCommission): Promise<void>;
}

/** Operations that must run inside one database transaction. */
export interface DigitalTx extends DigitalReferralTx {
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
  /**
   * Books the sale so it shows in the order centre and the finance reports. A ledger line
   * only: it must not open a course or issue an invoice.
   */
  recordFinanceSale(sale: FinanceSale): Promise<void>;
}

export interface DigitalStore {
  transaction<T>(fn: (tx: DigitalTx) => Promise<T>): Promise<T>;
  /** Post-commit only; never called for callback replays or duplicate purchases. */
  notifyPaidPurchase?(notice: DigitalPurchaseNotice): Promise<void>;
  findProductBySlug(slug: string): Promise<CoreProduct | null>;
  findUserByEmail(email: string): Promise<CoreUser | null>;
  /** Referral code remembered for this email (`referral_tracking`), as the course checkouts use it. */
  lookupTrackedReferral?(email: string): Promise<string | null>;
  hasPaidPurchase(userId: number, productId: number, lang: DigitalLang): Promise<boolean>;
  createPendingPurchase(input: {
    orderNo: string; productId: number; lang: DigitalLang; productName: string; priceUsdCents: number;
    priceTwd?: number | null; currency?: string;
    gateway: DigitalGatewayName; buyerName: string; buyerEmail: string; buyerPasswordHash: string | null; attribution: string | null;
  }): Promise<CorePurchase>;
  attachGatewayPayment(purchaseId: number, gatewayPaymentId: string): Promise<void>;
  findPurchaseByGatewayPayment(gateway: DigitalGatewayName, gatewayPaymentId: string): Promise<CorePurchase | null>;
  findPurchaseByOrderNo(orderNo: string): Promise<CorePurchase | null>;
  findFile(fileId: number): Promise<CoreFile | null>;
  findPaidPurchase(userId: number, productId: number, lang: DigitalLang): Promise<CorePurchase | null>;
  findCourseDownloadGrant?(userId: number, productId: number, lang: DigitalLang): Promise<CourseDownloadGrant | null>;
  logDownload(input: { userId: number; purchaseId: number | null; fileId: number; fileName: string; ipAddress: string | null }): Promise<void>;
}

export type CourseDownloadGrant = { courseSlug: "ai-staff-gorkbot"; grantedAt: Date };

export type DigitalPurchaseNotice = Pick<CorePurchase,
  "id" | "orderNo" | "productName" | "lang" | "buyerName" | "buyerEmail" | "gateway"
  | "currency" | "priceTwd" | "priceUsdCents">;

/** What the provider itself says about one payment. Amounts are integer US cents. */
export type GatewayPayment = { id: string; paid: boolean; amountCents: number | null; currency: string; orderNo: string | null; tradeNo?: string };

/** One payment provider. Airwallex and Stripe each implement this in digitalProductGateway.ts. */
export interface DigitalGateway {
  isConfigured(): boolean;
  /** Opens a one-off USD payment and returns the provider's id for it and the page the buyer pays on. */
  createPayment(input: {
    amountUsdCents: number; orderNo: string; productName: string; metadata: Record<string, string>;
    amountTwd?: number | null;
    successUrl: string; failUrl: string; customerEmail: string; customerName: string;
  }): Promise<{ id: string; url: string; fields?: Record<string, string> }>;
  /** Authoritative read from the provider. Settlement trusts only this. */
  retrievePayment(id: string): Promise<GatewayPayment>;
}
export type DigitalGateways = Record<"airwallex" | "stripe", DigitalGateway> & Partial<Record<"ecpay" | "newebpay", DigitalGateway>>;

export type CheckoutResult =
  | { ok: true; url: string; orderNo: string; fields?: Record<string, string> }
  | { ok: false; status: 400 | 404 | 409 | 503; code: string; message: string };

const say = (lang: DigitalLang | null, zh: string, en: string) => (lang === "en" ? en : zh);

export async function startDigitalCheckout(deps: {
  store: DigitalStore; gateways: DigitalGateways; hashPassword: (password: string) => Promise<string>; baseUrl: string;
  /** True when this gateway would charge real money in the development workspace. */
  blockedInDev?: (gateway: DigitalGatewayName) => boolean;
}, input: {
  slug: unknown; lang: unknown; name: unknown; email: unknown; password: unknown; gateway?: unknown; attribution?: unknown;
  /** The friend's code from the page (typed, or remembered from a referral link). */
  referralCode?: unknown;
}): Promise<CheckoutResult> {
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
  // Airwallex when the page does not say, as before Stripe was added.
  const gatewayName = input.gateway === undefined || input.gateway === null || input.gateway === "" ? "airwallex" : input.gateway;
  if (!isDigitalGatewayName(gatewayName)) {
    return { ok: false, status: 400, code: "GATEWAY_INVALID", message: say(lang, "請選擇付款方式", "Please choose a payment method") };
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
  const local = isDigitalLocalGateway(gatewayName);
  if (local && (lang !== "zh" || !Number.isSafeInteger(product.priceTwd) || product.priceTwd! <= 0)) {
    return { ok: false, status: 400, code: "TWD_UNAVAILABLE", message: "此商品未開放中文版台幣付款" };
  }
  const gateway = deps.gateways[gatewayName];
  if (!gateway?.isConfigured()) {
    return { ok: false, status: 503, code: "GATEWAY_UNAVAILABLE", message: say(lang, "付款功能目前未啟用", "Payment is not available right now") };
  }
  // Development must never charge a real card. Checked before anything is stored or opened.
  if (deps.blockedInDev?.(gatewayName)) {
    return {
      ok: false, status: 503, code: "LIVE_GATEWAY_IN_DEV",
      message: local ? "開發環境不開放綠界與藍新正式付款，請使用模擬測試。"
        : gatewayName === "stripe"
        ? "開發環境目前接的是 Stripe 正式金鑰，付款會扣到真錢，所以先擋下。請把開發環境的 STRIPE_SECRET_KEY 換成 sk_test_ 開頭的測試金鑰後再測。"
        : "開發環境目前接的是 Airwallex 正式環境，付款會扣到真錢，所以先擋下。請把開發環境的 AIRWALLEX_ENV 改成 demo，並換成 demo 帳號的金鑰後再測。",
    };
  }

  const existing = await deps.store.findUserByEmail(email);
  if (existing && (await deps.store.hasPaidPurchase(existing.id, product.id, lang)
    || await deps.store.findCourseDownloadGrant?.(existing.id, product.id, lang))) {
    return { ok: false, status: 409, code: "ALREADY_OWNED",
      message: say(lang, "這個 Email 已擁有這個版本，請登入會員後台到「我的下載」下載。", "This email already owns this edition. Sign in and open My Downloads.") };
  }

  // An existing member keeps their password: the one typed here is discarded, never stored.
  const buyerPasswordHash = existing ? null : await deps.hashPassword(password);
  // Who referred this buyer: the code the page sent, else the one remembered for this email.
  // Same order as the course checkouts. It is only stored here; it is checked when the order is paid.
  let referralCode = normalizeReferralCode(input.referralCode);
  if (!referralCode && deps.store.lookupTrackedReferral) {
    referralCode = normalizeReferralCode(await deps.store.lookupTrackedReferral(email).catch(() => null));
  }
  const orderNo = newDigitalOrderNo();
  const productName = productNameFor(product, lang);
  const purchase = await deps.store.createPendingPurchase({
    orderNo, productId: product.id, lang, productName,
    priceUsdCents: product.priceUsdCents, gateway: gatewayName,
    ...(local ? { priceTwd: product.priceTwd, currency: "TWD" } : {}),
    buyerName: name, buyerEmail: email, buyerPasswordHash,
    attribution: attributionWithReferral(parseAttribution(input.attribution), referralCode),
  });

  const slug = encodeURIComponent(product.slug);
  const payment = await gateway.createPayment({
    amountUsdCents: product.priceUsdCents, orderNo, productName,
    ...(local ? { amountTwd: product.priceTwd } : {}),
    metadata: {
      kind: DIGITAL_PAYMENT_KIND, type: DIGITAL_PAYMENT_KIND, orderNo, productSlug: product.slug, lang,
      ...(referralCode ? { referralCode } : {}),
    },
    successUrl: `${deps.baseUrl}/digital/${slug}/success?order=${orderNo}&lang=${lang}`,
    failUrl: `${deps.baseUrl}/digital/${slug}/checkout?lang=${lang}`,
    customerEmail: email, customerName: name,
  });
  // Link the order to the payment before the buyer is sent to pay, so a callback can always find it.
  await deps.store.attachGatewayPayment(purchase.id, payment.id);
  return { ok: true, url: payment.url, orderNo, ...(payment.fields ? { fields: payment.fields } : {}) };
}

export type SettleOutcome =
  | "paid"            // this call recorded the payment and queued the one mail
  | "already"         // recorded earlier; nothing done
  | "duplicate"       // paid, but the account already owned it: flagged for manual refund
  | "unknown"         // no order for this payment id
  | "not_paid"        // provider says the payment has not succeeded
  | "mismatch";       // provider amount / currency / order number differ from the order

/** What happened to the referral commission of a settlement. */
export type ReferralOutcome =
  | { booked: true; referrerId: number; orderAmountTwd: number; commissionTwd: number }
  | { booked: false; reason: "no_referrer" | "self_referral" | "no_amount" | "already_booked" };

/**
 * Books the referrer's commission for one paid digital order. Called once, from inside the
 * settlement transaction, right after the order turns paid; the row lock that makes the
 * payment record happen once is what makes this happen once.
 *
 * Attribution follows the course rule: a buyer with no referrer yet is bound to the owner of
 * the code that came with the order; a buyer who already has one keeps it. Commission goes to
 * whoever `referred_by` names after that. Never to the buyer themselves.
 */
export async function bookDigitalReferral(tx: DigitalReferralTx, input: {
  userId: number; buyerName: string; purchaseId: number; orderNo: string; productName: string; priceUsdCents: number;
  priceTwd?: number | null;
  attribution: string | null | undefined;
}): Promise<ReferralOutcome> {
  let referrerId = await tx.getReferredBy(input.userId);
  if (referrerId === null) {
    const code = referralCodeFromAttribution(input.attribution);
    const owner = code ? await tx.findReferrerIdByCode(code) : null;
    if (owner !== null && owner === input.userId) return { booked: false, reason: "self_referral" };
    if (owner !== null) {
      await tx.bindReferrer(input.userId, owner);
      referrerId = owner;
    }
  }
  if (referrerId === null) return { booked: false, reason: "no_referrer" };
  if (referrerId === input.userId) return { booked: false, reason: "self_referral" };
  const amounts = digitalReferralAmounts(input.priceUsdCents, input.priceTwd);
  if (!amounts) return { booked: false, reason: "no_amount" };
  // Cannot happen while the order was pending a moment ago; kept so a second line is impossible.
  if (await tx.hasReferralCommission(input.purchaseId)) return { booked: false, reason: "already_booked" };
  await tx.insertReferralCommission({
    referrerId, refereeId: input.userId, purchaseId: input.purchaseId, ...amounts,
    description: digitalReferralDescription({
      buyerName: input.buyerName, productName: input.productName, priceUsdCents: input.priceUsdCents, priceTwd: input.priceTwd,
      orderAmountTwd: amounts.orderAmountTwd, orderNo: input.orderNo,
    }),
  });
  return { booked: true, referrerId, ...amounts };
}

/** The referral ledger as the admin's "bind a referrer by hand" action sees it. */
export interface DigitalManualBindLedger extends Pick<DigitalReferralTx, "hasReferralCommission" | "insertReferralCommission"> {
  /** The member's digital orders that are paid right now (not pending, refunded or duplicate), oldest first. */
  listPaidPurchases(userId: number): Promise<Array<{ id: number; orderNo: string; productName: string; priceUsdCents: number; priceTwd?: number | null; buyerName: string }>>;
}

export type ManualBindReferralResult = { bookedCount: number; commissionTwd: number; skippedCount: number };

/**
 * An admin has just bound a referrer to a member who had none. The member's earlier paid
 * digital orders booked no commission when they were paid (there was no referrer then), so
 * each gets its line now: one line per order, same amounts and wording as at payment.
 *
 * One line per order, not one total, so a later refund can still find and cancel the line of
 * its own order, and so an order that already has a line is never paid twice.
 */
export async function bookDigitalReferralsOnManualBind(ledger: DigitalManualBindLedger, input: { userId: number; referrerId: number }): Promise<ManualBindReferralResult> {
  const result: ManualBindReferralResult = { bookedCount: 0, commissionTwd: 0, skippedCount: 0 };
  if (input.referrerId === input.userId) return result;
  for (const purchase of await ledger.listPaidPurchases(input.userId)) {
    const amounts = digitalReferralAmounts(purchase.priceUsdCents, purchase.priceTwd);
    if (!amounts || await ledger.hasReferralCommission(purchase.id)) { result.skippedCount += 1; continue; }
    await ledger.insertReferralCommission({
      referrerId: input.referrerId, refereeId: input.userId, purchaseId: purchase.id, ...amounts,
      description: digitalReferralDescription({
        buyerName: purchase.buyerName, productName: purchase.productName, priceUsdCents: purchase.priceUsdCents, priceTwd: purchase.priceTwd,
        orderAmountTwd: amounts.orderAmountTwd, orderNo: purchase.orderNo,
      }),
    });
    result.bookedCount += 1;
    result.commissionTwd += amounts.commissionTwd;
  }
  return result;
}

type CommissionLine = { id: number; referrerId: number; commissionAmount: number };

/** The referral ledger as a refund sees it. */
export interface DigitalRefundLedger {
  /** Turns this order's still-pending lines into cancelled ones and returns them. */
  cancelPendingCommissions(purchaseId: number): Promise<CommissionLine[]>;
  /** This order's lines that were already confirmed, i.e. already added to the referrer's balance. */
  listConfirmedCommissions(purchaseId: number): Promise<CommissionLine[]>;
}

export type RefundCommissionResult = {
  cancelledCount: number; cancelledAmount: number;
  /** Already paid into a referrer's balance. Left as is: taking it back is a decision for a person. */
  confirmedCount: number; confirmedAmount: number; confirmedIds: number[];
};

/**
 * Refund of a digital order: its commission is cancelled while it is still pending. A
 * commission that was already confirmed is NOT taken back from the referrer's balance; it
 * is only reported, so the admin can settle it by hand.
 */
export async function cancelDigitalReferralOnRefund(ledger: DigitalRefundLedger, purchaseId: number): Promise<RefundCommissionResult> {
  const cancelled = await ledger.cancelPendingCommissions(purchaseId);
  const confirmed = await ledger.listConfirmedCommissions(purchaseId);
  const sum = (rows: CommissionLine[]) => rows.reduce((total, row) => total + row.commissionAmount, 0);
  return {
    cancelledCount: cancelled.length, cancelledAmount: sum(cancelled),
    confirmedCount: confirmed.length, confirmedAmount: sum(confirmed), confirmedIds: confirmed.map(row => row.id),
  };
}

/**
 * Records a successful payment exactly once. Safe to call from the webhook and from the
 * success page at the same time, and safe to call again when the webhook is re-sent.
 */
export async function settleDigitalPayment(deps: {
  store: DigitalStore; gateways: DigitalGateways; baseUrl: string; now?: () => Date;
  log?: (message: string) => void;
  /** Only gateway callback code may supply this, after cryptographic verification. Never read from request JSON. */
  verifiedLocalPayment?: GatewayPayment;
}, input: { gateway: DigitalGatewayName; gatewayPaymentId: string }): Promise<{ outcome: SettleOutcome; purchaseId?: number; referral?: ReferralOutcome }> {
  const log = deps.log ?? (() => {});
  const found = await deps.store.findPurchaseByGatewayPayment(input.gateway, input.gatewayPaymentId);
  if (!found) return { outcome: "unknown" };
  if (found.status !== "pending") return { outcome: "already", purchaseId: found.id };

  // Never trust the caller for the result: ask the provider what happened to this payment.
  const payment = isDigitalLocalGateway(input.gateway)
    ? deps.verifiedLocalPayment
    : await deps.gateways[input.gateway]!.retrievePayment(input.gatewayPaymentId);
  if (!payment) return { outcome: "not_paid", purchaseId: found.id };
  if (payment.id !== input.gatewayPaymentId || !payment.paid) return { outcome: "not_paid", purchaseId: found.id };
  const currency = found.currency ?? "USD";
  const expected = currency === "TWD" ? (found.priceTwd ?? 0) * 100 : found.priceUsdCents;
  const amountOk = expected > 0 && String(payment.currency || "").toUpperCase() === currency && payment.amountCents === expected;
  if (!amountOk || payment.orderNo !== found.orderNo) {
    log(`Digital purchase ${found.id}: provider amount, currency or order number does not match the order; not fulfilled`);
    return { outcome: "mismatch", purchaseId: found.id };
  }

  const now = (deps.now ?? (() => new Date()))();
  const result = await deps.store.transaction(async tx => {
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
    // Same transaction as the payment record: the sale is in the books exactly when the order is paid.
    await tx.recordFinanceSale({
      userId: user.id, orderNo: purchase.orderNo, productName: purchase.productName, productSlug: product?.slug ?? null,
      lang: purchase.lang, priceUsdCents: purchase.priceUsdCents, gateway: purchase.gateway,
      priceTwd: purchase.priceTwd, currency: purchase.currency, gatewayTradeNo: payment.tradeNo,
      gatewayPaymentId: input.gatewayPaymentId, paidAt: now,
    });

    // Same transaction again: the commission exists exactly when the order is paid, and only
    // the one call that turned it paid gets here. A duplicate payment returned above.
    const referral = await bookDigitalReferral(tx, {
      userId: user.id, buyerName: purchase.buyerName, purchaseId: purchase.id, orderNo: purchase.orderNo,
      productName: purchase.productName, priceUsdCents: purchase.priceUsdCents, priceTwd: purchase.priceTwd, attribution: purchase.attribution,
    });
    if (referral.booked) {
      log(`Digital purchase ${purchase.id}: referral commission NT$${referral.commissionTwd} (order NT$${referral.orderAmountTwd}) pending for referrer ${referral.referrerId}`);
    }

    const mail = renderDigitalEmail({
      lang: purchase.lang,
      template: await tx.getEmailTemplate(purchase.productId, purchase.lang),
      vars: {
        name: purchase.buyerName, orderId: purchase.orderNo, downloadUrl: digitalDownloadsUrl(deps.baseUrl),
        productName: product ? productNameFor(product, purchase.lang) : purchase.productName,
        edition: product ? editionFor(product, purchase.lang) : "",
      },
    });
    // Same transaction as the payment record: one order can only ever queue one mail.
    const notificationId = await tx.enqueueEmail({
      eventKey: `digital-purchase:${purchase.id}`, reference: purchase.orderNo, userId: user.id,
      to: user.email, subject: mail.subject, html: mail.html,
    });
    await tx.setEmailQueued(purchase.id, notificationId, now);
    return { outcome: "paid" as const, purchaseId: purchase.id, referral };
  });
  if (result.outcome === "paid" && deps.store.notifyPaidPurchase) {
    try {
      await deps.store.notifyPaidPurchase({
        id: found.id, orderNo: found.orderNo, productName: found.productName, lang: found.lang,
        buyerName: found.buyerName, buyerEmail: found.buyerEmail, gateway: found.gateway,
        currency: found.currency, priceTwd: found.priceTwd, priceUsdCents: found.priceUsdCents,
      });
    } catch {
      // A notification outage must not turn a committed payment into a failed checkout.
      log(`Digital purchase ${found.id}: Slack notification failed`);
    }
  }
  return result;
}

export function digitalDownloadsUrl(baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/student-portal/my-downloads`;
}

export type DownloadDecision =
  | { ok: true; file: CoreFile; purchase: CorePurchase; userId: number; source: "purchase" }
  | { ok: true; file: CoreFile; purchase: null; userId: number; source: "course_bonus"; grant: CourseDownloadGrant }
  | { ok: false; status: 401 | 403; message: string };

/**
 * Paid language-edition ownership or an explicit current course gift grants access.
 * Unknown file ids answer exactly like someone else's file, so ids cannot be probed.
 */
export async function authorizeDigitalDownload(store: DigitalStore, input: { userId: number | undefined; fileId: unknown }): Promise<DownloadDecision> {
  if (!input.userId) return { ok: false, status: 401, message: "未登入" };
  const denied: DownloadDecision = { ok: false, status: 403, message: "您沒有這個檔案的下載權限" };
  const fileId = Number(input.fileId);
  if (!Number.isInteger(fileId) || fileId <= 0) return denied;
  const file = await store.findFile(fileId);
  if (!file) return denied;
  const purchase = await store.findPaidPurchase(input.userId, file.productId, file.lang);
  if (purchase?.status === "paid" && purchase.userId === input.userId) {
    return { ok: true, file, purchase, userId: input.userId, source: "purchase" };
  }
  const grant = await store.findCourseDownloadGrant?.(input.userId, file.productId, file.lang);
  if (grant) return { ok: true, file, purchase: null, userId: input.userId, source: "course_bonus", grant };
  return denied;
}
