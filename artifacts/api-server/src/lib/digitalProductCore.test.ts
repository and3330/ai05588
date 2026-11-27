import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { Readable } from "node:stream";
import {
  authorizeDigitalDownload, settleDigitalPayment, startDigitalCheckout,
  type CoreFile, type CoreProduct, type CorePurchase, type CoreUser, type DigitalGateway, type DigitalStore, type DigitalTx,
} from "./digitalProductCore";
import { createDigitalPublicRouter } from "./digitalProductPublicRoutes";
import { DIGITAL_PAYMENT_KIND, type DigitalLang } from "./digitalProductPolicy";

/**
 * The real checkout, settlement and download code against an in-memory store and a fake
 * payment provider. No database, no network, no mail is sent. The database implementation
 * of the same store is covered by digitalProducts.integration.test.ts.
 */
const BASE = "https://example.invalid";

type StoredUser = CoreUser & { passwordHash: string };
type Mail = { eventKey: string; reference: string; userId: number; to: string; subject: string; html: string };

function world() {
  const state = {
    products: [] as CoreProduct[], users: [] as StoredUser[], purchases: [] as CorePurchase[],
    files: [] as CoreFile[], templates: [] as Array<{ productId: number; lang: DigitalLang; subject: string; body: string }>,
    mails: [] as Mail[], downloads: [] as Array<{ userId: number; purchaseId: number; fileId: number; fileName: string }>,
    intents: new Map<string, { id: string; status: string; amount: number; currency: string; merchantOrderId: string | null; metadata: Record<string, string> }>(),
    providerReads: 0,
  };
  let nextId = 1;
  let queue: Promise<unknown> = Promise.resolve();
  const sameEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const paid = (userId: number, productId: number, lang: DigitalLang) =>
    state.purchases.find(p => p.userId === userId && p.productId === productId && p.lang === lang && p.status === "paid") ?? null;

  const tx: DigitalTx = {
    lockPurchase: async id => { const p = state.purchases.find(x => x.id === id); return p ? { ...p } : null; },
    findUserByEmail: async email => state.users.find(u => sameEmail(u.email, email)) ?? null,
    createUser: async input => {
      const existing = state.users.find(u => sameEmail(u.email, input.email));
      if (existing) return existing;
      const user = { id: nextId++, name: input.name, email: input.email, passwordHash: input.passwordHash, isActive: true };
      state.users.push(user);
      return user;
    },
    activateUser: async userId => { state.users.find(u => u.id === userId)!.isActive = true; },
    hasPaidPurchase: async (userId, productId, lang) => Boolean(paid(userId, productId, lang)),
    markPaid: async (id, input) => {
      Object.assign(state.purchases.find(p => p.id === id)!, { status: "paid", userId: input.userId, accountExisting: input.accountExisting, buyerPasswordHash: null });
    },
    markDuplicate: async (id, input) => {
      Object.assign(state.purchases.find(p => p.id === id)!, { status: "duplicate", userId: input.userId, accountExisting: input.accountExisting, buyerPasswordHash: null });
    },
    getProduct: async id => state.products.find(p => p.id === id) ?? null,
    getEmailTemplate: async (productId, lang) => state.templates.find(t => t.productId === productId && t.lang === lang) ?? null,
    enqueueEmail: async input => {
      // Same contract as the real outbox: one row per event key.
      if (!state.mails.some(m => m.eventKey === input.eventKey)) state.mails.push({ ...input });
      return `mail:${input.eventKey}`;
    },
    setEmailQueued: async () => {},
  };

  const store: DigitalStore = {
    // One transaction at a time (the row lock), rolled back as a whole when it throws.
    transaction: fn => {
      const run = queue.then(async () => {
        const snapshot = structuredClone({ users: state.users, purchases: state.purchases, mails: state.mails });
        try { return await fn(tx); } catch (err) {
          state.users = snapshot.users; state.purchases = snapshot.purchases; state.mails = snapshot.mails;
          throw err;
        }
      });
      queue = run.catch(() => {});
      return run;
    },
    findProductBySlug: async slug => state.products.find(p => p.slug === slug) ?? null,
    findUserByEmail: async email => state.users.find(u => sameEmail(u.email, email)) ?? null,
    hasPaidPurchase: async (userId, productId, lang) => Boolean(paid(userId, productId, lang)),
    createPendingPurchase: async input => {
      const purchase: CorePurchase = { id: nextId++, userId: null, gatewayPaymentId: null, status: "pending", accountExisting: null, ...input };
      state.purchases.push(purchase);
      return { ...purchase };
    },
    attachGatewayPayment: async (id, gatewayPaymentId) => { state.purchases.find(p => p.id === id)!.gatewayPaymentId = gatewayPaymentId; },
    findPurchaseByGatewayPayment: async (gateway, id) => { const p = state.purchases.find(x => x.gateway === gateway && x.gatewayPaymentId === id); return p ? { ...p } : null; },
    findPurchaseByOrderNo: async orderNo => { const p = state.purchases.find(x => x.orderNo === orderNo); return p ? { ...p } : null; },
    findFile: async fileId => state.files.find(f => f.id === fileId) ?? null,
    findPaidPurchase: async (userId, productId, lang) => paid(userId, productId, lang),
    logDownload: async input => { state.downloads.push(input); },
  };

  let intentSeq = 0;
  const gateway: DigitalGateway & { configured: boolean } = {
    configured: true,
    isConfigured() { return this.configured; },
    createIntent: async input => {
      const id = `int_fixture_${++intentSeq}`;
      state.intents.set(id, { id, status: "REQUIRES_PAYMENT_METHOD", amount: input.amountUsd, currency: "USD", merchantOrderId: input.orderNo, metadata: input.metadata });
      return { id, clientSecret: "fixture-only" };
    },
    checkoutUrl: input => `https://pay.example.invalid/?intent=${input.intentId}&success=${encodeURIComponent(input.successUrl)}`,
    retrieveIntent: async id => {
      state.providerReads++;
      const intent = state.intents.get(id);
      if (!intent) throw new Error("Unknown intent");
      return { id: intent.id, status: intent.status, amount: intent.amount, currency: intent.currency, merchantOrderId: intent.merchantOrderId };
    },
  };

  const addProduct = (overrides: Partial<CoreProduct> = {}) => {
    const product: CoreProduct = {
      id: nextId++, slug: "ai-employee-pack-basic", name: "員工包初階", nameEn: "Employee Pack Basic", priceUsdCents: 2900,
      status: "active", langZhEnabled: true, langEnEnabled: true, ...overrides,
    };
    state.products.push(product);
    return product;
  };
  const addUser = (overrides: Partial<StoredUser> = {}) => {
    const user: StoredUser = { id: nextId++, name: "舊會員", email: "member@example.invalid", passwordHash: "original-hash", isActive: true, ...overrides };
    state.users.push(user);
    return user;
  };
  const addFile = (product: CoreProduct, lang: DigitalLang, fileName: string) => {
    const file: CoreFile = { id: nextId++, productId: product.id, lang, fileName, storagePath: `digital-products/${fileName}`, contentType: "application/pdf", sizeBytes: 0 };
    state.files.push(file);
    return file;
  };
  const deps = { store, gateway, hashPassword: async (password: string) => `hashed(${password})`, baseUrl: BASE };
  const checkout = (input: Record<string, unknown> = {}) => startDigitalCheckout(deps, {
    slug: "ai-employee-pack-basic", lang: "zh", name: "新買家", email: "buyer@example.invalid", password: "secret1", ...input,
  });
  const pay = (intentId: string) => { state.intents.get(intentId)!.status = "SUCCEEDED"; };
  const settle = (gatewayPaymentId: string) => settleDigitalPayment({ store, gateway, baseUrl: BASE }, { gateway: "airwallex", gatewayPaymentId });
  /** Checkout then pay; returns the pending purchase's payment id. */
  const buy = async (input: Record<string, unknown> = {}) => {
    const result = await checkout(input);
    assert.equal(result.ok, true, JSON.stringify(result));
    const purchase = state.purchases.find(p => result.ok && p.orderNo === result.orderNo)!;
    pay(purchase.gatewayPaymentId!);
    return purchase.gatewayPaymentId!;
  };
  return { state, store, gateway, deps, addProduct, addUser, addFile, checkout, pay, settle, buy };
}

test("draft and archived products cannot be bought, and look exactly like missing ones", async () => {
  for (const status of ["draft", "archived"] as const) {
    const w = world();
    w.addProduct({ status });
    const result = await w.checkout();
    assert.deepEqual([result.ok, !result.ok && result.status, !result.ok && result.code], [false, 404, "NOT_FOUND"]);
    assert.equal(w.state.purchases.length, 0);
    assert.equal(w.state.intents.size, 0, "no payment may be opened");
  }
  const w = world();
  const missing = await w.checkout();
  assert.equal(!missing.ok && missing.status, 404);
});

test("the price charged is the database price; a price in the request is ignored", async () => {
  const w = world();
  w.addProduct({ priceUsdCents: 6900 });
  const result = await startDigitalCheckout(w.deps, {
    slug: "ai-employee-pack-basic", lang: "zh", name: "買家", email: "buyer@example.invalid", password: "secret1",
    // A tampered browser may send any of these; the function does not even accept them.
    ...({ price: 1, priceUsd: 1, priceUsdCents: 1, amount: 0.01, currency: "TWD" } as object),
  });
  assert.equal(result.ok, true);
  const [intent] = [...w.state.intents.values()];
  assert.equal(intent.amount, 69);
  assert.equal(intent.currency, "USD");
  assert.equal(intent.metadata.kind, DIGITAL_PAYMENT_KIND);
  assert.equal(w.state.purchases[0].priceUsdCents, 6900);
  assert.equal(w.state.purchases[0].status, "pending");
  assert.equal(intent.merchantOrderId, w.state.purchases[0].orderNo);
  const expectedReturn = `${BASE}/digital/ai-employee-pack-basic/success?order=${w.state.purchases[0].orderNo}&lang=zh`;
  assert.equal(result.ok && decodeURIComponent(result.url).includes(expectedReturn), true);
});

test("checkout input rules: language, name, email, password, gateway availability", async () => {
  const w = world();
  w.addProduct({ langEnEnabled: false });
  const expectFail = async (input: Record<string, unknown>, status: number, code: string) => {
    const result = await w.checkout(input);
    assert.deepEqual([result.ok, !result.ok && result.status, !result.ok && result.code], [false, status, code], JSON.stringify(input));
  };
  await expectFail({ lang: "fr" }, 400, "LANG_INVALID");
  await expectFail({ lang: "en" }, 400, "LANG_UNAVAILABLE");
  await expectFail({ name: "  " }, 400, "NAME_REQUIRED");
  await expectFail({ email: "not-an-email" }, 400, "EMAIL_INVALID");
  await expectFail({ password: "12345" }, 400, "PASSWORD_TOO_SHORT");
  await expectFail({ slug: "../etc" }, 404, "NOT_FOUND");
  w.gateway.configured = false;
  await expectFail({}, 503, "GATEWAY_UNAVAILABLE");
  assert.equal(w.state.purchases.length, 0);
});

test("payment for a new buyer: account created with the chosen password, purchase recorded, one mail in the bought language", async () => {
  const w = world();
  const product = w.addProduct();
  w.state.templates.push({ productId: product.id, lang: "zh", subject: "中文信 {{product_name}}", body: "嗨 {{name}}，訂單 {{order_id}}，下載 {{download_url}}" });
  w.state.templates.push({ productId: product.id, lang: "en", subject: "English mail", body: "Hello {{name}}" });
  const hostileName = `<script>alert("x")</script>`;
  const paymentId = await w.buy({ name: hostileName, email: "New.Buyer@Example.invalid" });
  assert.equal(w.state.users.length, 0, "no account exists before payment");
  assert.equal(w.state.purchases[0].buyerPasswordHash, "hashed(secret1)");

  assert.deepEqual(await w.settle(paymentId), { outcome: "paid", purchaseId: w.state.purchases[0].id });

  const [user] = w.state.users;
  assert.equal(user.email, "New.Buyer@Example.invalid");
  assert.equal(user.passwordHash, "hashed(secret1)");
  const [purchase] = w.state.purchases;
  assert.deepEqual([purchase.status, purchase.userId, purchase.accountExisting, purchase.buyerPasswordHash], ["paid", user.id, false, null]);
  assert.equal(w.state.mails.length, 1);
  const [mail] = w.state.mails;
  assert.equal(mail.to, user.email);
  assert.equal(mail.userId, user.id);
  assert.equal(mail.subject, "中文信 員工包初階");
  assert.ok(mail.html.includes(purchase.orderNo));
  assert.ok(mail.html.includes(`${BASE}/student-portal/my-downloads`));
  assert.equal(mail.html.includes("<script>"), false, "buyer name must be escaped");
  assert.ok(mail.html.includes("&lt;script&gt;"));
  assert.equal(mail.html.includes("Hello"), false, "the English template is not used for a Chinese purchase");
});

test("payment for an existing member: bound to that account, password untouched, typed password discarded", async () => {
  const w = world();
  const product = w.addProduct();
  w.state.templates.push({ productId: product.id, lang: "en", subject: "English {{product_name}}", body: "Hello {{name}}" });
  const member = w.addUser({ email: "Member@Example.invalid", passwordHash: "original-hash" });
  // Same address in a different case, a different password, and the English edition.
  const paymentId = await w.buy({ email: "member@example.INVALID", password: "a-new-password", lang: "en" });
  assert.equal(w.state.purchases[0].buyerPasswordHash, null, "the typed password is never stored for an existing member");

  assert.equal((await w.settle(paymentId)).outcome, "paid");
  assert.equal(w.state.users.length, 1, "no second account");
  assert.equal(w.state.users[0].passwordHash, "original-hash");
  assert.deepEqual([w.state.purchases[0].userId, w.state.purchases[0].accountExisting], [member.id, true]);
  assert.equal(w.state.mails.length, 1);
  assert.equal(w.state.mails[0].to, "Member@Example.invalid");
  assert.equal(w.state.mails[0].subject, "English Employee Pack Basic");
  assert.ok(w.state.mails[0].html.includes("Go to My Downloads"));
});

test("an inactive account that pays is switched on so it can sign in, with its password unchanged", async () => {
  const w = world();
  w.addProduct();
  w.addUser({ email: "sleepy@example.invalid", isActive: false, passwordHash: "original-hash" });
  assert.equal((await w.settle(await w.buy({ email: "sleepy@example.invalid" }))).outcome, "paid");
  assert.deepEqual([w.state.users[0].isActive, w.state.users[0].passwordHash], [true, "original-hash"]);
});

test("a re-sent webhook and a success page arriving together record the payment once and queue one mail", async () => {
  const w = world();
  w.addProduct();
  const paymentId = await w.buy();
  const together = await Promise.all([w.settle(paymentId), w.settle(paymentId), w.settle(paymentId)]);
  assert.deepEqual(together.map(r => r.outcome).sort(), ["already", "already", "paid"]);
  for (let i = 0; i < 3; i++) assert.equal((await w.settle(paymentId)).outcome, "already");
  assert.equal(w.state.users.length, 1);
  assert.equal(w.state.purchases.filter(p => p.status === "paid").length, 1);
  assert.equal(w.state.mails.length, 1);
});

test("nothing is recorded unless the provider itself confirms the exact payment", async () => {
  const w = world();
  w.addProduct();
  const result = await w.checkout();
  const purchase = w.state.purchases[0];
  const paymentId = purchase.gatewayPaymentId!;
  assert.equal(result.ok, true);

  assert.equal((await w.settle(paymentId)).outcome, "not_paid", "the buyer has not paid yet");
  assert.equal((await w.settle("int_someone_elses")).outcome, "unknown");

  const intent = w.state.intents.get(paymentId)!;
  intent.status = "SUCCEEDED";
  intent.amount = 1;
  assert.equal((await w.settle(paymentId)).outcome, "mismatch", "underpaid");
  intent.amount = 29; intent.currency = "TWD";
  assert.equal((await w.settle(paymentId)).outcome, "mismatch", "wrong currency");
  intent.currency = "USD"; intent.merchantOrderId = "DGP-OTHER";
  assert.equal((await w.settle(paymentId)).outcome, "mismatch", "payment belongs to another order");

  assert.equal(w.state.purchases[0].status, "pending");
  assert.equal(w.state.users.length, 0);
  assert.equal(w.state.mails.length, 0);

  intent.merchantOrderId = purchase.orderNo;
  assert.equal((await w.settle(paymentId)).outcome, "paid");
});

test("owning an edition already: checkout is refused; a second payment that slips through is flagged, with no second mail", async () => {
  const w = world();
  w.addProduct();
  // Two checkouts opened before either is paid (two tabs).
  const first = await w.checkout();
  const second = await w.checkout();
  assert.equal(first.ok && second.ok, true);
  const [a, b] = w.state.purchases;
  w.pay(a.gatewayPaymentId!); w.pay(b.gatewayPaymentId!);
  assert.equal((await w.settle(a.gatewayPaymentId!)).outcome, "paid");
  assert.equal((await w.settle(b.gatewayPaymentId!)).outcome, "duplicate");
  assert.deepEqual(w.state.purchases.map(p => p.status), ["paid", "duplicate"]);
  assert.equal(w.state.mails.length, 1);
  assert.equal((await w.settle(b.gatewayPaymentId!)).outcome, "already");

  const again = await w.checkout();
  assert.deepEqual([again.ok, !again.ok && again.status, !again.ok && again.code], [false, 409, "ALREADY_OWNED"]);
  // The other language edition is a different thing to own.
  assert.equal((await w.checkout({ lang: "en" })).ok, true);
});

test("a failure while recording rolls everything back, so the retry still sends exactly one mail", async () => {
  const w = world();
  w.addProduct();
  const paymentId = await w.buy();
  const realTransaction = w.store.transaction;
  let failOnce = true;
  w.store.transaction = (<T>(fn: (tx: DigitalTx) => Promise<T>) => realTransaction(async tx => {
    const result = await fn(tx);
    if (failOnce) { failOnce = false; throw new Error("database went away"); }
    return result;
  })) as DigitalStore["transaction"];
  await assert.rejects(w.settle(paymentId), /database went away/);
  assert.deepEqual([w.state.purchases[0].status, w.state.users.length, w.state.mails.length], ["pending", 0, 0]);
  assert.equal((await w.settle(paymentId)).outcome, "paid");
  assert.deepEqual([w.state.purchases[0].status, w.state.users.length, w.state.mails.length], ["paid", 1, 1]);
});

test("download rule: signed in AND a paid purchase of that product in that language", async () => {
  const w = world();
  const product = w.addProduct();
  const other = w.addProduct({ slug: "ai-employee-pack-advanced" });
  const zhFile = w.addFile(product, "zh", "zh.pdf");
  const enFile = w.addFile(product, "en", "en.pdf");
  const otherFile = w.addFile(other, "zh", "advanced.pdf");
  await w.settle(await w.buy({ email: "owner@example.invalid" }));
  const owner = w.state.users[0];
  const stranger = w.addUser({ email: "stranger@example.invalid" });
  const check = async (userId: number | undefined, fileId: unknown) => {
    const decision = await authorizeDigitalDownload(w.store, { userId, fileId });
    return decision.ok ? 200 : decision.status;
  };
  assert.equal(await check(owner.id, zhFile.id), 200);
  assert.equal(await check(undefined, zhFile.id), 401, "not signed in");
  assert.equal(await check(stranger.id, zhFile.id), 403, "someone else's purchase");
  assert.equal(await check(owner.id, enFile.id), 403, "bought Chinese, asked for the English file");
  assert.equal(await check(owner.id, otherFile.id), 403, "a product that was not bought");
  for (const bad of [999_999, "abc", "1 OR 1=1", -1, 0, null]) assert.equal(await check(owner.id, bad), 403, String(bad));

  // An unpaid order gives nothing; a refunded order stops giving.
  await w.checkout({ email: "stranger@example.invalid" });
  assert.equal(await check(stranger.id, zhFile.id), 403, "pending order");
  w.state.purchases.find(p => p.userId === owner.id)!.status = "refunded";
  assert.equal(await check(owner.id, zhFile.id), 403, "refunded");
});

test("over HTTP: download answers 401 / 403 / file, logs each download, and the order page follows the recorded payment", async () => {
  const w = world();
  const product = w.addProduct();
  const zhFile = w.addFile(product, "zh", "員工包.pdf");
  const enFile = w.addFile(product, "en", "pack-en.pdf");
  const stranger = w.addUser({ email: "stranger@example.invalid" });
  const opened: string[] = [];
  let checkoutAllowed = true;

  const app = express();
  app.use(express.json());
  // Stand-in for the session: the test names the signed-in user in a header.
  app.use((req, _res, next) => {
    const id = Number(req.get("x-test-user"));
    (req as unknown as { session: { userId?: number } }).session = id ? { userId: id } : {};
    next();
  });
  app.use("/api", createDigitalPublicRouter({
    store: w.store, gateway: w.gateway, hashPassword: w.deps.hashPassword, baseUrl: () => BASE,
    settle: w.settle,
    listMyDownloads: async userId => w.state.purchases.filter(p => p.userId === userId && p.status === "paid"),
    countMyDownloads: async userId => w.state.purchases.filter(p => p.userId === userId && p.status === "paid").length,
    openFile: storagePath => { opened.push(storagePath); return Readable.from([Buffer.from("PDF-BYTES")]); },
    allowCheckout: () => checkoutAllowed,
  }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api`;
  const get = (path: string, userId?: number) => fetch(`${base}${path}`, { headers: userId ? { "x-test-user": String(userId) } : {} });
  const post = (path: string, body: unknown) => fetch(`${base}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  try {
    // Public product info.
    const info = await get("/digital-products/ai-employee-pack-basic");
    assert.equal(info.status, 200);
    assert.deepEqual(await info.json(), { slug: "ai-employee-pack-basic", name: "員工包初階", nameEn: "Employee Pack Basic", priceUsdCents: 2900, currency: "USD", langs: ["zh", "en"] });
    product.status = "draft";
    assert.equal((await get("/digital-products/ai-employee-pack-basic")).status, 404);
    assert.equal((await post("/digital-products/ai-employee-pack-basic/checkout", { lang: "zh", name: "買家", email: "owner@example.invalid", password: "secret1" })).status, 404);
    product.status = "active";

    // Checkout: the tampered price is ignored.
    const started = await post("/digital-products/ai-employee-pack-basic/checkout",
      { lang: "zh", name: "買家", email: "owner@example.invalid", password: "secret1", priceUsdCents: 1, amount: 0.01 });
    assert.equal(started.status, 200);
    const { orderNo } = await started.json() as { orderNo: string };
    const purchase = w.state.purchases.find(p => p.orderNo === orderNo)!;
    assert.equal(w.state.intents.get(purchase.gatewayPaymentId!)!.amount, 29);
    checkoutAllowed = false;
    assert.equal((await post("/digital-products/ai-employee-pack-basic/checkout", { lang: "zh", name: "買家", email: "x@example.invalid", password: "secret1" })).status, 429);

    // Order page: pending until the provider confirms; never "paid" just because it was opened.
    const pending = await (await get(`/digital-products/orders/${orderNo}`)).json() as { status: string; accountExisting: unknown };
    assert.deepEqual([pending.status, pending.accountExisting], ["pending", null]);
    assert.equal(w.state.mails.length, 0);
    assert.equal((await get("/digital-products/orders/DGP-000000000000000000000000")).status, 404);
    assert.equal((await get("/digital-products/orders/not-an-order")).status, 404);

    w.pay(purchase.gatewayPaymentId!);
    // Polls inside the throttle window do not hammer the provider.
    const readsBefore = w.state.providerReads;
    assert.equal(((await (await get(`/digital-products/orders/${orderNo}`)).json()) as { status: string }).status, "pending");
    assert.equal(w.state.providerReads, readsBefore);
    await w.settle(purchase.gatewayPaymentId!); // the webhook arrives
    const paidView = await (await get(`/digital-products/orders/${orderNo}`)).json() as { status: string; accountExisting: unknown };
    assert.deepEqual([paidView.status, paidView.accountExisting], ["paid", false]);
    assert.equal(JSON.stringify(paidView).includes("owner@example.invalid"), false, "the order page never reveals the buyer's email");
    const owner = w.state.users.find(u => u.email === "owner@example.invalid")!;

    // Downloads.
    assert.equal((await get(`/digital-downloads/files/${zhFile.id}`)).status, 401);
    assert.equal((await get(`/digital-downloads/files/${zhFile.id}`, stranger.id)).status, 403);
    assert.equal((await get(`/digital-downloads/files/${enFile.id}`, owner.id)).status, 403);
    assert.equal((await get("/digital-downloads/files/999999", owner.id)).status, 403);
    assert.equal(opened.length, 0, "refused requests never open the file");
    assert.equal(w.state.downloads.length, 0);

    const file = await get(`/digital-downloads/files/${zhFile.id}`, owner.id);
    assert.equal(file.status, 200);
    assert.equal(await file.text(), "PDF-BYTES");
    assert.match(file.headers.get("content-disposition")!, /^attachment; /);
    assert.ok(file.headers.get("content-disposition")!.includes(encodeURIComponent("員工包.pdf")));
    assert.equal(file.headers.get("cache-control"), "private, no-store");
    assert.equal(file.headers.get("x-content-type-options"), "nosniff");
    assert.deepEqual(opened, [zhFile.storagePath]);
    assert.equal(w.state.downloads.length, 1);
    const { userId, purchaseId, fileId, fileName } = w.state.downloads[0];
    assert.deepEqual({ userId, purchaseId, fileId, fileName }, { userId: owner.id, purchaseId: purchase.id, fileId: zhFile.id, fileName: "員工包.pdf" });

    // My Downloads list and the menu counter need a session and only show one's own.
    assert.equal((await get("/digital-downloads")).status, 401);
    assert.equal((await get("/digital-downloads/summary")).status, 401);
    assert.deepEqual(await (await get("/digital-downloads/summary", owner.id)).json(), { count: 1 });
    assert.deepEqual(await (await get("/digital-downloads/summary", stranger.id)).json(), { count: 0 });
    assert.equal(((await (await get("/digital-downloads", stranger.id)).json()) as { items: unknown[] }).items.length, 0);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
