import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  attachmentDisposition, checkDigitalFile, DEFAULT_DIGITAL_EMAIL, DIGITAL_MAX_FILE_BYTES, DIGITAL_TERMS,
  enabledLangs, formatUsd, gatewayAmountMatches, isDigitalOrderNo, isDigitalStoragePath,
  isIssuedDigitalStoragePath, isValidSlug, newDigitalOrderNo, newDigitalStoragePath, parseAttribution,
  parsePriceUsdToCents, productNameFor, renderDigitalEmail,
} from "./digitalProductPolicy";

const vars = { name: "王小明", productName: "員工包", downloadUrl: "https://example.invalid/student-portal/my-downloads", orderId: "DGP-TEST" };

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
      assert.ok(mail.subject.includes("員工包"));
      assert.ok(mail.html.includes("DGP-TEST") && mail.html.includes(vars.downloadUrl));
      assert.equal(/\{\{\s*(name|product_name|download_url|order_id)\s*\}\}/.test(mail.subject + mail.html), false);
    }
  }
  assert.ok(DEFAULT_DIGITAL_EMAIL.zh.body.includes("【待老闆確認】"));
  assert.ok(DEFAULT_DIGITAL_EMAIL.en.body.includes("[Pending owner approval]"));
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
    "digitalProductStorage.ts", "digitalProductPublicRoutes.ts", "../routes/digital-products.ts", "../seed-digital-products.ts",
  ];
  const forbidden = /coursesTable|productsTable|productPlansTable|courseAccessLevels|courseEnrollments|enrollmentsTable|grantCourse|courseTier|purchasesTable|ordersTable|creditTransactionsTable/;
  for (const file of sources) {
    const text = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    assert.equal(forbidden.test(text), false, `${file} must not touch course, plan, order or credit tables`);
  }
});
