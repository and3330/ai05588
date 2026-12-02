import test from "node:test";
import assert from "node:assert/strict";
import { PgDialect } from "drizzle-orm/pg-core";
import {
  isStaffBonusProduct, readStaffBonusGrant, STAFF_BONUS_COURSE, withStaffBonusDownloads,
  type DownloadOwnership,
} from "./digitalProductCourseBonus";
import type { CoreProduct } from "./digitalProductCore";

const grantedAt = new Date("2026-11-01T00:00:00Z");
const grant = { courseSlug: STAFF_BONUS_COURSE, grantedAt };
const products: CoreProduct[] = [
  { id: 1, slug: "ai-employee-pack-basic", name: "初階版", nameEn: "Basic", priceUsdCents: 2900, status: "draft", langZhEnabled: false, langEnEnabled: false },
  { id: 2, slug: "ai-employee-pack-advanced", name: "進階版", nameEn: "Advanced", priceUsdCents: 6900, status: "draft", langZhEnabled: true, langEnEnabled: true },
  { id: 3, slug: "other-ebook", name: "其他電子書", nameEn: null, priceUsdCents: 100, status: "active", langZhEnabled: true, langEnEnabled: true },
];

test("staff bonus lists both packs in both languages, even when not publicly on sale", () => {
  const rows = withStaffBonusDownloads([], products, grant);
  assert.equal(rows.length, 4);
  assert.deepEqual(rows.map(r => [r.productId, r.lang]), [[1, "zh"], [1, "en"], [2, "zh"], [2, "en"]]);
  assert.deepEqual(rows.map(r => r.productName), ["初階版", "Basic", "進階版", "Advanced"]);
  assert.ok(rows.every(r => r.source === "course_bonus" && r.paidAt === null && r.grantedAt === grantedAt));
  assert.equal(new Set(rows.map(r => r.orderNo)).size, 4);
});

test("no course entitlement means no bonus; purchases remain unchanged", () => {
  const owned: DownloadOwnership[] = [{ orderNo: "REAL-ORDER", productId: 1, lang: "zh", productName: "初階版", paidAt: grantedAt }];
  assert.deepEqual(withStaffBonusDownloads(owned, products, null), owned);
  assert.deepEqual(withStaffBonusDownloads([], products, null), []);
});

test("already purchased editions are not duplicated or relabeled as gifts", () => {
  const owned: DownloadOwnership[] = [{ orderNo: "REAL-ORDER", productId: 1, lang: "zh", productName: "Purchased snapshot", paidAt: grantedAt }];
  const rows = withStaffBonusDownloads(owned, products, grant);
  assert.equal(rows.length, 4);
  assert.equal(rows[0], owned[0]);
  assert.equal(rows.filter(r => r.productId === 1 && r.lang === "zh").length, 1);
  assert.equal(rows.filter(r => r.source === "course_bonus").length, 3);
  assert.equal(withStaffBonusDownloads(rows, products, grant).length, 4);
});

test("exact allowlist excludes other ebooks, look-alike slugs and future products", () => {
  for (const slug of ["other-ebook", "ai-employee-pack-basic-copy", "ai-employee-pack-pro", "AI-EMPLOYEE-PACK-BASIC"]) {
    assert.equal(isStaffBonusProduct(slug), false);
  }
  assert.equal(withStaffBonusDownloads([], [products[2]], grant).length, 0);
});

test("course grant query scopes both branches to user/course, with timed recording boundaries and no admin shortcut", async () => {
  const row = await readStaffBonusGrant({ execute: async query => {
    const rendered = new PgDialect().sqlToQuery(query);
    assert.deepEqual(rendered.params, [17, STAFF_BONUS_COURSE, 17, STAFF_BONUS_COURSE]);
    assert.match(rendered.sql, /"course_enrollments"/);
    assert.match(rendered.sql, /"kind" = 'recordings'/);
    assert.match(rendered.sql, /"starts_at" <= clock_timestamp\(\)/);
    assert.match(rendered.sql, /"expires_at" > clock_timestamp\(\)/);
    assert.doesNotMatch(rendered.sql, /admin|role|INSERT|UPDATE|DELETE/i);
    return { rows: [{ grantedAt: grantedAt.toISOString() }] };
  } }, 17);
  assert.deepEqual(row, grant);
});

test("missing, revoked, expired or invalid course grant rows fail closed", async () => {
  assert.equal(await readStaffBonusGrant({ execute: async () => ({ rows: [] }) }, 17), null);
  assert.equal(await readStaffBonusGrant({ execute: async () => ({ rows: [{ grantedAt: "invalid" }] }) }, 17), null);
});
