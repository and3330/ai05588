import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  attributionWithReferral, DIGITAL_REFERRAL_ORDER_TYPE, DIGITAL_REFERRAL_PERCENT, DIGITAL_REFERRAL_USD_TWD_RATE, digitalReferralAmounts,
  digitalReferralDescription, normalizeReferralCode, referralCodeFromAttribution,
} from "./digitalProductPolicy";
import {
  airwallexMode, attachmentDisposition, checkDigitalFile, checkDigitalImportUrl, DEFAULT_DIGITAL_EMAIL, DIGITAL_EMAIL_VARIABLES,
  DIGITAL_FINANCE_PLAN_CODE, DIGITAL_MAX_FILE_BYTES, DIGITAL_NO_INVOICE_MESSAGE, DIGITAL_SEED_PRODUCTS, DIGITAL_TERMS, digitalGatewayModes, digitalSaleInvoiceBlock,
  editionFor, enabledLangs, financeSaleRow, formatUsd, gatewayAmountMatches, importFileName, isDevelopmentWorkspace, isDigitalFinanceSale,
  isDigitalOrderNo, isDigitalStoragePath, isIssuedDigitalStoragePath, isValidSlug, LEGACY_DIGITAL_EMAIL, LEGACY_SEED_PRODUCTS,
  liveGatewayBlockedInDev, matchesFileSignature, newDigitalOrderNo, newDigitalStoragePath, parseAttribution, parsePriceUsdToCents,
  productNameFor, renderDigitalEmail, seedProductUpdates, seedTemplateUpdates, stripeKeyMode,
} from "./digitalProductPolicy";

const vars = { name: "王小明", productName: "員工包", downloadUrl: "https://example.invalid/student-portal/my-downloads", orderId: "DGP-TEST", edition: "初階版" };

test("price input becomes integer cents; anything odd is refused", () => {
  assert.equal(parsePriceUsdToCents("29"), 2900);
  assert.equal(parsePriceUsdToCents(69), 6900);
  assert.equal(parsePriceUsdToCents("29.5"), 2950);
  assert.equal(parsePriceUsdToCents("19.99"), 1999);
  for (const bad of ["", "abc", "-5", "0", "0.5", "29.999", "1e3", "999999", null, undefined, {}]) {
    assert.equal(parsePriceUsdToCents(bad), null, `should refuse ${String(bad)}`);
  }
  assert.equal(formatUsd(2900), "US$29");
  assert.equal(formatUsd(2950), "US$29.50");
});

test("gateway amount must be the same USD amount to the cent", () => {
  assert.equal(gatewayAmountMatches(29, "USD", 2900), true);
  assert.equal(gatewayAmountMatches(29.5, "usd", 2950), true);
  assert.equal(gatewayAmountMatches(19.99, "USD", 1999), true);
  assert.equal(gatewayAmountMatches(28.99, "USD", 2900), false);
  assert.equal(gatewayAmountMatches(29, "TWD", 2900), false);
  assert.equal(gatewayAmountMatches("not a number", "USD", 2900), false);
  assert.equal(gatewayAmountMatches(undefined, "USD", 2900), false);
});

test("slugs, order numbers and language switches", () => {
  assert.equal(isValidSlug("ai-employee-pack-basic"), true);
  for (const bad of ["", "A", "has space", "-lead", "trail-", "../x", "a/b", 5]) assert.equal(isValidSlug(bad), false);
  const orderNo = newDigitalOrderNo();
  assert.equal(isDigitalOrderNo(orderNo), true);
  assert.notEqual(orderNo, newDigitalOrderNo());
  assert.equal(isDigitalOrderNo("DGP-123"), false);
  assert.deepEqual(enabledLangs({ langZhEnabled: true, langEnEnabled: false }), ["zh"]);
  assert.deepEqual(enabledLangs({ langZhEnabled: true, langEnEnabled: true }), ["zh", "en"]);
  assert.equal(productNameFor({ name: "中文名", nameEn: "English" }, "en"), "English");
  assert.equal(productNameFor({ name: "中文名", nameEn: " " }, "en"), "中文名");
  assert.equal(productNameFor({ name: "中文名", nameEn: "English" }, "zh"), "中文名");
});

test("storage paths: only issued paths are accepted and the shared file route can recognise the folder", () => {
  const issued = newDigitalStoragePath();
  assert.equal(isIssuedDigitalStoragePath(issued), true);
  assert.equal(isDigitalStoragePath(issued), true);
  assert.equal(isDigitalStoragePath(`/${issued}`), true);
  assert.equal(isDigitalStoragePath("Digital-Products/x"), true);
  assert.equal(isDigitalStoragePath("uploads/abc"), false);
  for (const bad of ["uploads/abc", "digital-products/../uploads/x", "digital-products/abc", `${issued}/extra`, `x/${issued}`, 7, null]) {
    assert.equal(isIssuedDigitalStoragePath(bad), false, `should refuse ${String(bad)}`);
  }
});

test("only PDF and ZIP up to 200MB may be uploaded", () => {
  const ok = checkDigitalFile({ fileName: "C:\\books\\員工包.PDF", sizeBytes: 1024 });
  assert.equal(ok.ok, true);
  assert.equal(ok.ok && ok.fileName, "員工包.PDF");
  assert.equal(ok.ok && ok.contentType, "application/pdf");
  assert.equal(checkDigitalFile({ fileName: "pack.zip", sizeBytes: DIGITAL_MAX_FILE_BYTES }).ok, true);
  assert.equal(checkDigitalFile({ fileName: "pack.zip", sizeBytes: DIGITAL_MAX_FILE_BYTES + 1 }).ok, false);
  assert.equal(checkDigitalFile({ fileName: "pack.zip", sizeBytes: 0 }).ok, false);
  for (const name of ["virus.exe", "page.html", "noextension", "", "x.pdf.js"]) {
    assert.equal(checkDigitalFile({ fileName: name, sizeBytes: 10 }).ok, false, name);
  }
});

test("download header keeps non-ASCII names and cannot be broken out of", () => {
  const header = attachmentDisposition('員工包 "v1".pdf');
  assert.match(header, /^attachment; filename="[^"]*"; filename\*=UTF-8''/);
  assert.ok(header.includes(encodeURIComponent("員工包")));
  assert.equal(header.includes("\n"), false);
});

test("mail: variables are replaced, in the bought language, and the link is the member area", () => {
  const zh = renderDigitalEmail({ lang: "zh", vars,
    template: { subject: "{{name}} 的 {{product_name}}", body: "嗨 {{ name }}\n訂單 {{order_id}}\n{{download_url}}" } });
  assert.equal(zh.subject, "王小明 的 員工包");
  assert.equal(zh.usedDefault, false);
  assert.ok(zh.html.includes("嗨 王小明<br>訂單 DGP-TEST<br>"));
  assert.ok(zh.html.includes(`<a href="${vars.downloadUrl}"`));
  assert.ok(zh.html.includes(DIGITAL_TERMS.zh.refund) && zh.html.includes(DIGITAL_TERMS.zh.license));
  assert.ok(zh.html.includes("service@cms-edu.com"));
  assert.ok(zh.html.includes("前往我的下載"));

  const en = renderDigitalEmail({ lang: "en", vars, template: { subject: "Hi {{name}}", body: "Order {{order_id}}" } });
  assert.ok(en.html.includes("Go to My Downloads"));
  assert.ok(en.html.includes("Licensed for the buyer&#39;s personal use"));
  assert.ok(en.html.includes(DIGITAL_TERMS.en.refund));
  assert.equal(en.html.includes(DIGITAL_TERMS.zh.refund), false);
});

test("mail: a buyer's name or an admin's typing can never inject HTML", () => {
  const hostile = { ...vars, name: `<script>alert(1)</script>"><img src=x onerror=1>`, productName: "A & B <b>" };
  const mail = renderDigitalEmail({ lang: "zh", vars: hostile,
    template: { subject: "{{name}}", body: "<h1>{{name}}</h1> {{product_name}} {{unknown}}" } });
  assert.equal(mail.html.includes("<script>"), false);
  assert.equal(mail.html.includes("<img"), false);
  assert.equal(mail.html.includes("<h1>"), false);
  assert.ok(mail.html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(mail.html.includes("A &amp; B &lt;b&gt;"));
  assert.ok(mail.html.includes("{{unknown}}"), "unknown placeholders stay visible as typed");
  const urlAttack = renderDigitalEmail({ lang: "zh", template: { subject: "s", body: "{{download_url}}" },
    vars: { ...vars, downloadUrl: `https://example.invalid/"><script>x</script>` } });
  assert.equal(urlAttack.html.includes("<script>"), false);
});

test("mail: an empty template falls back to the built-in text of that language", () => {
  for (const lang of ["zh", "en"] as const) {
    for (const template of [null, undefined, { subject: "", body: "   " }]) {
      const mail = renderDigitalEmail({ lang, vars, template });
      assert.equal(mail.usedDefault, true);
      assert.ok(mail.subject.includes(lang === "zh" ? "AI Agent 員工包｜初階版" : "AI Agent Employee Pack - 初階版"));
      assert.ok(mail.html.includes("DGP-TEST") && mail.html.includes(vars.downloadUrl));
      assert.equal(/\{\{\s*(name|product_name|edition|download_url|order_id)\s*\}\}/.test(mail.subject + mail.html), false);
      assert.equal(/待老闆確認|Pending owner approval/.test(mail.subject + mail.html), false);
      // The no-refund and licence lines and the support address are still added under the text.
      assert.ok(mail.html.includes("service@cms-edu.com") && mail.html.includes(DIGITAL_TERMS[lang].refund));
    }
  }
  const subjectOnly = renderDigitalEmail({ lang: "zh", vars, template: { subject: "自訂主旨", body: "" } });
  assert.equal(subjectOnly.subject, "自訂主旨");
  assert.equal(subjectOnly.usedDefault, true);
});

test("mail never links straight to a file", () => {
  for (const lang of ["zh", "en"] as const) {
    const mail = renderDigitalEmail({ lang, vars, template: null });
    const links = [...mail.html.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
    assert.ok(links.length > 0);
    for (const link of links) assert.ok(link === vars.downloadUrl || link.startsWith("mailto:"), link);
    assert.equal(/storage|digital-downloads\/files|\.pdf|\.zip/i.test(mail.html), false);
  }
});

test("mail: branded email shell stays localized and escapes order and product metadata", () => {
  for (const lang of ["zh", "en"] as const) {
    const mail = renderDigitalEmail({
      lang,
      vars: { ...vars, productName: 'Pack <img src=x onerror="bad">', orderId: "DGP-<unsafe>" },
      template: { subject: "Receipt", body: "Custom message\nSecond line" },
    });
    assert.match(mail.html, /<!doctype html>/i);
    assert.match(mail.html, /name="viewport"/);
    assert.match(mail.html, /role="presentation"/);
    assert.match(mail.html, /<html lang="(?:zh-Hant|en)"/);
    assert.ok(mail.html.includes("Custom message<br>Second line"));
    assert.ok(mail.html.includes("Pack &lt;img"));
    assert.ok(mail.html.includes("DGP-&lt;unsafe&gt;"));
    assert.equal(/<script|<img|<link|<iframe/i.test(mail.html), false);
    assert.ok(mail.html.includes(lang === "zh" ? "前往我的下載" : "Go to My Downloads"));
    assert.equal(mail.subject, "Receipt");
    assert.equal(mail.usedDefault, false);
  }
});

test("only the four utm values are kept", () => {
  assert.equal(parseAttribution(null), null);
  assert.equal(parseAttribution({ other: "x" }), null);
  assert.deepEqual(JSON.parse(parseAttribution({ utm_source: " fb ", utm_campaign: "x".repeat(500), evil: "1", utm_medium: 5 })!),
    { utm_source: "fb", utm_campaign: "x".repeat(200) });
});

test("digital product code never reaches for course, plan or enrollment tables", () => {
  // Buying or creating a digital product must not open any course. These files are the
  // whole feature on the server; none may mention the course-side tables or grant helpers.
  const sources = [
    "digitalProductPolicy.ts", "digitalProductCore.ts", "digitalProductStore.ts", "digitalProductGateway.ts",
    "digitalProductStorage.ts", "digitalProductPublicRoutes.ts", "digitalProductImport.ts", "../routes/digital-products.ts", "../seed-digital-products.ts",
  ];
  const forbidden = /coursesTable|productsTable|productPlansTable|courseAccessLevels|courseEnrollments|enrollmentsTable|grantCourse|courseTier|purchasesTable|ordersTable|creditTransactionsTable/;
  for (const file of sources) {
    const text = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    assert.equal(forbidden.test(text), false, `${file} must not touch course, plan, order or credit tables`);
  }
});

// ---------- Second round ----------

test("edition: taken from the product code, otherwise from the end of the name", () => {
  const basic = { slug: "ai-employee-pack-basic", name: "任何名稱", nameEn: "Anything" };
  assert.deepEqual([editionFor(basic, "zh"), editionFor(basic, "en")], ["初階版", "Basic"]);
  const advanced = { slug: "ai-employee-pack-advanced", name: "任何名稱", nameEn: null };
  assert.deepEqual([editionFor(advanced, "zh"), editionFor(advanced, "en")], ["進階版", "Advanced"]);
  const other = { slug: "prompt-book", name: "提示詞手冊｜企業版", nameEn: "Prompt Book - Team" };
  assert.deepEqual([editionFor(other, "zh"), editionFor(other, "en")], ["企業版", "Team"]);
  assert.equal(editionFor({ slug: "prompt-book", name: "提示詞手冊", nameEn: null }, "zh"), "");
});

test("mail: {{edition}} is replaced and escaped like every other variable", () => {
  const mail = renderDigitalEmail({ lang: "zh", vars: { ...vars, edition: "<i>進階版</i>" },
    template: { subject: "員工包｜{{edition}}", body: "版本：{{ edition }}" } });
  assert.equal(mail.subject, "員工包｜<i>進階版</i>", "the subject is plain text for the mail provider");
  assert.ok(mail.html.includes("版本：&lt;i&gt;進階版&lt;/i&gt;"));
  assert.ok(DIGITAL_EMAIL_VARIABLES.some(v => v.key === "edition"));
});

test("mail: the built-in text is the wording the owner gave, with no placeholder marks", () => {
  assert.equal(DEFAULT_DIGITAL_EMAIL.zh.subject, "你的 AI Agent 員工包｜{{edition}} 已經準備好了");
  assert.equal(DEFAULT_DIGITAL_EMAIL.en.subject, "Your AI Agent Employee Pack - {{edition}} is ready");
  assert.ok(DEFAULT_DIGITAL_EMAIL.zh.body.startsWith("{{name}} 你好，\n謝謝你購買 AI Agent 員工包｜{{edition}}！你的訂單編號是 {{order_id}}。\n點這裡下載：{{download_url}}"));
  assert.ok(DEFAULT_DIGITAL_EMAIL.zh.body.endsWith("——安廷｜AI 大學創辦人"));
  assert.ok(DEFAULT_DIGITAL_EMAIL.en.body.includes("you'll need a Grok Bot plan"));
  assert.ok(DEFAULT_DIGITAL_EMAIL.en.body.endsWith("— Andy, Founder of AI University"));
  for (const lang of ["zh", "en"] as const) {
    assert.equal(/待老闆確認|Pending owner approval/.test(DEFAULT_DIGITAL_EMAIL[lang].subject + DEFAULT_DIGITAL_EMAIL[lang].body), false);
  }
});

test("seed: names and prices are the confirmed ones", () => {
  assert.deepEqual(DIGITAL_SEED_PRODUCTS.map(p => [p.slug, p.name, p.nameEn, p.priceUsdCents]), [
    ["ai-employee-pack-basic", "AI Agent 員工包｜初階版", "AI Agent Employee Pack - Basic", 2900],
    ["ai-employee-pack-advanced", "AI Agent 員工包｜進階版", "AI Agent Employee Pack - Advanced", 6900],
  ]);
});

test("seed: only values still at the old seeded default are updated; admin edits are kept; a second run does nothing", () => {
  const legacy = LEGACY_SEED_PRODUCTS["ai-employee-pack-basic"];
  const untouched = { slug: "ai-employee-pack-basic", ...legacy };
  assert.deepEqual(seedProductUpdates(untouched), { name: "AI Agent 員工包｜初階版", nameEn: "AI Agent Employee Pack - Basic" });
  // After applying the update there is nothing left to do.
  assert.deepEqual(seedProductUpdates({ ...untouched, ...seedProductUpdates(untouched) }), {});
  // The admin renamed the Chinese name and changed the price: both stay; only the untouched English name moves.
  assert.deepEqual(seedProductUpdates({ ...untouched, name: "老闆改的名字", priceUsdCents: 3900 }), { nameEn: "AI Agent Employee Pack - Basic" });
  assert.deepEqual(seedProductUpdates({ ...untouched, name: "老闆改的名字", nameEn: "Owner's name" }), {});
  assert.deepEqual(seedProductUpdates({ ...untouched, nameEn: null }), { name: "AI Agent 員工包｜初階版" });
  // A product this seed does not own is never changed, whatever it is called.
  assert.deepEqual(seedProductUpdates({ slug: "something-else", ...legacy }), {});

  for (const lang of ["zh", "en"] as const) {
    const old = LEGACY_DIGITAL_EMAIL[lang];
    assert.deepEqual(seedTemplateUpdates(lang, old), DEFAULT_DIGITAL_EMAIL[lang]);
    assert.deepEqual(seedTemplateUpdates(lang, { subject: old.subject, body: old.body.replace(/\n/g, "\r\n") }), DEFAULT_DIGITAL_EMAIL[lang],
      "line endings saved by a browser do not count as an edit");
    assert.deepEqual(seedTemplateUpdates(lang, DEFAULT_DIGITAL_EMAIL[lang]), {}, "already current");
    assert.deepEqual(seedTemplateUpdates(lang, { subject: "老闆寫的主旨", body: old.body }), { body: DEFAULT_DIGITAL_EMAIL[lang].body });
    assert.deepEqual(seedTemplateUpdates(lang, { subject: "老闆寫的主旨", body: "老闆寫的內文" }), {});
    assert.deepEqual(seedTemplateUpdates(lang, { subject: "", body: "" }), {}, "an emptied template is an edit too");
  }
});

test("gateway mode: read from the key prefix and the environment name, never echoing a key", () => {
  assert.equal(stripeKeyMode("sk_test_abc"), "test");
  assert.equal(stripeKeyMode("rk_test_abc"), "test");
  assert.equal(stripeKeyMode("sk_live_abc"), "live");
  assert.equal(stripeKeyMode("rk_live_abc"), "live");
  assert.equal(stripeKeyMode("something-unrecognised"), "live", "anything not clearly a test key is treated as live");
  assert.equal(stripeKeyMode(""), "missing");
  assert.equal(stripeKeyMode(undefined), "missing");
  const ids = { AIRWALLEX_CLIENT_ID: "id", AIRWALLEX_API_KEY: "key" };
  assert.equal(airwallexMode({ ...ids, AIRWALLEX_ENV: "prod" }), "prod");
  assert.equal(airwallexMode({ ...ids, AIRWALLEX_ENV: "demo" }), "demo");
  assert.equal(airwallexMode(ids), "demo", "same default as the Airwallex client");
  assert.equal(airwallexMode({ AIRWALLEX_ENV: "prod" }), "missing");

  const modes = digitalGatewayModes({ NODE_ENV: "development", STRIPE_SECRET_KEY: "sk_live_SECRETVALUE", ...ids, AIRWALLEX_ENV: "prod" });
  assert.deepEqual(modes, { stripe: "live", airwallex: "prod", environment: "development" });
  assert.equal(JSON.stringify(modes).includes("SECRETVALUE"), false);
  assert.equal(digitalGatewayModes({ NODE_ENV: "development", REPLIT_DEPLOYMENT: "1" }).environment, "production");
});

test("development brake: live gateways are blocked only in the development workspace", () => {
  const ids = { AIRWALLEX_CLIENT_ID: "id", AIRWALLEX_API_KEY: "key" };
  const dev = { NODE_ENV: "development" };
  assert.equal(liveGatewayBlockedInDev("stripe", { ...dev, STRIPE_SECRET_KEY: "sk_live_x" }), true);
  assert.equal(liveGatewayBlockedInDev("stripe", { ...dev, STRIPE_SECRET_KEY: "sk_test_x" }), false);
  assert.equal(liveGatewayBlockedInDev("airwallex", { ...dev, ...ids, AIRWALLEX_ENV: "prod" }), true);
  assert.equal(liveGatewayBlockedInDev("airwallex", { ...dev, ...ids, AIRWALLEX_ENV: "demo" }), false);
  assert.equal(liveGatewayBlockedInDev("airwallex", { ...dev, ...ids }), false);
  // One gateway being live does not block the other.
  assert.equal(liveGatewayBlockedInDev("airwallex", { ...dev, ...ids, AIRWALLEX_ENV: "demo", STRIPE_SECRET_KEY: "sk_live_x" }), false);
  // A published deployment is never blocked, with live keys or not.
  for (const env of [{ NODE_ENV: "production" }, { NODE_ENV: "production", REPLIT_DEPLOYMENT: "1" }, { NODE_ENV: "development", REPLIT_DEPLOYMENT: "1" }, {}]) {
    assert.equal(liveGatewayBlockedInDev("stripe", { ...env, STRIPE_SECRET_KEY: "sk_live_x" }), false, JSON.stringify(env));
    assert.equal(liveGatewayBlockedInDev("airwallex", { ...env, ...ids, AIRWALLEX_ENV: "prod" }), false, JSON.stringify(env));
  }
  assert.equal(isDevelopmentWorkspace({ NODE_ENV: "development" }), true);
  assert.equal(isDevelopmentWorkspace({ NODE_ENV: "test" }), false);
});

test("finance line: USD cents, completed, its own plan code, no invoice asked, fee as the course flows estimate it", () => {
  const sale = {
    userId: 7, orderNo: "DGP-AAAAAAAAAAAAAAAAAAAAAAAA", productName: "AI Agent 員工包｜初階版", productSlug: "ai-employee-pack-basic",
    lang: "zh" as const, priceUsdCents: 2900, gateway: "stripe" as const, gatewayPaymentId: "cs_fixture", paidAt: new Date("2026-11-27T08:00:00Z"),
  };
  const row = financeSaleRow(sale);
  assert.deepEqual(row, {
    userId: 7, productName: "數位商品｜AI Agent 員工包｜初階版（中文版）DGP-AAAAAAAAAAAAAAAAAAAAAAAA", amount: 2900, currency: "usd", status: "completed",
    paymentGateway: "stripe", paymentChannel: "stripe", channelFeeRate: "6%", channelFeeAmount: 174, invoiceRequired: false, taxAmount: 0,
    netAmount: 2726, gatewayTradeNo: "cs_fixture", planCode: "digital-products", source: "digital_product:ai-employee-pack-basic",
    createdAt: sale.paidAt, updatedAt: sale.paidAt,
  });
  // Nothing on the line can be read as a course tier, and it carries none of the columns the
  // course success pages look purchases up by (a payment id there would expose the buyer's email).
  for (const key of ["tier", "stripeCheckoutSessionId", "stripePaymentIntentId", "airwallexPaymentIntentId", "ecpayInvoiceNo"]) {
    assert.equal(key in row, false, key);
  }
  const airwallex = financeSaleRow({ ...sale, gateway: "airwallex", lang: "en", priceUsdCents: 6900, productSlug: null });
  assert.deepEqual([airwallex.paymentChannel, airwallex.channelFeeRate, airwallex.channelFeeAmount, airwallex.netAmount, airwallex.source],
    ["airwallex", "3.6%", 248, 6652, "digital_product:unknown"]);
  assert.ok(airwallex.productName.includes("（英文版）"));
  assert.equal(isDigitalFinanceSale(row), true);
  assert.equal(DIGITAL_FINANCE_PLAN_CODE, "digital-products");
});

test("finance classification: the plan code is no course's plan, and no course rule matches the name", () => {
  const reports = fs.readFileSync(new URL("financeReports.ts", import.meta.url), "utf8");
  assert.match(reports, /\{ code: DIGITAL_FINANCE_PLAN_CODE, label: DIGITAL_FINANCE_PROJECT_LABEL \}/, "digital products are their own project in the finance reports");
  // The names the course rules look for (finance reports and the order centre) must not appear in ours.
  const courseWords = ["ai-video", "ai 影音", "商業影片", "影音實戰", "vibecoding", "nocoding", "ai創業家", "ai 創業家", "賺錢系統", "創業套餐",
    "ai-staff", "超級主理人", "ai 主理人", "ai主理人", "ai-starter", "幼幼班"];
  for (const product of DIGITAL_SEED_PRODUCTS) {
    for (const lang of ["zh", "en"] as const) {
      const name = financeSaleRow({
        userId: 1, orderNo: "DGP-AAAAAAAAAAAAAAAAAAAAAAAA", productName: productNameFor(product, lang), productSlug: product.slug, lang,
        priceUsdCents: product.priceUsdCents, gateway: "airwallex", gatewayPaymentId: "int_x", paidAt: new Date(),
      }).productName.toLowerCase();
      for (const word of courseWords) assert.equal(name.includes(word), false, `${name} must not look like ${word}`);
    }
  }
  for (const prefix of ["ai-staff", "ai-video", "ai-starter", "vibecoding", "seminar", "global-", "course-bundle"]) {
    assert.equal(DIGITAL_FINANCE_PLAN_CODE.startsWith(prefix), false, prefix);
  }
});

test("invoices: a digital sale is never invoiced, in any currency; everything else is untouched", () => {
  for (const currency of ["usd", "USD", "twd", "TWD", null, undefined]) {
    assert.equal(digitalSaleInvoiceBlock({ planCode: "digital-products", currency } as { planCode: string }), "數位商品不開發票", String(currency));
  }
  assert.equal(DIGITAL_NO_INVOICE_MESSAGE, "數位商品不開發票");
  for (const planCode of ["seminar", "ai-video-full", "global-full", "course-bundle", "digital-products-x", "DIGITAL-PRODUCTS", null, undefined, ""]) {
    assert.equal(digitalSaleInvoiceBlock({ planCode }), null, String(planCode));
  }
});

test("invoices: the issuing function refuses a digital sale before it claims the order or builds a request", () => {
  const text = fs.readFileSync(new URL("ecpayInvoice.ts", import.meta.url), "utf8");
  const block = text.indexOf("digitalSaleInvoiceBlock(legacyPurchase)");
  assert.ok(block > 0);
  // Every way of issuing (the admin button and the automatic issue after ECPay/NewebPay
  // payments) goes through this one function, and the refusal comes before the claim.
  for (const later of ["const claimToken", "claimOrderInvoice(", "ecpayAesEncrypt(", "fetch("]) {
    const at = text.indexOf(later, text.indexOf("export async function issueEcpayInvoice"));
    assert.ok(at > block, `${later} comes after the digital refusal`);
  }
  assert.match(text.slice(block, block + 300), /status: 400/);
  const auto = fs.readFileSync(new URL("entrepreneurFulfillment.ts", import.meta.url), "utf8");
  assert.match(auto, /await issueEcpayInvoice\(\{ \.\.\.target, carrierType: "1" \}\)/, "automatic issuing still goes through issueEcpayInvoice");
  // Automatic issuing is limited to ECPay/NewebPay payments; digital products are paid by Stripe or Airwallex.
  assert.match(auto, /AUTO_INVOICE_GATEWAYS = new Set\(\["ecpay", "newebpay"\]\)/);
  assert.match(auto, /if \(!AUTO_INVOICE_GATEWAYS\.has\(gateway\)\) return;/);
});

test("the ledger file writes one line and calls nothing that opens a course, invoices, pays commission or notifies", () => {
  const text = fs.readFileSync(new URL("digitalProductFinance.ts", import.meta.url), "utf8");
  const code = text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  assert.ok(code.includes("purchasesTable"));
  assert.equal(/grantCourse|courseAccess|courseEnrollments|courseTier|productPlansTable|ordersTable|creditTransactionsTable|issueEcpayInvoice|ecpay|processReferral|referral|google-sheets|syncToGoogleSheets|sendWelcome|email|slack|lineNotify|manychat|lifecycleStage/i.test(code), false);
  assert.deepEqual([...code.matchAll(/from "([^"]+)"/g)].map(m => m[1]).sort(),
    ["./digitalProductCore", "./digitalProductPolicy", "@workspace/db", "@workspace/db/schema", "drizzle-orm"]);
});

test("import address: only https on the one CDN host, written out in full", () => {
  const ok = checkDigitalImportUrl("https://gork.b-cdn.net/staff/packs/AI%20Agent%20%E5%93%A1%E5%B7%A5%E5%8C%85.pdf?v=2");
  assert.equal(ok.ok, true);
  assert.equal(ok.ok && importFileName(ok.url), "AI Agent 員工包.pdf");
  for (const bad of [
    "http://gork.b-cdn.net/a.pdf",                 // not https
    "https://gork.b-cdn.net.evil.example/a.pdf",   // host only starts the same
    "https://evil.example/gork.b-cdn.net/a.pdf",
    "https://gork.b-cdn.net@evil.example/a.pdf",   // credentials trick
    "https://user:pw@gork.b-cdn.net/a.pdf",
    "https://gork.b-cdn.net:8443/a.pdf",           // another port
    "https://GORK.B-CDN.NET.:443/a.pdf",
    "https://gork.b-cdn.net",                      // no path
    "https:/\\gork.b-cdn.net/a.pdf",
    "https://gork.b-cdn.net\\@evil.example/a.pdf",
    "//gork.b-cdn.net/a.pdf", "ftp://gork.b-cdn.net/a.pdf", "file:///etc/passwd", "javascript:alert(1)",
    "https://127.0.0.1/a.pdf", "https://169.254.169.254/latest/meta-data", "https://[::1]/a.pdf", "https://localhost/a.pdf",
    " https://gork.b-cdn.net/a b.pdf", "", null, undefined, 5, {}, `https://gork.b-cdn.net/${"a".repeat(2100)}.pdf`,
  ]) {
    assert.equal(checkDigitalImportUrl(bad).ok, false, String(bad));
  }
});

test("import content: the first bytes must be a PDF or a ZIP", () => {
  const bytes = (text: string) => new TextEncoder().encode(text);
  assert.equal(matchesFileSignature("pdf", bytes("%PDF-1.7")), true);
  assert.equal(matchesFileSignature("zip", new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14])), true);
  assert.equal(matchesFileSignature("pdf", bytes("<!DOCTYPE html>")), false);
  assert.equal(matchesFileSignature("zip", bytes("%PDF-1.7")), false);
  assert.equal(matchesFileSignature("pdf", bytes("%PD")), false);
  assert.equal(matchesFileSignature("exe", bytes("%PDF-1.7")), false);
});

test("referral amounts: US cents x 32 / 100 rounded down to a dollar, then 10% rounded down, in whole numbers", () => {
  assert.deepEqual([DIGITAL_REFERRAL_USD_TWD_RATE, DIGITAL_REFERRAL_PERCENT, DIGITAL_REFERRAL_ORDER_TYPE], [32, 10, "digital_product"]);
  const cases: Array<[number, number, number]> = [
    [2900, 928, 92],      // US$29, the basic pack
    [6900, 2208, 220],    // US$69, the advanced pack
    [2999, 959, 95],      // US$29.99 -> 959.68 -> 959 -> 95.9 -> 95
    [1999, 639, 63],      // US$19.99 -> 639.68
    [9900, 3168, 316],
    [10000, 3200, 320],
    [100, 32, 3],
    [32, 10, 1],          // the smallest sale that pays anything: 10.24 -> 10 -> 1
    [4997, 1599, 159],    // 1599.04
    [31250, 10000, 1000],
    [99999999, 31999999, 3199999],
  ];
  for (const [cents, orderAmountTwd, commissionTwd] of cases) {
    assert.deepEqual(digitalReferralAmounts(cents), { orderAmountTwd, commissionTwd }, String(cents));
  }
  // Every amount is a whole number and never more than the plain fraction, for every price up to US$1,000.
  for (let cents = 32; cents <= 100_000; cents++) {
    const { orderAmountTwd, commissionTwd } = digitalReferralAmounts(cents)!;
    assert.ok(Number.isInteger(orderAmountTwd) && Number.isInteger(commissionTwd));
    assert.equal(BigInt(orderAmountTwd), (BigInt(cents) * 32n) / 100n);
    assert.equal(BigInt(commissionTwd), BigInt(orderAmountTwd) / 10n);
  }
  // Nothing to pay: too small to reach NT$1 of commission, or not an amount at all.
  for (const cents of [31, 1, 0, -2900, 29.5, 2900.01, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1, "2900" as unknown as number, null as unknown as number]) {
    assert.equal(digitalReferralAmounts(cents), null, String(cents));
  }
});

test("referral wording follows the existing US-dollar format", () => {
  const base = { buyerName: "王小明", productName: "AI Agent 員工包｜初階版（中文版）", orderNo: "DGP-FIXTURE" };
  assert.equal(digitalReferralDescription({ ...base, priceUsdCents: 2900, orderAmountTwd: 928 }),
    "王小明 購買數位商品 AI Agent 員工包｜初階版（中文版） US$29 (~NT$928) 佣金 10% (DGP-FIXTURE)");
  assert.ok(digitalReferralDescription({ ...base, priceUsdCents: 2999, orderAmountTwd: 959 }).includes("US$29.99 (~NT$959)"));
});

test("referral code: upper-cased and trimmed; anything that cannot be a code is dropped; it rides in the order's attribution", () => {
  assert.equal(normalizeReferralCode("  abcd2345 "), "ABCD2345");
  assert.equal(normalizeReferralCode("PARTNER_A-1"), "PARTNER_A-1");
  for (const bad of ["", "   ", "A B", "ABC'; DROP", "<b>", "碼", "A".repeat(41), 123, null, undefined, {}, ["ABCD2345"]]) {
    assert.equal(normalizeReferralCode(bad), null, String(bad));
  }
  assert.equal(attributionWithReferral(null, null), null);
  assert.equal(attributionWithReferral('{"utm_source":"fb"}', null), '{"utm_source":"fb"}');
  assert.deepEqual(JSON.parse(attributionWithReferral('{"utm_source":"fb"}', "ABCD2345")!), { utm_source: "fb", referral_code: "ABCD2345" });
  assert.deepEqual(JSON.parse(attributionWithReferral("not json", "ABCD2345")!), { referral_code: "ABCD2345" });
  assert.equal(referralCodeFromAttribution(attributionWithReferral(parseAttribution({ utm_source: "fb", referral_code: "SNEAKED1" }), "ABCD2345")), "ABCD2345");
  assert.equal(referralCodeFromAttribution(parseAttribution({ utm_source: "fb", referral_code: "SNEAKED1" })), null, "only the checked code is stored, never one hidden in the utm object");
  for (const none of [null, undefined, "", "not json", "null", "[]", '{"referral_code":5}', '{"referral_code":"a b"}']) {
    assert.equal(referralCodeFromAttribution(none), null, String(none));
  }
});
