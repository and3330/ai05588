// 損益報表的共用計算：後台「按課程損益」「廣告 ROAS」頁與 MCP 財務工具都用這裡，數字一致。
// 從 routes/admin.ts 原樣搬出，邏輯未改。
import { db } from "@workspace/db";
import { usersTable, purchasesTable, expensesTable, incomeRecordsTable, productPlansTable, productsTable } from "@workspace/db/schema";
import { desc, eq, inArray } from "drizzle-orm";
import { detectCountryFromPhone } from "./phone-country";
import { loadFinanceSales } from "./financeSales";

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
  { code: "course-bundle", label: "課程組合包（整單，不重複分攤）" },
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
  if (planCode === "course-bundle") return "course-bundle";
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
    loadFinanceSales().then(({ sales }) => sales.filter(p => p.status === "completed")),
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
    loadFinanceSales().then(({ sales }) => sales.filter(p => p.status === "completed")),
    db.select({
      amount: expensesTable.amount,
      category: expensesTable.category,
      date: expensesTable.date,
    }).from(expensesTable),
    db.select({
      amount: incomeRecordsTable.amount,
      date: incomeRecordsTable.date,
      purchaseId: incomeRecordsTable.purchaseId,
      orderId: incomeRecordsTable.orderId,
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
    if (inc.purchaseId !== null || inc.orderId !== null) continue;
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

// 各收款管道手續費的單一計算來源（amount 與回傳值皆為「分」cents）。
// 設定費率時務必同步更新 PAYMENT_CHANNEL_FEE_LABELS 顯示字串。
export function channelFeeFor(channel: string | undefined, amountCents: number): number {
  switch (channel) {
    case "stripe":
      return Math.round(amountCents * 0.06);
    case "airwallex":
    case "lwallet":
      return Math.round(10 * 100 + amountCents * 0.036);
    case "pay4u":
      return Math.round(amountCents * 0.025);
    case "zhongzu":
      return Math.round(amountCents * 0.026);
    case "credit_installment":
      return Math.round(amountCents * 0.025 + 1 * 100);
    case "ecpay_installment_3":
      return Math.round(amountCents * 0.0265);
    case "ecpay_installment_6":
      return Math.round(amountCents * 0.0365);
    default:
      if (channel && channel.startsWith("ecpay_installment_")) return Math.round(amountCents * 0.05);
      // bank_transfer / wechat / alipay / ecpay 一次付清 / unknown / 未指定
      return 0;
  }
}

// 收款管道顯示名稱（payment_channel -> 中文標籤）
const PAYMENT_CHANNEL_LABELS: Record<string, string> = {
  stripe: "Stripe 信用卡",
  airwallex: "Airwallex",
  lwallet: "Airwallex（lwallet）",
  credit_installment: "信用卡分期",
  zhongzu: "中租分期",
  pay4u: "現金分期（Pay4U 無卡）",
  ecpay_installment_3: "綠界分期（3 期）",
  ecpay_installment_6: "綠界分期（6 期）",
  ecpay_installment_12: "綠界分期（12 期）",
  ecpay_installment_18: "綠界分期（18 期）",
  ecpay_installment_24: "綠界分期（24 期）",
  ecpay: "綠界（一次付清）",
  newebpay: "藍新",
  manual: "手動建單（未選管道）",
  admin: "後台開通（免付款）",
  bank_transfer: "銀行轉帳",
  newebpay_credit: "藍新信用卡",
  newebpay_cvs: "藍新超商繳費",
  wechat: "微信支付",
  alipay: "支付寶",
  unknown: "未標記",
};

export function channelLabel(channel: string): string {
  return PAYMENT_CHANNEL_LABELS[channel] || channel;
}

/** 後台「損益管理」summary 分頁（與 /admin/finance/summary 同一算法）。 */
export async function computeFinanceSummary({ hasRange, inRange }: { hasRange: boolean; inRange: (d: Date | string) => boolean }) {
  const [allExpenses, allIncome, { sales: allPurchases, creditOrders: allOrders }] = await Promise.all([
    db.select().from(expensesTable),
    db.select().from(incomeRecordsTable),
    loadFinanceSales(),
  ]);

  // 「總計」區塊套用自訂日期範圍（台北時區）；未帶範圍時即為全部（維持原行為）。
  // 「本月」區塊維持以當月為準，與是否帶範圍無關。
  const expenses = hasRange ? allExpenses.filter((e) => inRange(e.date)) : allExpenses;
  const income = hasRange ? allIncome.filter((i) => inRange(i.date)) : allIncome;
  const purchases = hasRange ? allPurchases.filter((p) => inRange(p.createdAt)) : allPurchases;
  const orders = hasRange ? allOrders.filter((o) => inRange(o.createdAt)) : allOrders;

  const STRIPE_FEE_RATE = 0.06;
  const TAX_RATE = 0.05;

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const totalManualIncome = income.reduce((sum, i) => sum + i.amount, 0);
  const totalManualFees = income.reduce((sum, i) => sum + i.amount * ((i.feeRate || 0) / 100), 0);

  const completedPurchases = purchases.filter((p) => p.status === "completed");
  const isTwd = (p: { currency?: string | null }) => !p.currency || p.currency.toUpperCase() === "TWD";
  const foreignPurchases = completedPurchases.filter((p) => !isTwd(p));

  // 本月區塊一律以「全部資料」為基礎，避免自訂日期範圍把本月資料濾掉。
  const allCompletedPurchases = allPurchases.filter((p) => p.status === "completed");
  const allPaidOrders = allOrders.filter((o) => o.status === "paid");
  const allForeignPurchases = allCompletedPurchases.filter((p) => !isTwd(p));

  const foreignByCurrency: Record<string, { count: number; total: number; totalTWD: number }> = {};
  for (const p of foreignPurchases) {
    const cur = (p.currency || "").toUpperCase();
    if (!foreignByCurrency[cur]) foreignByCurrency[cur] = { count: 0, total: 0, totalTWD: 0 };
    foreignByCurrency[cur].count++;
    foreignByCurrency[cur].total += p.amount / 100;
    foreignByCurrency[cur].totalTWD += toTWD(p.amount / 100, cur);
  }

  const paidOrders = orders.filter((o) => o.status === "paid");
  const totalPurchaseIncome = completedPurchases.reduce((sum, p) => {
    const amt = p.amount / 100;
    return sum + (isTwd(p) ? amt : toTWD(amt, p.currency));
  }, 0);
  const totalOrderIncome = paidOrders.reduce((sum, o) => sum + o.amount, 0);
  const totalAutoIncome = totalPurchaseIncome + totalOrderIncome;
  const totalStripeFees = totalAutoIncome * STRIPE_FEE_RATE;

  const totalInvoiceTax = completedPurchases
    .filter((p) => p.invoiceRequired)
    .reduce((sum, p) => {
      if (p.taxAmount && p.taxAmount > 0) return sum + p.taxAmount / 100;
      const amt = isTwd(p) ? p.amount / 100 : toTWD(p.amount / 100, p.currency);
      return sum + amt * TAX_RATE;
    }, 0);

  const totalIncome = totalManualIncome + totalAutoIncome;
  const totalFees = totalStripeFees + totalManualFees;
  const totalNetIncome = totalIncome - totalFees - totalInvoiceTax;
  const netProfit = totalNetIncome - totalExpenses;

  const now = new Date();
  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const thisMonthExpenses = allExpenses
    .filter((e) => new Date(e.date) >= thisMonthStart)
    .reduce((sum, e) => sum + e.amount, 0);
  const thisMonthManualIncome = allIncome
    .filter((i) => new Date(i.date) >= thisMonthStart)
    .reduce((sum, i) => sum + i.amount, 0);
  const thisMonthManualFees = allIncome
    .filter((i) => new Date(i.date) >= thisMonthStart)
    .reduce((sum, i) => sum + i.amount * ((i.feeRate || 0) / 100), 0);
  const thisMonthPurchaseIncome = allCompletedPurchases
    .filter((p) => new Date(p.createdAt) >= thisMonthStart)
    .reduce((sum, p) => {
      const amt = p.amount / 100;
      return sum + (isTwd(p) ? amt : toTWD(amt, p.currency));
    }, 0);
  const thisMonthOrderIncome = allPaidOrders
    .filter((o) => new Date(o.createdAt) >= thisMonthStart)
    .reduce((sum, o) => sum + o.amount, 0);
  const thisMonthAutoIncome = thisMonthPurchaseIncome + thisMonthOrderIncome;
  const thisMonthStripeFees = thisMonthAutoIncome * STRIPE_FEE_RATE;

  const thisMonthInvoiceTax = allCompletedPurchases
    .filter((p) => p.invoiceRequired && new Date(p.createdAt) >= thisMonthStart)
    .reduce((sum, p) => {
      if (p.taxAmount && p.taxAmount > 0) return sum + p.taxAmount / 100;
      const amt = isTwd(p) ? p.amount / 100 : toTWD(p.amount / 100, p.currency);
      return sum + amt * TAX_RATE;
    }, 0);

  const thisMonthForeignByCurrency: Record<string, { count: number; total: number; totalTWD: number }> = {};
  for (const p of allForeignPurchases.filter((fp) => new Date(fp.createdAt) >= thisMonthStart)) {
    const cur = (p.currency || "").toUpperCase();
    if (!thisMonthForeignByCurrency[cur]) thisMonthForeignByCurrency[cur] = { count: 0, total: 0, totalTWD: 0 };
    thisMonthForeignByCurrency[cur].count++;
    thisMonthForeignByCurrency[cur].total += p.amount / 100;
    thisMonthForeignByCurrency[cur].totalTWD += toTWD(p.amount / 100, cur);
  }

  const thisMonthIncome = thisMonthManualIncome + thisMonthAutoIncome;
  const thisMonthFees = thisMonthStripeFees + thisMonthManualFees;
  const thisMonthNetIncome = thisMonthIncome - thisMonthFees - thisMonthInvoiceTax;

  const invoicedPurchaseCount = completedPurchases.filter((p) => p.invoiceRequired).length;

  return {
    totalExpenses,
    totalIncome,
    totalManualIncome,
    totalAutoIncome,
    totalPurchaseIncome,
    totalOrderIncome,
    totalFees,
    totalStripeFees,
    totalManualFees,
    totalInvoiceTax,
    totalNetIncome,
    netProfit,
    thisMonthExpenses,
    thisMonthIncome,
    thisMonthFees,
    thisMonthInvoiceTax,
    thisMonthNetIncome,
    thisMonthProfit: thisMonthNetIncome - thisMonthExpenses,
    expenseCount: expenses.length,
    incomeCount: income.length,
    purchaseCount: completedPurchases.length,
    foreignPurchaseCount: foreignPurchases.length,
    orderCount: paidOrders.length,
    invoicedPurchaseCount,
    foreignByCurrency,
    thisMonthForeignByCurrency,
    fxRates: FX_RATES_TO_TWD,
  };
}

/** 後台「損益管理」channel-pnl 分頁（與 /admin/finance/channel-pnl 同一算法）。 */
export async function computeChannelPnl({ hasRange, inRange }: { hasRange: boolean; inRange: (d: Date | string) => boolean }) {
  const { sales: purchases } = await loadFinanceSales();

  const TAX_RATE = 0.05;
  const completed = purchases.filter(
    (p) => p.status === "completed" && (!hasRange || inRange(p.createdAt)),
  );

  type ChannelAgg = {
    channel: string;
    label: string;
    count: number;
    revenue: number;
    fees: number;
    tax: number;
    grossProfit: number;
    feeEstimated: boolean;
  };
  const byChannel = new Map<string, ChannelAgg>();

  for (const p of completed) {
    // payment_channel 為主；缺漏時退回 payment_gateway，再退回 unknown
    const channel = (p.paymentChannel || p.paymentGateway || "unknown").trim() || "unknown";
    const revenue = toTWD(p.amount / 100, p.currency);

    // 手續費：優先採用資料庫實際記錄，未記錄時以與結算相同的公式估算
    let fee: number;
    let estimated = false;
    if (p.channelFeeAmount && p.channelFeeAmount > 0) {
      fee = toTWD(p.channelFeeAmount / 100, p.currency);
    } else {
      // channelFeeFor 以「分」計算，輸入為原幣金額（分），再換算為新台幣
      const feeCents = channelFeeFor(channel, p.amount);
      fee = toTWD(feeCents / 100, p.currency);
      if (feeCents > 0) estimated = true;
    }

    // 稅金：優先採用實際記錄，需開發票但未記錄時以 5% 估算
    let tax = 0;
    if (p.taxAmount && p.taxAmount > 0) {
      tax = toTWD(p.taxAmount / 100, p.currency);
    } else if (p.invoiceRequired) {
      tax = Math.round(revenue * TAX_RATE);
    }

    let agg = byChannel.get(channel);
    if (!agg) {
      agg = {
        channel,
        label: channelLabel(channel),
        count: 0,
        revenue: 0,
        fees: 0,
        tax: 0,
        grossProfit: 0,
        feeEstimated: false,
      };
      byChannel.set(channel, agg);
    }
    agg.count += 1;
    agg.revenue += revenue;
    agg.fees += fee;
    agg.tax += tax;
    if (estimated) agg.feeEstimated = true;
  }

  const channels = Array.from(byChannel.values())
    .map((c) => ({ ...c, grossProfit: c.revenue - c.fees - c.tax }))
    .sort((a, b) => b.revenue - a.revenue);

  const totals = channels.reduce(
    (t, c) => ({
      count: t.count + c.count,
      revenue: t.revenue + c.revenue,
      fees: t.fees + c.fees,
      tax: t.tax + c.tax,
      grossProfit: t.grossProfit + c.grossProfit,
    }),
    { count: 0, revenue: 0, fees: 0, tax: 0, grossProfit: 0 },
  );

  return { channels, totals };
}

/** 後台「損益管理」course-stats 分頁（與 /admin/finance/course-stats 同一算法）。 */
export async function computeCourseStats({ hasRange, inRange }: { hasRange: boolean; inRange: (d: Date | string) => boolean }) {
  const { planToProject, projects } = await buildPlanToProjectMap();
  const projectLabels = new Map<string, string>();
  for (const p of projects) projectLabels.set(p.code, p.label);
  projectLabels.set(UNKNOWN_PROJECT, "未分類 (無 plan code)");

  const { sales } = await loadFinanceSales();
  const allPurchases = sales.filter(p => p.status === "completed");
  // 主要數據（訂單數 / 營收 / 累計）依自訂日期範圍過濾；
  // 近 7 天 / 近 30 天欄位仍以「相對今日」計算。
  const purchases = hasRange ? allPurchases.filter((p) => inRange(p.createdAt)) : allPurchases;

  const now = new Date();
  const d7 = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const d30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  type Bucket = {
    project: string;
    label: string;
    orderCount: number;
    revenue: number;
    revenue7d: number;
    revenue30d: number;
    count7d: number;
    count30d: number;
  };
  const buckets = new Map<string, Bucket>();
  const getBucket = (proj: string): Bucket => {
    let b = buckets.get(proj);
    if (!b) {
      b = {
        project: proj,
        label: projectLabels.get(proj) || proj,
        orderCount: 0,
        revenue: 0,
        revenue7d: 0,
        revenue30d: 0,
        count7d: 0,
        count30d: 0,
      };
      buckets.set(proj, b);
    }
    return b;
  };

  for (const p of purchases) {
    const proj = resolveProject(p.planCode, planToProject, p.productName);
    const b = getBucket(proj);
    const isTwd = !p.currency || p.currency.toUpperCase() === "TWD";
    const amt = isTwd ? p.amount / 100 : toTWD(p.amount / 100, p.currency);
    b.orderCount += 1;
    b.revenue += amt;
    const created = new Date(p.createdAt);
    if (created >= d30) {
      b.revenue30d += amt;
      b.count30d += 1;
    }
    if (created >= d7) {
      b.revenue7d += amt;
      b.count7d += 1;
    }
  }

  const rows = Array.from(buckets.values())
    .map((b) => ({
      ...b,
      avgOrderValue: b.orderCount > 0 ? b.revenue / b.orderCount : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  return {
    projects: rows,
    totalRevenue: rows.reduce((s, r) => s + r.revenue, 0),
    totalOrders: rows.reduce((s, r) => s + r.orderCount, 0),
  };
}

/** 後台「損益管理」source-stats 分頁（與 /admin/finance/source-stats 同一算法）。 */
export async function computeSourceStats({ hasRange, inRange }: { hasRange: boolean; inRange: (d: Date | string) => boolean }) {
  const { sales } = await loadFinanceSales();
  const all = sales.filter(p => p.status === "completed");
  const purchases = hasRange ? all.filter((p) => inRange(p.createdAt)) : all;

  const buckets = new Map<string, { source: string; orderCount: number; revenue: number }>();
  for (const p of purchases) {
    const key = p.source && p.source.trim() ? p.source.trim() : "(未標記)";
    let b = buckets.get(key);
    if (!b) {
      b = { source: key, orderCount: 0, revenue: 0 };
      buckets.set(key, b);
    }
    const isTwd = !p.currency || p.currency.toUpperCase() === "TWD";
    const amt = isTwd ? p.amount / 100 : toTWD(p.amount / 100, p.currency);
    b.orderCount += 1;
    b.revenue += amt;
  }

  const rows = Array.from(buckets.values()).sort((a, b) => b.orderCount - a.orderCount);
  return {
    sources: rows,
    totalOrders: rows.reduce((s, r) => s + r.orderCount, 0),
    totalRevenue: rows.reduce((s, r) => s + r.revenue, 0),
  };
}

/** 後台「損益管理」daily-orders 分頁（與 /admin/finance/daily-orders 同一算法）。 */
export async function computeDailyOrders({ startStr: rangeStart, endStr: rangeEnd, hasRange, days = 30 }: { startStr: string | null; endStr: string | null; hasRange: boolean; days?: number }) {
  let startStr: string;
  let endStr: string;
  if (hasRange) {
    endStr = rangeEnd || toTaipeiDate(new Date());
    startStr = rangeStart || endStr;
  } else {
    endStr = toTaipeiDate(new Date());
    const start = new Date(endStr + "T00:00:00Z");
    start.setUTCDate(start.getUTCDate() - days + 1);
    startStr = start.toISOString().split("T")[0];
  }

  const [{ sales: purchases, creditOrders: orders }, manualIncome] = await Promise.all([
    loadFinanceSales(),
    db.select({
      amount: incomeRecordsTable.amount,
      date: incomeRecordsTable.date,
      feeRate: incomeRecordsTable.feeRate,
    }).from(incomeRecordsTable),
  ]);

  const completedPurchases = purchases.filter((p) => p.status === "completed");
  const isTwdP = (p: { currency?: string | null }) => !p.currency || p.currency.toUpperCase() === "TWD";
  const paidOrders = orders.filter((o) => o.status === "paid");

  const dailyMap = new Map<string, {
    date: string;
    purchaseCount: number;
    purchaseAmount: number;
    foreignPurchases: Record<string, { count: number; total: number; totalTWD: number }>;
    orderCount: number;
    orderAmount: number;
    manualCount: number;
    manualAmount: number;
  }>();

  for (const key of eachDateStr(startStr, endStr)) {
    dailyMap.set(key, {
      date: key,
      purchaseCount: 0,
      purchaseAmount: 0,
      foreignPurchases: {},
      orderCount: 0,
      orderAmount: 0,
      manualCount: 0,
      manualAmount: 0,
    });
  }

  for (const p of completedPurchases) {
    const key = toTaipeiDate(p.createdAt);
    const entry = dailyMap.get(key);
    if (entry) {
      const amt = p.amount / 100;
      if (isTwdP(p)) {
        entry.purchaseCount++;
        entry.purchaseAmount += amt;
      } else {
        const cur = (p.currency || "").toUpperCase();
        const amtTWD = toTWD(amt, cur);
        if (!entry.foreignPurchases[cur]) entry.foreignPurchases[cur] = { count: 0, total: 0, totalTWD: 0 };
        entry.foreignPurchases[cur].count++;
        entry.foreignPurchases[cur].total += amt;
        entry.foreignPurchases[cur].totalTWD += amtTWD;
        entry.purchaseCount++;
        entry.purchaseAmount += amtTWD;
      }
    }
  }

  for (const o of paidOrders) {
    const key = toTaipeiDate(o.createdAt);
    const entry = dailyMap.get(key);
    if (entry) {
      entry.orderCount++;
      entry.orderAmount += o.amount;
    }
  }

  for (const m of manualIncome) {
    const key = toTaipeiDate(m.date);
    const entry = dailyMap.get(key);
    if (entry) {
      entry.manualCount++;
      entry.manualAmount += m.amount;
    }
  }

  const daily = Array.from(dailyMap.values()).sort((a, b) => b.date.localeCompare(a.date));

  return daily;
}

/** 後台「收入記錄」：手動收入（台北日期區間）。 */
export async function listIncomeRecords({ inRange }: { inRange: (d: Date | string) => boolean }) {
  const income = await db.select().from(incomeRecordsTable).orderBy(desc(incomeRecordsTable.date));
  return income.filter((i) => inRange(i.date));
}
