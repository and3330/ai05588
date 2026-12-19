import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import fs from "node:fs";
import { Readable } from "node:stream";
import {
  authorizeDigitalDownload, cancelDigitalReferralOnRefund, settleDigitalPayment, startDigitalCheckout,
  type CoreFile, type CoreProduct, type CorePurchase, type CoreUser, type DigitalCommission, type DigitalGateway, type DigitalGateways,
  type DigitalRefundLedger, type DigitalStore, type DigitalTx, type FinanceSale,
} from "./digitalProductCore";
import { createDigitalPublicRouter } from "./digitalProductPublicRoutes";
import { DIGITAL_PAYMENT_KIND, type DigitalGatewayName, type DigitalLang } from "./digitalProductPolicy";
import { createDigitalLocalCallbackRouter } from "./digitalProductLocalCallbacks";
import { digitalLocalReference, localGatewayPayment, type LocalGateway } from "./digitalProductLocalPayments";

/**
 * The real checkout, settlement and download code against an in-memory store and a fake
 * payment provider. No database, no network, no mail is sent. The database implementation
 * of the same store is covered by digitalProducts.integration.test.ts.
 */
const BASE = "https://example.invalid";

type StoredUser = CoreUser & { passwordHash: string; referralCode?: string | null; referredBy?: number | null };
type Mail = { eventKey: string; reference: string; userId: number; to: string; subject: string; html: string };

function world() {
  const state = {
    products: [] as CoreProduct[], users: [] as StoredUser[], purchases: [] as CorePurchase[],
    files: [] as CoreFile[], templates: [] as Array<{ productId: number; lang: DigitalLang; subject: string; body: string }>,
    mails: [] as Mail[], downloads: [] as Array<{ userId: number; purchaseId: number | null; fileId: number; fileName: string }>,
    intents: new Map<string, { id: string; provider: DigitalGatewayName; status: string; amount: number; currency: string; merchantOrderId: string | null; metadata: Record<string, string> }>(),
    providerReads: 0,
    // What the order centre and the finance reports would see.
    sales: [] as FinanceSale[],
    // The referral ledger, and the codes remembered per email (referral_tracking).
    commissions: [] as Array<DigitalCommission & { status: "pending" }>,
    tracked: new Map<string, string>(),
  };
  /** Makes the next commission insert(s) fail, as a database error would. */
  const failCommissionInsert = { times: 0 };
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
    recordFinanceSale: async sale => { state.sales.push({ ...sale }); },
    getReferredBy: async userId => state.users.find(u => u.id === userId)?.referredBy ?? null,
    findReferrerIdByCode: async code => state.users.find(u => u.referralCode === code)?.id ?? null,
    bindReferrer: async (userId, referrerId) => { const user = state.users.find(u => u.id === userId)!; if (user.referredBy == null) user.referredBy = referrerId; },
    hasReferralCommission: async purchaseId => state.commissions.some(c => c.purchaseId === purchaseId),
    insertReferralCommission: async commission => {
      if (failCommissionInsert.times > 0) { failCommissionInsert.times--; throw new Error("commission ledger unavailable"); }
      state.commissions.push({ ...commission, status: "pending" });
    },
  };

  const store: DigitalStore = {
    // One transaction at a time (the row lock), rolled back as a whole when it throws.
    transaction: fn => {
      const run = queue.then(async () => {
        const snapshot = structuredClone({ users: state.users, purchases: state.purchases, mails: state.mails, sales: state.sales, commissions: state.commissions });
        try { return await fn(tx); } catch (err) {
          state.users = snapshot.users; state.purchases = snapshot.purchases; state.mails = snapshot.mails; state.sales = snapshot.sales;
          state.commissions = snapshot.commissions;
          throw err;
        }
      });
      queue = run.catch(() => {});
      return run;
    },
    findProductBySlug: async slug => state.products.find(p => p.slug === slug) ?? null,
    findUserByEmail: async email => state.users.find(u => sameEmail(u.email, email)) ?? null,
    lookupTrackedReferral: async email => state.tracked.get(email.trim().toLowerCase()) ?? null,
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
  // A stand-in provider. Each one only knows the payments it opened itself.
  const fakeGateway = (provider: DigitalGatewayName, prefix: string): DigitalGateway & { configured: boolean } => ({
    configured: true,
    isConfigured() { return this.configured; },
    createPayment: async input => {
      const id = `${prefix}_fixture_${++intentSeq}`;
      state.intents.set(id, { id, provider, status: "REQUIRES_PAYMENT_METHOD", amount: input.amountUsdCents / 100, currency: "USD", merchantOrderId: input.orderNo, metadata: input.metadata });
      return { id, url: `https://${provider}.example.invalid/?payment=${id}&success=${encodeURIComponent(input.successUrl)}` };
    },
    retrievePayment: async id => {
      state.providerReads++;
      const intent = state.intents.get(id);
      if (!intent || intent.provider !== provider) throw new Error("Unknown payment");
      return { id: intent.id, paid: intent.status === "SUCCEEDED", amountCents: Math.round(intent.amount * 100), currency: intent.currency, orderNo: intent.merchantOrderId };
    },
  });
  const gateway = fakeGateway("airwallex", "int");
  const stripe = fakeGateway("stripe", "cs");
  const gateways: DigitalGateways = { airwallex: gateway, stripe };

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
  const deps = { store, gateways, hashPassword: async (password: string) => `hashed(${password})`, baseUrl: BASE };
  const checkout = (input: Record<string, unknown> = {}) => startDigitalCheckout(deps, {
    slug: "ai-employee-pack-basic", lang: "zh", name: "新買家", email: "buyer@example.invalid", password: "secret1", ...input,
  });
  const pay = (intentId: string) => { state.intents.get(intentId)!.status = "SUCCEEDED"; };
  /** Settles through the gateway the order was opened with, unless the test names another. */
  const settle = (gatewayPaymentId: string, via?: DigitalGatewayName) => settleDigitalPayment({ store, gateways, baseUrl: BASE }, {
    gateway: via ?? state.purchases.find(p => p.gatewayPaymentId === gatewayPaymentId)?.gateway ?? "airwallex", gatewayPaymentId,
  });
  /** Checkout then pay; returns the pending purchase's payment id. */
  const buy = async (input: Record<string, unknown> = {}) => {
    const result = await checkout(input);
    assert.equal(result.ok, true, JSON.stringify(result));
    const purchase = state.purchases.find(p => result.ok && p.orderNo === result.orderNo)!;
    pay(purchase.gatewayPaymentId!);
    return purchase.gatewayPaymentId!;
  };
  return { state, store, gateway, stripe, gateways, deps, addProduct, addUser, addFile, checkout, pay, settle, buy, failCommissionInsert };
}

function localWorld(gateway: LocalGateway, priceTwd = 890) {
  const w = world();
  const product = w.addProduct({ priceTwd });
  w.gateways[gateway] = {
    isConfigured: () => true,
    async createPayment(input) {
      assert.equal(input.amountTwd, priceTwd);
      return { id: digitalLocalReference(input.orderNo), url: "https://gateway.example.invalid/", fields: { credit: "1" } };
    },
    async retrievePayment() { throw new Error("Local payments must not poll or query an external provider"); },
  };
  const settle = (amount = priceTwd) => {
    const p = w.state.purchases[0];
    return settleDigitalPayment({
      store: w.store, gateways: w.gateways, baseUrl: BASE,
      verifiedLocalPayment: localGatewayPayment({ reference: p.gatewayPaymentId!, amountTwd: amount, paid: true, tradeNo: "provider-trade-fixture" }, p.orderNo),
    }, { gateway, gatewayPaymentId: p.gatewayPaymentId! });
  };
  return { ...w, product, settleLocal: settle };
}

test("digital Slack: concurrent USD callbacks notify once, only after commit, without credentials", async () => {
  for (const gateway of ["stripe", "airwallex"] as const) {
    const w = world();
    w.addProduct();
    const notices: unknown[] = [];
    w.store.notifyPaidPurchase = async notice => {
      assert.equal(w.state.purchases[0].status, "paid");
      assert.equal(w.state.sales.length, 1);
      assert.equal(w.state.mails.length, 1);
      assert.equal("buyerPasswordHash" in notice, false);
      notices.push(notice);
    };
    const id = await w.buy({ gateway, lang: "en" });
    const results = await Promise.all([w.settle(id), w.settle(id), w.settle(id)]);
    assert.equal(results.filter(r => r.outcome === "paid").length, 1);
    assert.equal(notices.length, 1);
    assert.equal((await w.settle(id)).outcome, "already");
    assert.equal(notices.length, 1);
  }
});

test("digital Slack: local gateways notify only after verified payment, never mismatch or replay", async () => {
  for (const gateway of ["ecpay", "newebpay"] as const) {
    const w = localWorld(gateway);
    const notices: unknown[] = [];
    w.store.notifyPaidPurchase = async notice => { notices.push(notice); };
    await w.checkout({ gateway });
    assert.equal((await w.settleLocal(1)).outcome, "mismatch");
    assert.equal(notices.length, 0);
    assert.equal((await w.settleLocal()).outcome, "paid");
    assert.equal((await w.settleLocal()).outcome, "already");
    assert.equal(notices.length, 1);
  }
});

test("digital Slack: outage cannot revoke a paid buyer's downloads", async () => {
  const w = world();
  const product = w.addProduct();
  const file = w.addFile(product, "zh", "fixture.pdf");
  let attempts = 0;
  w.store.notifyPaidPurchase = async () => { attempts++; throw new Error("mock Slack unavailable"); };
  const id = await w.buy();
  assert.equal((await w.settle(id)).outcome, "paid");
  const purchase = w.state.purchases[0];
  assert.equal((await authorizeDigitalDownload(w.store, { userId: purchase.userId!, fileId: file.id })).ok, true);
  assert.equal((await w.settle(id)).outcome, "already");
  assert.equal(attempts, 1);
});

test("digital Slack: pending and duplicate purchases never send a new sale notice", async () => {
  const w = world();
  w.addProduct();
  let notices = 0;
  w.store.notifyPaidPurchase = async () => { notices++; };
  await w.checkout();
  const firstId = w.state.purchases[0].gatewayPaymentId!;
  assert.equal((await w.settle(firstId)).outcome, "not_paid");
  assert.equal(notices, 0);
  // Both orders open before ownership exists; the second payment must be flagged duplicate.
  const secondId = await w.buy();
  w.pay(firstId);
  assert.equal((await w.settle(firstId)).outcome, "paid");
  assert.equal((await w.settle(secondId)).outcome, "duplicate");
  assert.equal(notices, 1);
});

test("digital Slack: failed transaction never notifies", async () => {
  const w = world();
  w.addProduct();
  let notices = 0;
  w.store.notifyPaidPurchase = async () => { notices++; };
  const id = await w.buy();
  w.store.transaction = async () => { throw new Error("mock transaction rollback"); };
  await assert.rejects(() => w.settle(id), /mock transaction rollback/);
  assert.equal(notices, 0);
});

test("local TWD: both gateways snapshot the approved price and fulfill exactly once", async () => {
  for (const gateway of ["ecpay", "newebpay"] as const) for (const priceTwd of [890, 1980]) {
    const w = localWorld(gateway, priceTwd);
    const referrer = w.addUser({ email: "referrer@example.invalid", referralCode: "LOCAL10" });
    const checkout = await w.checkout({ gateway, referralCode: "LOCAL10", priceTwd: 1 });
    assert.ok(checkout.ok && checkout.fields);
    const p = w.state.purchases[0];
    assert.equal(p.currency, "TWD"); assert.equal(p.priceTwd, priceTwd);
    // Price changes after checkout cannot change the bought amount.
    w.product.priceTwd = priceTwd + 100;
    assert.equal((await w.settleLocal(priceTwd - 1)).outcome, "mismatch");
    assert.equal(w.state.mails.length, 0); assert.equal(w.state.sales.length, 0);
    assert.equal((await w.settleLocal()).outcome, "paid");
    assert.equal((await w.settleLocal()).outcome, "already");
    assert.equal(w.state.mails.length, 1); assert.equal(w.state.sales.length, 1);
    assert.equal(w.state.sales[0].currency, "TWD"); assert.equal(w.state.sales[0].priceTwd, priceTwd);
    assert.equal(w.state.sales[0].gatewayTradeNo, "provider-trade-fixture");
    assert.equal(w.state.commissions[0].referrerId, referrer.id);
    assert.equal(w.state.commissions[0].orderAmountTwd, priceTwd);
    assert.equal(w.state.commissions[0].commissionTwd, Math.floor(priceTwd * .1));
    const file = w.addFile(w.product, "zh", "fixture.pdf");
    assert.equal((await authorizeDigitalDownload(w.store, { userId: p.userId!, fileId: String(file.id) })).ok, true);
    const stranger = w.addUser({ email: "stranger@example.invalid" });
    const denied = await authorizeDigitalDownload(w.store, { userId: stranger.id, fileId: String(file.id) });
    assert.ok(!denied.ok && denied.status === 403);
  }
});

test("local TWD: English edition, missing price, drafts and development live gateways cannot create orders", async () => {
  for (const gateway of ["ecpay", "newebpay"] as const) {
    const w = localWorld(gateway);
    assert.equal((await w.checkout({ gateway, lang: "en" })).ok, false);
    w.product.priceTwd = null;
    assert.equal((await w.checkout({ gateway })).ok, false);
    w.product.priceTwd = 890; w.product.status = "draft";
    assert.equal((await w.checkout({ gateway })).ok, false);
    w.product.status = "active";
    const blocked = await startDigitalCheckout({ ...w.deps, blockedInDev: () => true }, {
      slug: w.product.slug, lang: "zh", name: "Test", email: "test@example.invalid", password: "fixture-password", gateway,
    });
    assert.ok(!blocked.ok && blocked.code === "LIVE_GATEWAY_IN_DEV");
    assert.equal(w.state.purchases.length, 0);
  }
});

test("local TWD: unsigned polling never grants downloads; concurrent notifications remain atomic", async () => {
  const w = localWorld("ecpay");
  await w.checkout({ gateway: "ecpay" });
  const p = w.state.purchases[0];
  assert.equal((await w.settle(p.gatewayPaymentId!, "ecpay")).outcome, "not_paid");
  const results = await Promise.all([w.settleLocal(), w.settleLocal()]);
  assert.deepEqual(results.map(r => r.outcome).sort(), ["already", "paid"]);
  assert.equal(w.state.sales.length, 1);
});

test("local TWD HTTP: return does not fulfill; invalid callbacks fail, valid notify grants once", async () => {
  for (const gateway of ["ecpay", "newebpay"] as const) {
    const w = localWorld(gateway); await w.checkout({ gateway });
    const p = w.state.purchases[0];
    const app = express();
    app.use("/api", createDigitalLocalCallbackRouter({
      store: w.store, gateways: w.gateways, baseUrl: () => BASE,
      verify: async (_gateway, body) => {
        const form = body as Record<string, string>;
        return form.fixture === "verified"
          ? { reference: p.gatewayPaymentId!, paid: true, amountTwd: Number(form.amount), tradeNo: "fixture-trade" } : null;
      },
    }));
    const server = app.listen(0, "127.0.0.1"); await new Promise<void>(resolve => server.once("listening", resolve));
    const port = (server.address() as { port: number }).port;
    const send = (kind: string, body: string) => fetch(`http://127.0.0.1:${port}/api/digital-products/payments/${gateway}/${kind}`, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body, redirect: "manual",
    });
    try {
      assert.equal((await send("notify", "fixture=forged&amount=890")).status, 400);
      assert.equal((await send("return", "fixture=verified&amount=890")).status, 303);
      assert.equal(p.status, "pending");
      assert.equal((await send("notify", "fixture=verified&amount=1")).status, 400);
      assert.equal((await send("notify", "fixture=verified&amount=890")).status, 200);
      assert.equal((await send("notify", "fixture=verified&amount=890")).status, 200);
      assert.equal(p.status, "paid"); assert.equal(w.state.sales.length, 1); assert.equal(w.state.mails.length, 1);
    } finally { await new Promise<void>(resolve => server.close(() => resolve())); }
  }
});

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

  assert.deepEqual(await w.settle(paymentId), { outcome: "paid", purchaseId: w.state.purchases[0].id, referral: { booked: false, reason: "no_referrer" } });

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

test("staff course gifts: four language editions stream and log without creating purchases or notifications", async () => {
  const w = world();
  const basic = w.addProduct({ status: "draft" });
  const advanced = w.addProduct({ slug: "ai-employee-pack-advanced", status: "draft" });
  const unrelated = w.addProduct({ slug: "unrelated-ebook" });
  const giftFiles = [basic, advanced].flatMap(p => ["zh", "en"].map(lang => w.addFile(p, lang as DigitalLang, `${p.slug}-${lang}.pdf`)));
  const unrelatedFile = w.addFile(unrelated, "zh", "other.pdf");
  const student = w.addUser();
  let eligible = true;
  w.store.findCourseDownloadGrant = async (userId, productId) =>
    eligible && userId === student.id && [basic.id, advanced.id].includes(productId)
      ? { courseSlug: "ai-staff-gorkbot", grantedAt: new Date() } : null;
  const app = express();
  app.use((req, _res, next) => {
    (req as any).session = { userId: Number(req.get("x-test-user")) || undefined }; next();
  });
  const opened: string[] = [];
  app.use("/api", createDigitalPublicRouter({
    store: w.store, gateways: w.gateways, hashPassword: w.deps.hashPassword, baseUrl: () => BASE,
    settle: (gateway, id) => w.settle(id, gateway),
    listMyDownloads: async () => [], countMyDownloads: async () => 0,
    openFile: path => { opened.push(path); return Readable.from(["GIFT-PDF"]); },
  }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/digital-downloads/files`;
  const get = (fileId: number, userId?: number) => fetch(`${url}/${fileId}`, {
    headers: userId ? { "x-test-user": String(userId) } : {},
  });
  try {
    for (const file of giftFiles) {
      const response = await get(file.id, student.id);
      assert.equal(response.status, 200);
      assert.equal(await response.text(), "GIFT-PDF");
    }
    assert.equal(w.state.downloads.length, 4);
    assert.ok(w.state.downloads.every(log => log.purchaseId === null && log.userId === student.id));
    assert.equal((await get(giftFiles[0].id)).status, 401);
    assert.equal((await get(giftFiles[0].id, student.id + 100)).status, 403);
    assert.equal((await get(unrelatedFile.id, student.id)).status, 403);
    eligible = false;
    assert.equal((await get(giftFiles[0].id, student.id)).status, 403, "revoked course gift cannot download");
    assert.equal(opened.length, 4);
    assert.equal(w.state.purchases.length, 0); assert.equal(w.state.mails.length, 0);
    assert.equal(w.state.sales.length, 0); assert.equal(w.state.commissions.length, 0);
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); }
});

test("staff gifts block redundant checkout, but paid ownership survives course revocation", async () => {
  const w = world();
  const product = w.addProduct();
  const file = w.addFile(product, "zh", "paid.pdf");
  const user = w.addUser({ email: "owner@example.invalid" });
  w.store.findCourseDownloadGrant = async () => ({ courseSlug: "ai-staff-gorkbot", grantedAt: new Date() });
  const blocked = await w.checkout({ email: user.email });
  assert.ok(!blocked.ok && blocked.code === "ALREADY_OWNED");
  assert.equal(w.state.purchases.length, 0);
  assert.equal(w.state.intents.size, 0);
  w.store.findCourseDownloadGrant = async () => null;
  await w.settle(await w.buy({ email: user.email }));
  const result = await authorizeDigitalDownload(w.store, { userId: user.id, fileId: file.id });
  assert.ok(result.ok && result.source === "purchase" && result.purchase);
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
  const blocked = new Set<DigitalGatewayName>();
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
    store: w.store, gateways: w.gateways, hashPassword: w.deps.hashPassword, baseUrl: () => BASE,
    settle: (gateway, gatewayPaymentId) => w.settle(gatewayPaymentId, gateway),
    blockedInDev: gateway => blocked.has(gateway),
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
    assert.deepEqual(await info.json(), { slug: "ai-employee-pack-basic", name: "員工包初階", nameEn: "Employee Pack Basic", priceUsdCents: 2900, priceTwd: null, currency: "USD", langs: ["zh", "en"], gateways: ["airwallex", "stripe"] });

    // The development brake answers 503 with its own code and opens nothing.
    blocked.add("stripe");
    const braked = await post("/digital-products/ai-employee-pack-basic/checkout", { lang: "zh", name: "買家", email: "owner@example.invalid", password: "secret1", gateway: "stripe" });
    assert.equal(braked.status, 503);
    assert.equal(((await braked.json()) as { code: string }).code, "LIVE_GATEWAY_IN_DEV");
    assert.equal(w.state.purchases.length, 0);
    assert.equal(w.state.intents.size, 0);
    blocked.clear();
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

// ---------- Second round: Stripe alongside Airwallex, the development brake, the finance ledger ----------

test("Stripe: the buyer's choice opens a Stripe payment only, and it settles only through Stripe", async () => {
  const w = world();
  w.addProduct({ priceUsdCents: 6900 });
  const result = await w.checkout({ gateway: "stripe" });
  assert.equal(result.ok, true);
  assert.ok(result.ok && result.url.startsWith("https://stripe.example.invalid/"));
  const [purchase] = w.state.purchases;
  assert.equal(purchase.gateway, "stripe");
  const [payment] = [...w.state.intents.values()];
  assert.deepEqual([payment.provider, payment.amount, payment.currency, payment.merchantOrderId], ["stripe", 69, "USD", purchase.orderNo]);
  assert.equal(payment.metadata.kind, DIGITAL_PAYMENT_KIND);

  w.pay(purchase.gatewayPaymentId!);
  // The same id arriving on the Airwallex side finds no order: an order belongs to one gateway.
  assert.equal((await w.settle(purchase.gatewayPaymentId!, "airwallex")).outcome, "unknown");
  assert.equal(w.state.purchases[0].status, "pending");

  const together = await Promise.all([w.settle(purchase.gatewayPaymentId!, "stripe"), w.settle(purchase.gatewayPaymentId!, "stripe")]);
  assert.deepEqual(together.map(r => r.outcome).sort(), ["already", "paid"]);
  assert.equal(w.state.purchases[0].status, "paid");
  assert.equal(w.state.mails.length, 1);
  assert.equal(w.state.sales.length, 1);
  assert.equal(w.state.sales[0].gateway, "stripe");
});

test("Stripe: unpaid, underpaid, wrong currency or another order's session records nothing", async () => {
  const w = world();
  w.addProduct();
  await w.checkout({ gateway: "stripe" });
  const purchase = w.state.purchases[0];
  const payment = w.state.intents.get(purchase.gatewayPaymentId!)!;
  assert.equal((await w.settle(payment.id)).outcome, "not_paid");
  payment.status = "SUCCEEDED"; payment.amount = 0.29;
  assert.equal((await w.settle(payment.id)).outcome, "mismatch");
  payment.amount = 29; payment.currency = "twd";
  assert.equal((await w.settle(payment.id)).outcome, "mismatch");
  payment.currency = "usd"; payment.merchantOrderId = null;
  assert.equal((await w.settle(payment.id)).outcome, "mismatch");
  assert.deepEqual([w.state.purchases[0].status, w.state.users.length, w.state.mails.length, w.state.sales.length], ["pending", 0, 0, 0]);
  payment.merchantOrderId = purchase.orderNo;
  assert.equal((await w.settle(payment.id)).outcome, "paid", "Stripe reports the currency in lower case");
});

test("payment method: Airwallex when unspecified, unknown names refused, an unconfigured gateway is unavailable", async () => {
  const w = world();
  w.addProduct();
  assert.equal((await w.checkout()).ok, true);
  assert.equal(w.state.purchases[0].gateway, "airwallex");
  for (const gateway of ["paypal", "Stripe", 5, {}]) {
    const refused = await w.checkout({ gateway, email: "other@example.invalid" });
    assert.deepEqual([refused.ok, !refused.ok && refused.status, !refused.ok && refused.code], [false, 400, "GATEWAY_INVALID"], String(gateway));
  }
  w.stripe.configured = false;
  const off = await w.checkout({ gateway: "stripe", email: "other@example.invalid" });
  assert.deepEqual([off.ok, !off.ok && off.status, !off.ok && off.code], [false, 503, "GATEWAY_UNAVAILABLE"]);
  assert.equal((await w.checkout({ gateway: "airwallex", email: "other@example.invalid" })).ok, true, "the other gateway keeps working");
  assert.equal(w.state.purchases.length, 2);
});

test("development brake: a live gateway opens no payment and stores nothing; the other gateway is unaffected", async () => {
  const w = world();
  w.addProduct();
  const deps = { ...w.deps, blockedInDev: (gateway: DigitalGatewayName) => gateway === "stripe" };
  const input = { slug: "ai-employee-pack-basic", lang: "zh", name: "買家", email: "buyer@example.invalid", password: "secret1" };
  const refused = await startDigitalCheckout(deps, { ...input, gateway: "stripe" });
  assert.deepEqual([refused.ok, !refused.ok && refused.status, !refused.ok && refused.code], [false, 503, "LIVE_GATEWAY_IN_DEV"]);
  assert.ok(!refused.ok && refused.message.includes("sk_test_"), "the message says what to change");
  assert.equal(w.state.purchases.length, 0);
  assert.equal(w.state.intents.size, 0);
  assert.equal((await startDigitalCheckout(deps, { ...input, gateway: "airwallex" })).ok, true);

  const both = { ...w.deps, blockedInDev: () => true };
  const airwallex = await startDigitalCheckout(both, { ...input, email: "second@example.invalid" });
  assert.equal(!airwallex.ok && airwallex.code, "LIVE_GATEWAY_IN_DEV");
  assert.ok(!airwallex.ok && airwallex.message.includes("AIRWALLEX_ENV"));
  // A draft still answers 404 first: the brake never reveals or changes what is on sale.
  w.state.products[0].status = "draft";
  const draft = await startDigitalCheckout(both, input);
  assert.equal(!draft.ok && draft.status, 404);
});

test("finance: a paid order is booked exactly once, in the same step as the payment; nothing else is", async () => {
  const w = world();
  w.addProduct({ priceUsdCents: 6900, slug: "ai-employee-pack-advanced", name: "AI Agent 員工包｜進階版", nameEn: "AI Agent Employee Pack - Advanced" });
  const input = { slug: "ai-employee-pack-advanced", lang: "en" };
  // Two tabs, both paid: the first is the sale, the second is flagged for refund and is not income.
  await w.checkout(input); await w.checkout(input);
  const [a, b] = w.state.purchases;
  assert.equal((await w.settle(a.gatewayPaymentId!)).outcome, "not_paid");
  assert.equal(w.state.sales.length, 0, "nothing is booked before the provider confirms");
  w.pay(a.gatewayPaymentId!); w.pay(b.gatewayPaymentId!);
  await Promise.all([w.settle(a.gatewayPaymentId!), w.settle(a.gatewayPaymentId!), w.settle(a.gatewayPaymentId!)]);
  assert.equal((await w.settle(b.gatewayPaymentId!)).outcome, "duplicate");
  for (let i = 0; i < 3; i++) await w.settle(a.gatewayPaymentId!);

  assert.equal(w.state.sales.length, 1);
  const [sale] = w.state.sales;
  const buyer = w.state.users[0];
  assert.deepEqual(
    { userId: sale.userId, orderNo: sale.orderNo, productName: sale.productName, productSlug: sale.productSlug, lang: sale.lang,
      priceUsdCents: sale.priceUsdCents, gateway: sale.gateway, gatewayPaymentId: sale.gatewayPaymentId },
    { userId: buyer.id, orderNo: a.orderNo, productName: "AI Agent Employee Pack - Advanced", productSlug: "ai-employee-pack-advanced", lang: "en",
      priceUsdCents: 6900, gateway: "airwallex", gatewayPaymentId: a.gatewayPaymentId },
  );
});

test("finance: when recording fails the sale is rolled back with the payment, and the retry books it once", async () => {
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
  await assert.rejects(w.settle(paymentId));
  assert.deepEqual([w.state.purchases[0].status, w.state.sales.length], ["pending", 0]);
  assert.equal((await w.settle(paymentId)).outcome, "paid");
  assert.equal(w.state.sales.length, 1);
});

test("mail: the built-in text names the edition from the product, in the bought language", async () => {
  for (const [lang, slug, subject, line] of [
    ["zh", "ai-employee-pack-basic", "你的 AI Agent 員工包｜初階版 已經準備好了", "謝謝你購買 AI Agent 員工包｜初階版！"],
    ["en", "ai-employee-pack-advanced", "Your AI Agent Employee Pack - Advanced is ready", "Thanks for buying the AI Agent Employee Pack - Advanced!"],
  ] as const) {
    const w = world();
    w.addProduct({ slug, name: "AI Agent 員工包", nameEn: "AI Agent Employee Pack" });
    assert.equal((await w.settle(await w.buy({ slug, lang, name: "Amy" }))).outcome, "paid");
    const [mail] = w.state.mails;
    assert.equal(mail.subject, subject);
    assert.ok(mail.html.includes(line), mail.html);
    assert.ok(mail.html.includes(w.state.purchases[0].orderNo));
    assert.equal(/\{\{|待老闆確認|Pending owner approval/.test(mail.subject + mail.html), false);
  }
});

// ---------- Referral commission ----------

const commissionRows = (w: ReturnType<typeof world>) => w.state.commissions.map(({ description: _description, ...row }) => row);

test("referral: a new buyer who came with a friend's code is bound to that friend, and the friend gets 10% in New Taiwan dollars at the fixed rate", async () => {
  for (const [priceUsdCents, orderAmountTwd, commissionTwd, usd] of [[2900, 928, 92, "29"], [6900, 2208, 220, "69"]] as const) {
    const w = world();
    w.addProduct({ priceUsdCents });
    const referrer = w.addUser({ email: "friend@example.invalid", referralCode: "FRIEND88" });
    const paymentId = await w.buy({ referralCode: " friend88 ", attribution: { utm_source: "fb" } });
    const [purchase] = w.state.purchases;
    assert.deepEqual(JSON.parse(purchase.attribution!), { utm_source: "fb", referral_code: "FRIEND88" }, "the code is kept on the order, next to the utm values");
    assert.equal(w.state.intents.get(paymentId)!.metadata.referralCode, "FRIEND88", "and sent to the payment provider as metadata");
    assert.equal(w.state.commissions.length, 0, "nothing is booked before payment");

    const settled = await w.settle(paymentId);
    const buyer = w.state.users.find(u => u.email === "buyer@example.invalid")!;
    assert.deepEqual(settled, { outcome: "paid", purchaseId: purchase.id, referral: { booked: true, referrerId: referrer.id, orderAmountTwd, commissionTwd } });
    assert.equal(buyer.referredBy, referrer.id);
    assert.deepEqual(commissionRows(w), [{ referrerId: referrer.id, refereeId: buyer.id, purchaseId: purchase.id, orderAmountTwd, commissionTwd, status: "pending" }]);
    assert.equal(w.state.commissions[0].description, `新買家 購買數位商品 員工包初階 US$${usd} (~NT$${orderAmountTwd}) 佣金 10% (${purchase.orderNo})`);
  }
});

test("referral: one commission per order however often and from wherever the payment is reported", async () => {
  // Webhook re-sent, several requests at once, then more re-sends.
  const w = world();
  w.addProduct();
  w.addUser({ email: "friend@example.invalid", referralCode: "FRIEND88" });
  const paymentId = await w.buy({ referralCode: "FRIEND88" });
  const together = await Promise.all([1, 2, 3, 4, 5].map(() => w.settle(paymentId)));
  assert.deepEqual(together.map(r => r.outcome).sort(), ["already", "already", "already", "already", "paid"]);
  assert.equal(together.filter(r => r.referral?.booked).length, 1);
  for (let i = 0; i < 3; i++) assert.deepEqual(await w.settle(paymentId), { outcome: "already", purchaseId: w.state.purchases[0].id });
  assert.equal(w.state.commissions.length, 1);

  // Stripe and Airwallex both calling back about the same order, at the same time.
  const s = world();
  s.addProduct({ priceUsdCents: 6900 });
  s.addUser({ email: "friend@example.invalid", referralCode: "FRIEND88" });
  const stripeId = await s.buy({ gateway: "stripe", referralCode: "FRIEND88" });
  const both = await Promise.all([s.settle(stripeId, "airwallex"), s.settle(stripeId, "stripe"), s.settle(stripeId, "airwallex"), s.settle(stripeId, "stripe")]);
  assert.deepEqual(both.map(r => r.outcome).sort(), ["already", "paid", "unknown", "unknown"]);
  await s.settle(stripeId, "stripe"); await s.settle(stripeId, "airwallex");
  assert.deepEqual(commissionRows(s).map(c => [c.orderAmountTwd, c.commissionTwd]), [[2208, 220]]);
});

test("referral: the commission is part of the payment record; when that fails nothing is left behind, and the retry books it once", async () => {
  const w = world();
  w.addProduct();
  const referrer = w.addUser({ email: "friend@example.invalid", referralCode: "FRIEND88" });
  const paymentId = await w.buy({ referralCode: "FRIEND88" });
  const realTransaction = w.store.transaction;
  let failOnce = true;
  w.store.transaction = (<T>(fn: (tx: DigitalTx) => Promise<T>) => realTransaction(async tx => {
    const result = await fn(tx);
    if (failOnce) { failOnce = false; throw new Error("database went away"); }
    return result;
  })) as DigitalStore["transaction"];
  await assert.rejects(w.settle(paymentId));
  assert.deepEqual([w.state.purchases[0].status, w.state.commissions.length, w.state.users.length], ["pending", 0, 1], "no commission, no bound buyer");
  assert.equal((await w.settle(paymentId)).outcome, "paid");
  assert.equal(w.state.commissions.length, 1);
  assert.equal(w.state.users.find(u => u.email === "buyer@example.invalid")!.referredBy, referrer.id);

  // And the other way round: if the commission itself cannot be written, the order is not paid.
  const f = world();
  f.addProduct();
  f.addUser({ email: "friend@example.invalid", referralCode: "FRIEND88" });
  const failing = await f.buy({ referralCode: "FRIEND88" });
  f.failCommissionInsert.times = 1;
  await assert.rejects(f.settle(failing));
  assert.deepEqual([f.state.purchases[0].status, f.state.sales.length, f.state.mails.length, f.state.commissions.length], ["pending", 0, 0, 0]);
  assert.equal((await f.settle(failing)).outcome, "paid");
  assert.deepEqual([f.state.sales.length, f.state.mails.length, f.state.commissions.length], [1, 1, 1]);
});

test("referral: a duplicate payment books no commission", async () => {
  const w = world();
  w.addProduct();
  w.addUser({ email: "friend@example.invalid", referralCode: "FRIEND88" });
  await w.checkout({ referralCode: "FRIEND88" }); await w.checkout({ referralCode: "FRIEND88" });
  const [a, b] = w.state.purchases;
  w.pay(a.gatewayPaymentId!); w.pay(b.gatewayPaymentId!);
  assert.equal((await w.settle(a.gatewayPaymentId!)).outcome, "paid");
  const duplicate = await w.settle(b.gatewayPaymentId!);
  assert.deepEqual(duplicate, { outcome: "duplicate", purchaseId: b.id });
  await w.settle(b.gatewayPaymentId!);
  assert.deepEqual(commissionRows(w).map(c => c.purchaseId), [a.id], "only the order that was actually sold");
});

test("referral: no referrer, an unknown code or the buyer's own code books nothing", async () => {
  // No code at all.
  const none = world();
  none.addProduct();
  const plain = await none.settle(await none.buy());
  assert.deepEqual(plain.referral, { booked: false, reason: "no_referrer" });
  assert.equal(none.state.purchases[0].attribution, null);
  assert.equal("referralCode" in [...none.state.intents.values()][0].metadata, false);

  // A code nobody owns, and things that are not codes.
  for (const referralCode of ["NOBODY99", "", "   ", "a b", "<script>", "x".repeat(41), 12345, null, { code: "FRIEND88" }]) {
    const w = world();
    w.addProduct();
    w.addUser({ email: "friend@example.invalid", referralCode: "FRIEND88" });
    const result = await w.settle(await w.buy({ referralCode }));
    assert.deepEqual([result.outcome, result.referral], ["paid", { booked: false, reason: "no_referrer" }], String(referralCode));
    assert.equal(w.state.commissions.length, 0);
    assert.equal(w.state.users.find(u => u.email === "buyer@example.invalid")!.referredBy ?? null, null, "nobody is bound");
  }

  // A member buying with their own code: not bound to themselves, no commission.
  const self = world();
  self.addProduct();
  const member = self.addUser({ email: "buyer@example.invalid", referralCode: "MYOWN234" });
  const own = await self.settle(await self.buy({ referralCode: "MYOWN234" }));
  assert.deepEqual([own.outcome, own.referral], ["paid", { booked: false, reason: "self_referral" }]);
  assert.deepEqual([member.referredBy ?? null, self.state.commissions.length], [null, 0]);

  // An account that somehow names itself as its referrer is not paid either.
  const loop = world();
  loop.addProduct();
  const odd = loop.addUser({ email: "buyer@example.invalid", referralCode: "MYOWN234" });
  odd.referredBy = odd.id;
  assert.deepEqual((await loop.settle(await loop.buy())).referral, { booked: false, reason: "self_referral" });
  assert.equal(loop.state.commissions.length, 0);
});

test("referral: a buyer who already has a referrer keeps it (course rule), with or without a code on the order", async () => {
  const w = world();
  w.addProduct();
  const first = w.addUser({ email: "first@example.invalid", referralCode: "FIRST222" });
  const other = w.addUser({ email: "other@example.invalid", referralCode: "OTHER333" });
  const member = w.addUser({ email: "buyer@example.invalid", referredBy: first.id });
  const withCode = await w.settle(await w.buy({ referralCode: "OTHER333" }));
  assert.deepEqual(withCode.referral, { booked: true, referrerId: first.id, orderAmountTwd: 928, commissionTwd: 92 });
  assert.equal(member.referredBy, first.id, "the existing referrer is not replaced");
  const noCode = await w.settle(await w.buy({ lang: "en" }));
  assert.deepEqual(noCode.referral, { booked: true, referrerId: first.id, orderAmountTwd: 928, commissionTwd: 92 });
  assert.deepEqual(commissionRows(w).map(c => [c.referrerId, c.refereeId]), [[first.id, member.id], [first.id, member.id]]);
  assert.equal(w.state.commissions.some(c => c.referrerId === other.id), false);
});

test("referral: with no code from the page, the one remembered for the buyer's email is used; a typed code wins over it", async () => {
  const w = world();
  w.addProduct();
  const tracked = w.addUser({ email: "tracked@example.invalid", referralCode: "TRACK444" });
  const typed = w.addUser({ email: "typed@example.invalid", referralCode: "TYPED555" });
  w.state.tracked.set("buyer@example.invalid", "TRACK444");
  w.state.tracked.set("second@example.invalid", "TRACK444");
  assert.deepEqual((await w.settle(await w.buy({ email: "Buyer@Example.invalid" }))).referral, { booked: true, referrerId: tracked.id, orderAmountTwd: 928, commissionTwd: 92 });
  assert.equal((await w.settle(await w.buy({ email: "second@example.invalid", referralCode: "TYPED555" }))).referral?.booked && w.state.commissions[1].referrerId, typed.id);
  // A failing lookup never blocks a sale.
  w.store.lookupTrackedReferral = async () => { throw new Error("tracking table unavailable"); };
  assert.deepEqual((await w.settle(await w.buy({ email: "third@example.invalid" }))).referral, { booked: false, reason: "no_referrer" });
});

test("referral: over HTTP the checkout request carries the code; a price or commission in the request is ignored", async () => {
  const w = world();
  w.addProduct();
  const referrer = w.addUser({ email: "friend@example.invalid", referralCode: "FRIEND88" });
  const app = express();
  app.use(express.json());
  app.use("/api", createDigitalPublicRouter({
    store: w.store, gateways: w.gateways, hashPassword: w.deps.hashPassword, baseUrl: () => BASE,
    settle: async (gateway, gatewayPaymentId) => settleDigitalPayment({ store: w.store, gateways: w.gateways, baseUrl: BASE }, { gateway, gatewayPaymentId }),
    listMyDownloads: async () => [], countMyDownloads: async () => 0, openFile: () => Readable.from([]),
  }));
  const server = app.listen(0);
  try {
    const port = (server.address() as { port: number }).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/digital-products/ai-employee-pack-basic/checkout`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lang: "zh", name: "新買家", email: "buyer@example.invalid", password: "secret1", referralCode: "friend88",
        commissionAmount: 99999, orderAmount: 99999, referredBy: 1, priceUsdCents: 1 }),
    });
    assert.equal(res.status, 200);
    const [purchase] = w.state.purchases;
    w.pay(purchase.gatewayPaymentId!);
    assert.deepEqual((await w.settle(purchase.gatewayPaymentId!)).referral, { booked: true, referrerId: referrer.id, orderAmountTwd: 928, commissionTwd: 92 });
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test("refund: a pending commission of that order is cancelled; a confirmed one is left alone and reported", async () => {
  type Line = { id: number; orderType: string; orderId: number | null; referrerId: number; commissionAmount: number; status: string };
  const lines: Line[] = [
    { id: 1, orderType: "digital_product", orderId: 10, referrerId: 7, commissionAmount: 92, status: "pending" },
    { id: 2, orderType: "digital_product", orderId: 11, referrerId: 7, commissionAmount: 220, status: "confirmed" },
    { id: 3, orderType: "digital_product", orderId: 12, referrerId: 8, commissionAmount: 92, status: "pending" },
    // A course line that happens to carry the same number must never be touched.
    { id: 4, orderType: "course_purchase", orderId: 10, referrerId: 7, commissionAmount: 3980, status: "pending" },
    { id: 5, orderType: "credit_topup", orderId: 11, referrerId: 7, commissionAmount: 100, status: "confirmed" },
  ];
  const balances = new Map([[7, 220], [8, 0]]);
  const mine = (purchaseId: number, status: string) => lines.filter(l => l.orderType === "digital_product" && l.orderId === purchaseId && l.status === status);
  const ledger: DigitalRefundLedger = {
    cancelPendingCommissions: async purchaseId => mine(purchaseId, "pending").map(l => { l.status = "cancelled"; return { id: l.id, referrerId: l.referrerId, commissionAmount: l.commissionAmount }; }),
    listConfirmedCommissions: async purchaseId => mine(purchaseId, "confirmed").map(l => ({ id: l.id, referrerId: l.referrerId, commissionAmount: l.commissionAmount })),
  };

  assert.deepEqual(await cancelDigitalReferralOnRefund(ledger, 10),
    { cancelledCount: 1, cancelledAmount: 92, confirmedCount: 0, confirmedAmount: 0, confirmedIds: [] });
  assert.deepEqual(await cancelDigitalReferralOnRefund(ledger, 11),
    { cancelledCount: 0, cancelledAmount: 0, confirmedCount: 1, confirmedAmount: 220, confirmedIds: [2] }, "reported, not reversed");
  assert.deepEqual(await cancelDigitalReferralOnRefund(ledger, 999),
    { cancelledCount: 0, cancelledAmount: 0, confirmedCount: 0, confirmedAmount: 0, confirmedIds: [] }, "an order without commission");
  assert.deepEqual(lines.map(l => l.status), ["cancelled", "confirmed", "pending", "pending", "confirmed"]);
  assert.deepEqual([...balances], [[7, 220], [8, 0]], "no balance is changed by a refund");
  // Asking again changes nothing.
  assert.deepEqual((await cancelDigitalReferralOnRefund(ledger, 10)).cancelledCount, 0);
});

test("refund: the database side only matches digital-product lines, runs in the refund transaction, and never touches a balance", () => {
  const read = (file: string) => fs.readFileSync(new URL(file, import.meta.url), "utf8");
  const referral = read("./digitalProductReferral.ts");
  const code = referral.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  assert.ok(code.includes('eq(commissions.orderType, DIGITAL_REFERRAL_ORDER_TYPE), eq(commissions.orderId, purchaseId)'));
  assert.ok(code.includes('.set({ status: "cancelled" })') && code.includes('eq(commissions.status, "pending")'));
  assert.equal(/referralBalance|referral_balance|\.delete\(|processReferralCommission|processReferralReward|credits/.test(code), false);
  assert.equal(/\bdb\.(select|insert|update|transaction)/.test(code), false, "always on the executor it is given, never on its own connection");
  const store = read("./digitalProductStore.ts");
  const refund = store.slice(store.indexOf("export async function adminMarkRefunded"));
  assert.ok(refund.includes("db.transaction(async tx =>") && refund.includes("cancelDigitalReferralOnRefund(digitalRefundLedger(tx), row.id)"));
  assert.ok(store.includes("...digitalReferralTx(tx),"), "booking runs on the settlement transaction");
});
