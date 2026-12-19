import assert from "node:assert/strict";
import test from "node:test";
import crypto from "node:crypto";

/**
 * Digital products against the real development database (needs DATABASE_URL and the
 * digital_* tables: run `lib/db/drizzle/0046_digital_products.sql` first).
 *
 * Skipped when there is no database. Payment provider and mail are faked: nothing is
 * charged, nothing is sent. Every row it creates is removed at the end.
 *
 *   pnpm --filter @workspace/api-server run test:digital-products
 */
test("digital products on the development database", async (t) => {
  if (!process.env.DATABASE_URL) {
    t.skip("DATABASE_URL is required; run this on the Replit development database");
    return;
  }
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");

  const [{ db, pool }, schema, { and, eq, inArray, sql }] = await Promise.all([
    import("@workspace/db"), import("@workspace/db/schema"), import("drizzle-orm"),
  ]);
  const database = await pool.query("SELECT current_database() AS name");
  assert.equal(database.rows[0].name, "heliumdb", "Development database only");

  const { digitalStore, adminCreateProduct, adminAddFile, adminSaveTemplate, adminSetStatus, adminListProducts,
    adminMarkRefunded, langsMissingFiles, listMyDownloads, countMyDownloads } = await import("./digitalProductStore");
  const { startDigitalCheckout, settleDigitalPayment, authorizeDigitalDownload } = await import("./digitalProductCore");
  const { isPaidMember } = await import("./memberAccess");
  const { readNotificationPayload } = await import("./notificationOutbox");
  const { notificationDeliveryEnabled } = await import("./notificationWorker");
  type Gateway = import("./digitalProductCore").DigitalGateway;

  const {
    digitalProductsTable: products, digitalProductFilesTable: files, digitalPurchasesTable: purchases,
    digitalDownloadLogsTable: downloadLogs, notificationEmailsTable: emails, usersTable,
    coursesTable, productsTable, productPlansTable, courseEnrollmentsTable, courseAccessLevelsTable, courseAccessEntitlementsTable,
    purchasesTable: ledger, ordersTable, creditTransactionsTable, invoicesTable,
    referralCommissionsTable: commissions, referralTrackingTable: tracking, referralRewardsTable,
  } = schema;
  const { buildPlanToProjectMap, resolveProject } = await import("./financeReports");
  const { loadFinanceSales } = await import("./financeSales");
  const { issueEcpayInvoice } = await import("./ecpayInvoice");

  const token = crypto.randomUUID().slice(0, 8);
  const slug = `it-digital-${token}`;
  const buyerEmail = `Buyer.${token}@example.invalid`;
  const memberEmail = `member.${token}@example.invalid`;
  // Referral fixtures (section 8).
  const referrerEmail = `referrer.${token}@example.invalid`;
  const friendEmail = `friend.${token}@example.invalid`;
  const trackedEmail = `tracked.${token}@example.invalid`;
  const selfEmail = `self.${token}@example.invalid`;
  const strangerEmail = `stranger.${token}@example.invalid`;
  const fixtureEmails = [buyerEmail, memberEmail, referrerEmail, friendEmail, trackedEmail, selfEmail, strangerEmail].map(e => e.toLowerCase());
  const referrerCode = `IT${token.toUpperCase()}`;
  const selfCode = `SF${token.toUpperCase()}`;
  const BASE = "https://example.invalid";

  const intents = new Map<string, { id: string; status: string; amount: number; currency: string; merchantOrderId: string | null }>();
  const fakeGateway = (prefix: string): Gateway => ({
    isConfigured: () => true,
    createPayment: async input => {
      const id = `${prefix}_it_${crypto.randomUUID()}`;
      intents.set(id, { id, status: "REQUIRES_PAYMENT_METHOD", amount: input.amountUsdCents / 100, currency: "USD", merchantOrderId: input.orderNo });
      return { id, url: `https://pay.example.invalid/?payment=${id}` };
    },
    retrievePayment: async id => {
      const intent = intents.get(id);
      if (!intent) throw new Error("Unknown payment");
      return { id: intent.id, paid: intent.status === "SUCCEEDED", amountCents: Math.round(intent.amount * 100), currency: intent.currency, orderNo: intent.merchantOrderId };
    },
  });
  const gateways = { airwallex: fakeGateway("int"), stripe: fakeGateway("cs") };
  const deps = { store: digitalStore, gateways, hashPassword: async (password: string) => `fixture-hash(${password})`, baseUrl: BASE };
  const settle = (gatewayPaymentId: string, gateway: "airwallex" | "stripe" = "airwallex") =>
    settleDigitalPayment({ store: digitalStore, gateways, baseUrl: BASE }, { gateway, gatewayPaymentId });
  const courseSideCounts = async () => Promise.all(
    [coursesTable, productsTable, productPlansTable, courseEnrollmentsTable, courseAccessLevelsTable, courseAccessEntitlementsTable]
      .map(async table => (await db.select({ count: sql<number>`count(*)::int` }).from(table))[0].count));

  let productId = 0;
  try {
    // 1. Creating a digital product adds no course, product, plan, level or enrollment.
    const before = await courseSideCounts();
    const product = await adminCreateProduct({
      slug, name: "整合測試商品", nameEn: "Integration Fixture", priceUsdCents: 2900,
      langZhEnabled: true, langEnEnabled: true, sortOrder: 9999,
    });
    productId = product.id;
    assert.equal(product.status, "draft");
    assert.deepEqual(await courseSideCounts(), before);
    await assert.rejects(adminCreateProduct({ slug, name: "x", nameEn: null, priceUsdCents: 100, langZhEnabled: true, langEnEnabled: false, sortOrder: 0 }),
      (err: { code?: string; cause?: { code?: string } }) => err.code === "23505" || err.cause?.code === "23505");

    // 2. Drafts cannot be bought; files are required per language before going on sale.
    const draft = await startDigitalCheckout(deps, { slug, lang: "zh", name: "買家", email: buyerEmail, password: "secret1" });
    assert.equal(!draft.ok && draft.status, 404);
    assert.deepEqual(await langsMissingFiles(product), ["zh", "en"]);
    const zhFile = await adminAddFile({ productId, lang: "zh", displayName: "中文檔", storagePath: `digital-products/${crypto.randomUUID()}`, fileName: "zh.pdf", sizeBytes: 10, contentType: "application/pdf" });
    const enFile = await adminAddFile({ productId, lang: "en", displayName: "English file", storagePath: `digital-products/${crypto.randomUUID()}`, fileName: "en.pdf", sizeBytes: 10, contentType: "application/pdf" });
    assert.deepEqual(await langsMissingFiles(product), []);
    await adminSaveTemplate(productId, "zh", "中文 {{product_name}}", "嗨 {{name}} {{order_id}} {{download_url}}");
    await adminSaveTemplate(productId, "zh", "中文信 {{product_name}}", "嗨 {{name}} {{order_id}} {{download_url}}");
    await adminSaveTemplate(productId, "en", "English {{product_name}}", "Hello {{name}}");
    await adminSetStatus(productId, "active");

    // 3. New buyer: price comes from the database; account created on payment.
    const started = await startDigitalCheckout(deps, { slug, lang: "zh", name: "<b>買家</b>", email: buyerEmail, password: "secret1" });
    assert.equal(started.ok, true);
    const [pending] = await db.select().from(purchases).where(eq(purchases.productId, productId));
    assert.deepEqual([pending.status, pending.priceUsdCents, pending.userId], ["pending", 2900, null]);
    assert.equal(intents.get(pending.gatewayPaymentId!)!.amount, 29);
    assert.equal((await settle(pending.gatewayPaymentId!)).outcome, "not_paid");
    intents.get(pending.gatewayPaymentId!)!.status = "SUCCEEDED";

    // Webhook re-sent and success page arriving at once: real row lock, one result.
    const outcomes = (await Promise.all([1, 2, 3, 4].map(() => settle(pending.gatewayPaymentId!)))).map(r => r.outcome).sort();
    assert.deepEqual(outcomes, ["already", "already", "already", "paid"]);
    assert.equal((await settle(pending.gatewayPaymentId!)).outcome, "already");

    const [buyer] = await db.select().from(usersTable).where(sql`lower(${usersTable.email}) = ${buyerEmail.toLowerCase()}`);
    assert.equal(buyer.passwordHash, "fixture-hash(secret1)");
    assert.deepEqual([buyer.role, buyer.credits, buyer.courseTier, buyer.isActive], ["student", 0, "none", true]);
    const [paid] = await db.select().from(purchases).where(eq(purchases.id, pending.id));
    assert.deepEqual([paid.status, paid.userId, paid.accountExisting, paid.buyerPasswordHash], ["paid", buyer.id, false, null]);
    assert.ok(paid.paidAt && paid.emailQueuedAt && paid.emailNotificationId);

    // Exactly one mail, queued not sent, in Chinese, escaped, linking to the member area.
    const queued = await db.select().from(emails).where(eq(emails.eventKey, `digital-purchase:${paid.id}`));
    assert.equal(queued.length, 1);
    assert.equal(queued[0].id, paid.emailNotificationId);
    assert.deepEqual([queued[0].status, queued[0].kind, queued[0].recipient], ["pending", "digital_product", buyerEmail]);
    assert.equal(notificationDeliveryEnabled(), false, "Development must not automatically email anyone");
    const payload = readNotificationPayload(queued[0].payloadEncrypted);
    assert.equal(payload.subject, "中文信 整合測試商品");
    assert.ok(payload.html.includes(`${BASE}/student-portal/my-downloads`) && payload.html.includes(paid.orderNo));
    assert.equal(payload.html.includes("<b>"), false);
    assert.equal(payload.html.includes("Hello"), false);

    // Still no course-side rows, and the buyer is not a course student.
    assert.deepEqual(await courseSideCounts(), before);
    assert.equal(await isPaidMember(buyer.id), false, "buying a digital product does not make someone a course student");

    // 3b. The sale is in the shared ledger exactly once (four concurrent settlements above),
    // as its own finance project, and brought none of the course side effects with it.
    const buyerLedger = await db.select().from(ledger).where(eq(ledger.userId, buyer.id));
    assert.equal(buyerLedger.length, 1);
    const [line] = buyerLedger;
    assert.deepEqual(
      [line.status, line.amount, line.currency, line.planCode, line.paymentGateway, line.paymentChannel, line.gatewayTradeNo, line.invoiceRequired, line.tier],
      ["completed", 2900, "usd", "digital-products", "airwallex", "airwallex", pending.gatewayPaymentId, false, null]);
    assert.ok(line.productName.includes("整合測試商品") && line.productName.includes(paid.orderNo));
    assert.deepEqual([line.stripeCheckoutSessionId, line.airwallexPaymentIntentId, line.ecpayInvoiceNo], [null, null, null]);
    const { planToProject, projects } = await buildPlanToProjectMap();
    assert.equal(resolveProject(line.planCode, planToProject, line.productName), "digital-products");
    assert.ok(projects.some(p => p.code === "digital-products" && p.label.includes("數位商品")));
    const { sales } = await loadFinanceSales();
    assert.equal(sales.filter(sale => sale.financeId === `purchase-${line.id}`).length, 1, "the finance reports read it once");
    assert.equal((await db.select().from(ordersTable).where(eq(ordersTable.userId, buyer.id))).length, 0);
    assert.equal((await db.select().from(creditTransactionsTable).where(eq(creditTransactionsTable.userId, buyer.id))).length, 0, "no bonus credits");
    assert.equal((await db.select().from(invoicesTable).where(eq(invoicesTable.purchaseId, line.id))).length, 0, "no invoice was issued");
    assert.deepEqual([buyer.referredBy, buyer.credits, buyer.courseTier], [null, 0, "none"]);
    assert.equal((await db.select().from(emails).where(eq(emails.userId, buyer.id))).length, 1, "the purchase mail is the only notification");

    // Digital products are not invoiced: the issuing function refuses the sale. The invoice
    // provider is never contacted: any network call during this check fails the test.
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async () => { throw new Error("The invoice provider must not be called in tests"); }) as typeof fetch;
    try {
      const invoice = await issueEcpayInvoice({ purchaseId: line.id });
      assert.ok(invoice.status === 400 || invoice.status === 503, `refused without calling the provider (got ${invoice.status})`);
      // 503 only when this environment has no ECPay settings at all; otherwise the digital refusal.
      if (invoice.status === 400) assert.equal(invoice.body.message, "海外收款的數位商品寄 HK Invoice，不開台灣發票");
    } finally {
      globalThis.fetch = realFetch;
    }
    assert.equal((await db.select().from(ledger).where(eq(ledger.id, line.id)))[0].ecpayInvoiceNo, null);

    // 4. Existing member (address typed in another case, English edition): bound, password kept.
    const [member] = await db.insert(usersTable).values({
      name: "舊會員", email: memberEmail, passwordHash: "original-hash", role: "student", isActive: true,
    }).returning();
    // This one pays by Stripe.
    const memberStart = await startDigitalCheckout(deps, { slug, lang: "en", name: "Member", email: memberEmail.toUpperCase(), password: "another-password", gateway: "stripe" });
    assert.equal(memberStart.ok, true);
    const [memberPending] = await db.select().from(purchases).where(and(eq(purchases.productId, productId), eq(purchases.lang, "en")));
    assert.equal(memberPending.buyerPasswordHash, null);
    assert.equal(memberPending.gateway, "stripe");
    intents.get(memberPending.gatewayPaymentId!)!.status = "SUCCEEDED";
    assert.equal((await settle(memberPending.gatewayPaymentId!, "airwallex")).outcome, "unknown", "a Stripe order is not settled by an Airwallex callback");
    assert.equal((await settle(memberPending.gatewayPaymentId!, "stripe")).outcome, "paid");
    assert.equal((await settle(memberPending.gatewayPaymentId!, "stripe")).outcome, "already");
    const memberLedger = await db.select().from(ledger).where(eq(ledger.userId, member.id));
    assert.equal(memberLedger.length, 1);
    assert.deepEqual([memberLedger[0].paymentGateway, memberLedger[0].channelFeeRate, memberLedger[0].planCode, memberLedger[0].status], ["stripe", "6%", "digital-products", "completed"]);
    assert.equal(await isPaidMember(member.id), false);
    const [memberAfter] = await db.select().from(usersTable).where(eq(usersTable.id, member.id));
    assert.equal(memberAfter.passwordHash, "original-hash");
    const [memberPaid] = await db.select().from(purchases).where(eq(purchases.id, memberPending.id));
    assert.deepEqual([memberPaid.userId, memberPaid.accountExisting], [member.id, true]);
    const [memberMail] = await db.select().from(emails).where(eq(emails.eventKey, `digital-purchase:${memberPaid.id}`));
    assert.equal(readNotificationPayload(memberMail.payloadEncrypted).subject, "English Integration Fixture");
    assert.equal((await db.select().from(usersTable).where(sql`lower(${usersTable.email}) = ${memberEmail.toLowerCase()}`)).length, 1);

    // 5. Already owned: refused at checkout; the database itself refuses a second paid row.
    const again = await startDigitalCheckout(deps, { slug, lang: "zh", name: "買家", email: buyerEmail.toLowerCase(), password: "secret1" });
    assert.deepEqual([again.ok, !again.ok && again.code], [false, "ALREADY_OWNED"]);
    await assert.rejects(db.insert(purchases).values({
      orderNo: `DGP-${crypto.randomBytes(12).toString("hex").toUpperCase()}`, userId: buyer.id, productId, lang: "zh",
      productName: "x", priceUsdCents: 2900, gateway: "airwallex", status: "paid", buyerName: "x", buyerEmail,
    }));

    // 6. Downloads: own language only; others, the other language and strangers are refused.
    const allow = async (userId: number | undefined, fileId: number) => {
      const decision = await authorizeDigitalDownload(digitalStore, { userId, fileId });
      return decision.ok ? 200 : decision.status;
    };
    assert.equal(await allow(buyer.id, zhFile.id), 200);
    assert.equal(await allow(undefined, zhFile.id), 401);
    assert.equal(await allow(member.id, zhFile.id), 403, "member bought English, not Chinese");
    assert.equal(await allow(buyer.id, enFile.id), 403, "buyer bought Chinese, not English");
    assert.equal(await allow(member.id, enFile.id), 200);
    assert.equal(await allow(buyer.id, 2_000_000_000), 403);
    const mine = await listMyDownloads(buyer.id);
    assert.equal(mine.length, 1);
    assert.deepEqual(mine[0].files.map(f => f.id), [zhFile.id]);
    assert.equal(await countMyDownloads(buyer.id), 1);
    await digitalStore.logDownload({ userId: buyer.id, purchaseId: paid.id, fileId: zhFile.id, fileName: "zh.pdf", ipAddress: "127.0.0.1" });
    assert.equal((await db.select().from(downloadLogs).where(eq(downloadLogs.userId, buyer.id))).length, 1);

    // 7. Admin list counts paid sales; marking a refund ends the download right.
    const listed = (await adminListProducts()).find(p => p.id === productId)!;
    assert.deepEqual([listed.soldCount, listed.fileCounts.zh, listed.fileCounts.en], [2, 1, 1]);
    // No referrer was involved in this sale, so the refund has no commission to cancel.
    assert.deepEqual(await adminMarkRefunded(paid.id), {
      refunded: true, orderNo: paid.orderNo,
      commission: { cancelledCount: 0, cancelledAmount: 0, confirmedCount: 0, confirmedAmount: 0, confirmedIds: [] },
    });
    assert.deepEqual(await adminMarkRefunded(paid.id), { refunded: false });
    // The refund flips that order's ledger line and nobody else's.
    assert.equal((await db.select().from(ledger).where(eq(ledger.id, line.id)))[0].status, "refunded");
    assert.equal((await db.select().from(ledger).where(eq(ledger.userId, member.id)))[0].status, "completed");
    assert.equal(await allow(buyer.id, zhFile.id), 403);
    assert.equal(await countMyDownloads(buyer.id), 0);
    assert.deepEqual(await courseSideCounts(), before);

    // 8. Referral commission: booked with the payment, once, in New Taiwan dollars at the fixed rate.
    const commissionsOf = (purchaseId: number) => db.select().from(commissions)
      .where(and(eq(commissions.orderType, "digital_product"), eq(commissions.orderId, purchaseId)));
    const userByEmail = async (email: string) =>
      (await db.select().from(usersTable).where(sql`lower(${usersTable.email}) = ${email.toLowerCase()}`))[0];
    const openOrder = async (input: { email: string; referralCode?: string; gateway?: string; attribution?: Record<string, string> }) => {
      const result = await startDigitalCheckout(deps, { slug, lang: "zh", name: "朋友", password: "secret1", ...input });
      assert.equal(result.ok, true, JSON.stringify(result));
      const [row] = await db.select().from(purchases).where(eq(purchases.orderNo, result.ok ? result.orderNo : ""));
      intents.get(row.gatewayPaymentId!)!.status = "SUCCEEDED";
      return row;
    };
    // The two sales above had no referrer: nothing was booked for them.
    assert.equal((await commissionsOf(paid.id)).length, 0);
    assert.equal((await commissionsOf(memberPaid.id)).length, 0);

    const [referrer] = await db.insert(usersTable).values({
      name: "推薦人", email: referrerEmail, passwordHash: "original-hash", role: "student", isActive: true, referralCode: referrerCode,
    }).returning();
    const referrerBefore = { credits: referrer.credits, balance: referrer.referralBalance ?? 0 };

    // 8a. A new buyer with the friend's code (typed in lower case). The payment is reported six
    // times at once, twice through the wrong gateway: real row lock, exactly one commission.
    const friendOrder = await openOrder({ email: friendEmail, referralCode: referrerCode.toLowerCase(), attribution: { utm_source: "it" } });
    assert.deepEqual(JSON.parse(friendOrder.attribution!), { utm_source: "it", referral_code: referrerCode });
    assert.equal((await commissionsOf(friendOrder.id)).length, 0, "nothing before the payment is recorded");
    const reported = await Promise.all([
      settle(friendOrder.gatewayPaymentId!), settle(friendOrder.gatewayPaymentId!, "stripe"), settle(friendOrder.gatewayPaymentId!),
      settle(friendOrder.gatewayPaymentId!), settle(friendOrder.gatewayPaymentId!, "stripe"), settle(friendOrder.gatewayPaymentId!),
    ]);
    assert.deepEqual(reported.map(r => r.outcome).sort(), ["already", "already", "already", "paid", "unknown", "unknown"]);
    assert.equal((await settle(friendOrder.gatewayPaymentId!)).outcome, "already");
    const friend = await userByEmail(friendEmail);
    const friendLines = await commissionsOf(friendOrder.id);
    assert.equal(friendLines.length, 1, "one commission however often the payment is reported");
    assert.deepEqual(
      [friendLines[0].referrerId, friendLines[0].refereeId, friendLines[0].orderAmount, friendLines[0].commissionAmount, friendLines[0].status, friendLines[0].confirmedAt],
      [referrer.id, friend.id, 928, 92, "pending", null]);
    assert.ok(friendLines[0].description!.includes("US$29 (~NT$928)") && friendLines[0].description!.includes(friendOrder.orderNo));
    assert.equal(friend.referredBy, referrer.id, "the buyer is bound to the referrer");
    // Only the commission line: no sign-up reward points, no balance yet (that comes after 7 days).
    assert.equal(friend.credits, 0);
    assert.equal((await db.select().from(referralRewardsTable).where(eq(referralRewardsTable.refereeId, friend.id))).length, 0);
    const referrerAfterSale = await userByEmail(referrerEmail);
    assert.deepEqual([referrerAfterSale.credits, referrerAfterSale.referralBalance ?? 0], [referrerBefore.credits, referrerBefore.balance]);

    // 8b. No code from the page: the one remembered for this email is used. Paid by Stripe.
    await db.insert(tracking).values({ email: trackedEmail.toLowerCase(), referralCode: referrerCode, source: "integration-test" });
    const trackedOrder = await openOrder({ email: trackedEmail, gateway: "stripe" });
    const trackedReported = await Promise.all([settle(trackedOrder.gatewayPaymentId!, "stripe"), settle(trackedOrder.gatewayPaymentId!, "stripe"), settle(trackedOrder.gatewayPaymentId!, "airwallex")]);
    assert.deepEqual(trackedReported.map(r => r.outcome).sort(), ["already", "paid", "unknown"]);
    const trackedLines = await commissionsOf(trackedOrder.id);
    assert.deepEqual(trackedLines.map(l => [l.referrerId, l.orderAmount, l.commissionAmount, l.status]), [[referrer.id, 928, 92, "pending"]]);

    // 8c. A member using their own code: not bound to themselves, no commission.
    const [selfUser] = await db.insert(usersTable).values({
      name: "自己", email: selfEmail, passwordHash: "original-hash", role: "student", isActive: true, referralCode: selfCode,
    }).returning();
    const selfOrder = await openOrder({ email: selfEmail, referralCode: selfCode });
    assert.deepEqual((await settle(selfOrder.gatewayPaymentId!)).referral, { booked: false, reason: "self_referral" });
    assert.equal((await commissionsOf(selfOrder.id)).length, 0);
    assert.equal((await userByEmail(selfEmail)).referredBy, null);

    // 8d. A code nobody owns: the sale goes through, nobody is bound, nothing is booked.
    const strangerOrder = await openOrder({ email: strangerEmail, referralCode: `NO${token.toUpperCase()}X` });
    assert.deepEqual((await settle(strangerOrder.gatewayPaymentId!)).referral, { booked: false, reason: "no_referrer" });
    assert.equal((await commissionsOf(strangerOrder.id)).length, 0);
    assert.equal((await userByEmail(strangerEmail)).referredBy, null);
    assert.equal((await db.select().from(commissions).where(eq(commissions.referrerId, referrer.id))).length, 2, "the referrer has exactly the two lines above");

    // 8e. Refund while the commission is still pending: it is cancelled, in the same step.
    assert.deepEqual(await adminMarkRefunded(friendOrder.id), {
      refunded: true, orderNo: friendOrder.orderNo,
      commission: { cancelledCount: 1, cancelledAmount: 92, confirmedCount: 0, confirmedAmount: 0, confirmedIds: [] },
    });
    assert.deepEqual((await commissionsOf(friendOrder.id)).map(l => l.status), ["cancelled"]);
    assert.deepEqual(await adminMarkRefunded(friendOrder.id), { refunded: false });
    assert.deepEqual((await commissionsOf(trackedOrder.id)).map(l => l.status), ["pending"], "another order's commission is untouched");

    // 8f. Refund after the commission was confirmed (what the hourly job does after 7 days):
    // reported back, not reversed, and the referrer's balance is left as it is.
    await db.update(commissions).set({ status: "confirmed", confirmedAt: new Date() }).where(eq(commissions.id, trackedLines[0].id));
    await db.update(usersTable).set({ referralBalance: referrerBefore.balance + 92 }).where(eq(usersTable.id, referrer.id));
    assert.deepEqual(await adminMarkRefunded(trackedOrder.id), {
      refunded: true, orderNo: trackedOrder.orderNo,
      commission: { cancelledCount: 0, cancelledAmount: 0, confirmedCount: 1, confirmedAmount: 92, confirmedIds: [trackedLines[0].id] },
    });
    assert.deepEqual((await commissionsOf(trackedOrder.id)).map(l => l.status), ["confirmed"]);
    assert.equal((await userByEmail(referrerEmail)).referralBalance, referrerBefore.balance + 92, "a confirmed commission is not taken back automatically");

    // 9. An admin binds a referrer by hand (POST /admin/users/:id/bind-referral) to a member who
    // bought while they had none. Same statements as that route, on the real database.
    const { bookDigitalReferralsOnManualBind } = await import("./digitalProductCore");
    const { digitalManualBindLedger } = await import("./digitalProductReferral");
    const { DIGITAL_FINANCE_PLAN_CODE } = await import("./digitalProductPolicy");
    const manualBind = (userId: number) => db.transaction(async tx =>
      bookDigitalReferralsOnManualBind(digitalManualBindLedger(tx), { userId, referrerId: referrer.id }));
    const completedSum = async (userId: number, withoutDigital: boolean) => Number((await db
      .select({ total: sql<number>`COALESCE(SUM(${ledger.amount}), 0)` }).from(ledger)
      .where(and(eq(ledger.userId, userId), eq(ledger.status, "completed"),
        withoutDigital ? sql`${ledger.planCode} IS DISTINCT FROM ${DIGITAL_FINANCE_PLAN_CODE}` : undefined)))[0].total);
    // 9a. The course total of the route no longer contains the US-cent line of the digital sale.
    assert.equal(await completedSum(selfUser.id, false), 2900);
    assert.equal(await completedSum(selfUser.id, true), 0);
    // 9b. The paid order gets its own line, in New Taiwan dollars; a second run adds nothing.
    await db.update(usersTable).set({ referredBy: referrer.id }).where(and(eq(usersTable.id, selfUser.id), sql`${usersTable.referredBy} IS NULL`));
    assert.deepEqual(await manualBind(selfUser.id), { bookedCount: 1, commissionTwd: 92, skippedCount: 0 });
    assert.deepEqual(await manualBind(selfUser.id), { bookedCount: 0, commissionTwd: 0, skippedCount: 1 });
    const boundLines = await commissionsOf(selfOrder.id);
    assert.deepEqual(boundLines.map(l => [l.referrerId, l.refereeId, l.orderAmount, l.commissionAmount, l.status]), [[referrer.id, selfUser.id, 928, 92, "pending"]]);
    assert.ok(boundLines[0].description!.includes("US$29 (~NT$928)") && boundLines[0].description!.includes(selfOrder.orderNo));
    // 9c. Refunded orders are not paid for; an order that already has a line (cancelled or
    // confirmed) is not given another.
    assert.deepEqual(await manualBind(friend.id), { bookedCount: 0, commissionTwd: 0, skippedCount: 0 });
    assert.deepEqual((await commissionsOf(friendOrder.id)).map(l => l.status), ["cancelled"]);
    assert.deepEqual((await commissionsOf(trackedOrder.id)).map(l => l.status), ["confirmed"]);
    // 9d. Because the line carries the order id, a later refund finds and cancels it.
    assert.deepEqual((await adminMarkRefunded(selfOrder.id) as { commission?: unknown }).commission,
      { cancelledCount: 1, cancelledAmount: 92, confirmedCount: 0, confirmedAmount: 0, confirmedIds: [] });
    assert.deepEqual((await commissionsOf(selfOrder.id)).map(l => l.status), ["cancelled"]);
    assert.deepEqual(await courseSideCounts(), before);
    // 10. TWD local payments: actual DB persistence, unique fulfillment and download
    // rights; all provider responses are synthetic and no mail worker is running.
    const { digitalLocalReference, localGatewayPayment } = await import("./digitalProductLocalPayments");
    for (const gateway of ["ecpay", "newebpay"] as const) {
      const priceTwd = gateway === "ecpay" ? 890 : 1980;
      await db.update(products).set({ priceTwd }).where(eq(products.id, productId));
      const email = `local.${gateway}.${token}@example.invalid`;
      fixtureEmails.push(email);
      const localGateways = {
        ...gateways,
        [gateway]: {
          isConfigured: () => true,
          createPayment: async (input: { orderNo: string; amountTwd?: number }) => {
            assert.equal(input.amountTwd, priceTwd);
            return { id: digitalLocalReference(input.orderNo), url: "https://pay.example.invalid/", fields: { fixture: "only" } };
          },
          retrievePayment: async () => { throw new Error("Local gateway must never be polled"); },
        },
      };
      const checkout = await startDigitalCheckout({ ...deps, gateways: localGateways }, {
        slug, lang: "zh", gateway, name: "Local payment fixture", email, password: "fixture-password", referralCode: referrerCode,
      });
      assert.ok(checkout.ok, JSON.stringify(checkout));
      const pending = await digitalStore.findPurchaseByOrderNo(checkout.orderNo);
      assert.ok(pending);
      assert.equal(pending.priceTwd, priceTwd); assert.equal(pending.currency, "TWD");
      const notify = () => settleDigitalPayment({
        store: digitalStore, gateways: localGateways, baseUrl: BASE,
        verifiedLocalPayment: localGatewayPayment({ reference: pending.gatewayPaymentId!, paid: true, amountTwd: priceTwd, tradeNo: `fixture-${gateway}` }, pending.orderNo),
      }, { gateway, gatewayPaymentId: pending.gatewayPaymentId! });
      assert.equal((await notify()).outcome, "paid"); assert.equal((await notify()).outcome, "already");
      const paid = await digitalStore.findPurchaseByOrderNo(pending.orderNo);
      assert.ok(paid?.userId);
      const lines = await db.select().from(ledger).where(and(eq(ledger.userId, paid.userId), eq(ledger.planCode, "digital-products")));
      assert.equal(lines.length, 1); assert.equal(lines[0].amount, priceTwd * 100); assert.equal(lines[0].currency, "twd");
      assert.equal(lines[0].gatewayTradeNo, `fixture-${gateway}`); assert.equal(lines[0].invoiceRequired, false);
      const referrals = await db.select().from(commissions).where(and(eq(commissions.orderType, "digital_product"), eq(commissions.orderId, pending.id)));
      assert.equal(referrals.length, 1); assert.equal(referrals[0].orderAmount, priceTwd);
      assert.equal(referrals[0].commissionAmount, Math.floor(priceTwd / 10));
      assert.equal((await listMyDownloads(paid.userId)).filter(row => row.orderNo === paid.orderNo).length, 1);
    }
  } finally {
    // Remove every fixture row, children first.
    const testUsers = await db.select({ id: usersTable.id }).from(usersTable)
      .where(inArray(sql`lower(${usersTable.email})`, fixtureEmails));
    const userIds = testUsers.map(u => u.id);
    await db.delete(tracking).where(inArray(tracking.email, fixtureEmails));
    if (userIds.length) {
      await db.delete(commissions).where(sql`${inArray(commissions.referrerId, userIds)} or ${inArray(commissions.refereeId, userIds)}`);
      await db.update(usersTable).set({ referredBy: null }).where(inArray(usersTable.id, userIds));
      await db.delete(downloadLogs).where(inArray(downloadLogs.userId, userIds));
      await db.delete(emails).where(inArray(emails.userId, userIds));
      await db.delete(ledger).where(and(inArray(ledger.userId, userIds), eq(ledger.planCode, "digital-products")));
    }
    if (productId) {
      await db.delete(purchases).where(eq(purchases.productId, productId));
      await db.delete(files).where(eq(files.productId, productId));
      await db.delete(products).where(eq(products.id, productId));
    }
    if (userIds.length) await db.delete(usersTable).where(inArray(usersTable.id, userIds));
    await pool.end();
  }
});
