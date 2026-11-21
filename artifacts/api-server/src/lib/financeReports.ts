// 損益報表的共用計算：後台「按課程損益」「廣告 ROAS」頁與 MCP 財務工具都用這裡，數字一致。
// 從 routes/admin.ts 原樣搬出，邏輯未改。
import { db } from "@workspace/db";
import { usersTable, purchasesTable, expensesTable, incomeRecordsTable, productPlansTable, productsTable } from "@workspace/db/schema";
import { eq, inArray } from "drizzle-orm";
import { detectCountryFromPhone } from "./phone-country";

export const FX_RATES_TO_TWD: Record<string, number> = {
  TWD: 1,
  USD: 32,
  MYR: 7.2,
  SGD: 24,
  HKD: 4.1,
};

export function toTWD(amount: number, currency?: string | null): number {
  const cur = (currency || "TWD").toUpperCase();
  const rate = FX_RATES_TO_TWD[cur] || 1;
  return Math.round(amount * rate);
}

// 以台北時區（Asia/Taipei）回傳 YYYY-MM-DD 日期字串。
// 所有損益相關的「日期分組」一律以此為準，避免每日訂單（原本用 UTC）
// 與廣告 ROAS（用台北時區）出現跨日不一致、導致總數對不起來的問題。
export function toTaipeiDate(d: Date | string): string {
  return new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Taipei" });
}

// 產生 [startStr, endStr] 之間（含端點）的所有 YYYY-MM-DD 字串。
// 以 UTC 字串遞增，僅作為「日期桶」的鍵，與 toTaipeiDate 產生的鍵格式一致。
export function eachDateStr(startStr: string, endStr: string): string[] {
  const out: string[] = [];
  if (!startStr || !endStr || startStr > endStr) return out;
  const cur = new Date(startStr + "T00:00:00Z");
  const end = new Date(endStr + "T00:00:00Z");
  let guard = 0;
  while (cur <= end && guard < 3660) {
    out.push(cur.toISOString().split("T")[0]);
    cur.setUTCDate(cur.getUTCDate() + 1);
    guard++;
  }
  return out;
}

/** 台北時區 YYYY-MM-DD 起訖（皆可省略）。 */
export function financeRange(rawStart?: string | null, rawEnd?: string | null) {
  const s = rawStart?.trim(), e = rawEnd?.trim();
  const startStr = s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
  const endStr = e && /^\d{4}-\d{2}-\d{2}$/.test(e) ? e : null;
  const inRange = (d: Date | string) => {
    const k = toTaipeiDate(d);
    if (startStr && k < startStr) return false;
    if (endStr && k > endStr) return false;
    return true;
  };
  return { startStr, endStr, hasRange: !!(startStr || endStr), inRange };
}

export const UNKNOWN_PROJECT = "unknown";
export const SHARED_PROJECT = "shared";

// 即使 products 沒有 vibecoding 主課的紀錄，也要把它列為一個專案，
// 否則 232 筆「AI 創業家」訂單（plan_code 為空）會全部跑去未分類。
export const BUILTIN_PROJECTS: Array<{ code: string; label: string }> = [
  { code: "vibecoding", label: "AI 創業家｜Vibecoding" },
  { code: "ai-video", label: "AI 影音實戰" },
];

export async function buildPlanToProjectMap(): Promise<{
  planToProject: Map<string, string>;
  projects: Array<{ code: string; label: string }>;
}> {
  const plans = await db
    .select({
      planCode: productPlansTable.code,
      campaignSlug: productsTable.slug,
      campaignTitle: productsTable.title,
    })
    .from(productPlansTable)
    .innerJoin(
      productsTable,
      eq(productPlansTable.productId, productsTable.id),
    );
  const planToProject = new Map<string, string>();
  const projectMap = new Map<string, string>();
  for (const builtin of BUILTIN_PROJECTS) {
    projectMap.set(builtin.code, builtin.label);
    planToProject.set(builtin.code, builtin.code);
  }
  for (const p of plans) {
    planToProject.set(p.planCode, p.campaignSlug);
    if (!projectMap.has(p.campaignSlug)) {
      projectMap.set(p.campaignSlug, p.campaignTitle);
      // 讓 plan_code 直接等於 campaign slug 的訂單（例如跨課程加購記錄）
      // 也能歸到正確專案。
      planToProject.set(p.campaignSlug, p.campaignSlug);
    }
  }
  const projects = Array.from(projectMap.entries()).map(([code, label]) => ({ code, label }));
  projects.push({ code: SHARED_PROJECT, label: "公共 / 未分攤" });
  return { planToProject, projects };
}

// 從商品名稱猜出專案——當 plan_code 為空時的 fallback。
// 涵蓋目前所有歷史訂單的命名規則：
//   - "AI 影音實戰..." / "ai-video" / "商業影片" → ai-video
//   - "AI創業家" / "AI大學|AI University" / "賺錢系統" → vibecoding
export function inferProjectFromName(productName: string | null | undefined): string | null {
  if (!productName) return null;
  const n = productName.toLowerCase();
  if (
    n.includes("ai-video") ||
    n.includes("ai 影音") ||
    n.includes("商業影片") ||
    productName.includes("AI 影音") ||
    productName.includes("影音實戰")
  ) {
    return "ai-video";
  }
  if (
    n.includes("vibecoding") ||
    n.includes("nocoding") ||
    productName.includes("AI創業家") ||
    productName.includes("AI 創業家") ||
    productName.includes("賺錢系統") ||
    productName.includes("創業套餐")
  ) {
    return "vibecoding";
  }
  return null;
}

export function resolveProject(
  planCode: string | null | undefined,
  planToProject: Map<string, string>,
  productName?: string | null,
): string {
  if (planCode) {
    const hit = planToProject.get(planCode);
    if (hit) return hit;
  }
  const guessed = inferProjectFromName(productName);
  if (guessed) return guessed;
  return UNKNOWN_PROJECT;
}

/** 按課程（專案）損益。 */
export async function computeProjectPnl({ hasRange, inRange, allocateShared }: { hasRange: boolean; inRange: (d: Date | string) => boolean; allocateShared: boolean }) {
  const { planToProject, projects } = await buildPlanToProjectMap();
  const projectLabels = new Map<string, string>();
  for (const p of projects) projectLabels.set(p.code, p.label);
  projectLabels.set(UNKNOWN_PROJECT, "未分類 (無 plan code)");

  const [allPurchases, allExpenses] = await Promise.all([
    db
      .select({
        amount: purchasesTable.amount,
        currency: purchasesTable.currency,
        status: purchasesTable.status,
        createdAt: purchasesTable.createdAt,
        planCode: purchasesTable.planCode,
        productName: purchasesTable.productName,
      })
      .from(purchasesTable)
      .where(eq(purchasesTable.status, "completed")),
    db.select().from(expensesTable),
  ]);

  // 營收（購買）與支出皆依自訂日期範圍過濾（台北時區）。
  const purchases = hasRange ? allPurchases.filter((p) => inRange(p.createdAt)) : allPurchases;
  const expenses = hasRange ? allExpenses.filter((e) => inRange(e.date)) : allExpenses;

  const STRIPE_FEE_RATE = 0.06;

  type PnL = {
    project: string;
    label: string;
    orderCount: number;
    revenue: number;
    channelFees: number;
    adSpend: number;
    otherDirectExpense: number;
    directExpense: number;
    allocatedShared: number;
    totalCost: number;
    netProfit: number;
    roas: number;
  };
  const buckets = new Map<string, PnL>();
  const ensure = (proj: string): PnL => {
    let b = buckets.get(proj);
    if (!b) {
      b = {
        project: proj,
        label: projectLabels.get(proj) || proj,
        orderCount: 0,
        revenue: 0,
        channelFees: 0,
        adSpend: 0,
        otherDirectExpense: 0,
        directExpense: 0,
        allocatedShared: 0,
        totalCost: 0,
        netProfit: 0,
        roas: 0,
      };
      buckets.set(proj, b);
    }
    return b;
  };

  for (const p of purchases) {
    const proj = resolveProject(p.planCode, planToProject, p.productName);
    const b = ensure(proj);
    const isTwd = !p.currency || p.currency.toUpperCase() === "TWD";
    const amt = isTwd ? p.amount / 100 : toTWD(p.amount / 100, p.currency);
    b.orderCount += 1;
    b.revenue += amt;
    b.channelFees += amt * STRIPE_FEE_RATE;
  }

  let sharedExpense = 0;
  let sharedAdSpend = 0;
  for (const e of expenses) {
    const code = e.projectCode;
    const isAd = e.category === "ad_spend";
    if (!code || code === SHARED_PROJECT) {
      sharedExpense += e.amount;
      if (isAd) sharedAdSpend += e.amount;
    } else {
      const b = ensure(code);
      b.directExpense += e.amount;
      if (isAd) b.adSpend += e.amount;
      else b.otherDirectExpense += e.amount;
    }
  }

  const totalRevenue = Array.from(buckets.values()).reduce((s, b) => s + b.revenue, 0);
  // Only allocate when (1) caller wants it AND (2) there is revenue to allocate against.
  // Otherwise the shared cost stays unallocated and is deducted at the totals level.
  const canAllocate = allocateShared && totalRevenue > 0;
  if (canAllocate) {
    for (const b of buckets.values()) {
      b.allocatedShared = sharedExpense * (b.revenue / totalRevenue);
    }
  }

  for (const b of buckets.values()) {
    b.totalCost = b.channelFees + b.directExpense + b.allocatedShared;
    b.netProfit = b.revenue - b.totalCost;
    b.roas = b.adSpend > 0 ? b.revenue / b.adSpend : 0;
  }

  const rows = Array.from(buckets.values()).sort((a, b) => b.revenue - a.revenue);
  const unallocatedShared = canAllocate ? 0 : sharedExpense;

  return {
    projects: rows,
    sharedExpense,
    sharedAdSpend,
    sharedAllocated: canAllocate,
    unallocatedShared,
    totals: {
      revenue: totalRevenue,
      channelFees: rows.reduce((s, b) => s + b.channelFees, 0),
      adSpend: rows.reduce((s, b) => s + b.adSpend, 0) + sharedAdSpend,
      directAdSpend: rows.reduce((s, b) => s + b.adSpend, 0),
      sharedAdSpend,
      directExpense: rows.reduce((s, b) => s + b.directExpense, 0),
      sharedExpense,
      netProfit: rows.reduce((s, b) => s + b.netProfit, 0) - unallocatedShared,
    },
  };
}

/** 每日廣告 ROAS（台北時區）。沒有自訂範圍時看最近 days 天。 */
export async function computeAdRoas({ startStr: rangeStart, endStr: rangeEnd, hasRange, days = 30 }: { startStr: string | null; endStr: string | null; hasRange: boolean; days?: number }) {
  // 日期分組以台北時區（與每日訂單一致）。支援自訂日期範圍，否則沿用 days fallback。
  const todayStr = toTaipeiDate(new Date());
  let startStr: string;
  let endStr: string;
  if (hasRange) {
    endStr = rangeEnd || todayStr;
    startStr = rangeStart || endStr;
  } else {
    // days: 沒有自訂範圍時往回看幾天（預設 30）
    endStr = todayStr;
    const start = new Date(endStr + "T00:00:00Z");
    start.setUTCDate(start.getUTCDate() - days + 1);
    startStr = start.toISOString().split("T")[0];
  }

  const [allPurchases, allExpenses, manualIncome] = await Promise.all([
    db.select({
      amount: purchasesTable.amount,
      currency: purchasesTable.currency,
      status: purchasesTable.status,
      createdAt: purchasesTable.createdAt,
      userId: purchasesTable.userId,
    }).from(purchasesTable).where(eq(purchasesTable.status, "completed")),
    db.select({
      amount: expensesTable.amount,
      category: expensesTable.category,
      date: expensesTable.date,
    }).from(expensesTable),
    db.select({
      amount: incomeRecordsTable.amount,
      date: incomeRecordsTable.date,
      purchaseId: incomeRecordsTable.purchaseId,
    }).from(incomeRecordsTable),
  ]);

  const expenses = allExpenses.filter(e => e.category === "ad_spend");
  const purchases = allPurchases;

  const userIds = [...new Set(purchases.map(p => p.userId))];
  let userCountryMap = new Map<number, string>();
  if (userIds.length > 0) {
    const users = await db.select({ id: usersTable.id, country: usersTable.country, phone: usersTable.phone })
      .from(usersTable)
      .where(inArray(usersTable.id, userIds));
    userCountryMap = new Map(users.map(u => {
      if (u.country) return [u.id, u.country];
      if (u.phone) {
        const detected = detectCountryFromPhone(u.phone);
        if (detected) return [u.id, detected];
      }
      return [u.id, "未知"];
    }));
  }

  const dailyMap = new Map<string, {
    date: string;
    revenue: number;
    purchaseCount: number;
    adSpend: number;
    byCountry: Record<string, { revenue: number; count: number }>;
  }>();

  for (const key of eachDateStr(startStr, endStr)) {
    dailyMap.set(key, { date: key, revenue: 0, purchaseCount: 0, adSpend: 0, byCountry: {} });
  }

  for (const p of purchases) {
    const key = toTaipeiDate(p.createdAt);
    const entry = dailyMap.get(key);
    if (entry) {
      const rawAmt = p.amount / 100;
      const isTwdCur = !p.currency || p.currency.toUpperCase() === "TWD";
      const amt = isTwdCur ? rawAmt : toTWD(rawAmt, p.currency);
      entry.revenue += amt;
      entry.purchaseCount++;
      const country = userCountryMap.get(p.userId) || "未知";
      if (!entry.byCountry[country]) entry.byCountry[country] = { revenue: 0, count: 0 };
      entry.byCountry[country].revenue += amt;
      entry.byCountry[country].count++;
    }
  }

  const linkedPurchaseIds = new Set(
    manualIncome.filter(i => i.purchaseId !== null).map(i => i.purchaseId)
  );
  for (const inc of manualIncome) {
    if (inc.purchaseId !== null) continue;
    const key = toTaipeiDate(inc.date);
    const entry = dailyMap.get(key);
    if (entry) {
      entry.revenue += inc.amount;
      entry.purchaseCount++;
      if (!entry.byCountry["手動收入"]) entry.byCountry["手動收入"] = { revenue: 0, count: 0 };
      entry.byCountry["手動收入"].revenue += inc.amount;
      entry.byCountry["手動收入"].count++;
    }
  }

  for (const e of expenses) {
    const key = toTaipeiDate(e.date);
    const entry = dailyMap.get(key);
    if (entry) {
      entry.adSpend += e.amount;
    }
  }

  const daily = Array.from(dailyMap.values()).sort((a, b) => b.date.localeCompare(a.date));

  const countryTotals: Record<string, { revenue: number; count: number }> = {};
  let totalRevenue = 0;
  let totalAdSpend = 0;
  let totalPurchaseCount = 0;

  for (const d of daily) {
    totalRevenue += d.revenue;
    totalAdSpend += d.adSpend;
    totalPurchaseCount += d.purchaseCount;
    for (const [country, data] of Object.entries(d.byCountry)) {
      if (!countryTotals[country]) countryTotals[country] = { revenue: 0, count: 0 };
      countryTotals[country].revenue += data.revenue;
      countryTotals[country].count += data.count;
    }
  }

  let totalAllExpenses = 0;
  for (const e of allExpenses) {
    const key = toTaipeiDate(e.date);
    const entry = dailyMap.get(key);
    if (entry) {
      totalAllExpenses += e.amount;
    }
  }

  return {
    daily,
    countryTotals,
    totalRevenue,
    totalAdSpend,
    totalAllExpenses,
    totalPurchaseCount,
    roas: totalAdSpend > 0 ? totalRevenue / totalAdSpend : 0,
    roi: totalAllExpenses > 0 ? ((totalRevenue - totalAllExpenses) / totalAllExpenses) * 100 : 0,
  };
}
