import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  X,
  BarChart3,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Globe,
  CheckSquare,
  Square,
  Tag,
} from "lucide-react";

const API = import.meta.env.VITE_API_BASE_URL || "";

interface Expense {
  id: number;
  category: string;
  description: string;
  amount: number;
  currency: string;
  date: string;
  note: string | null;
  projectCode: string | null;
}

interface ProjectInfo {
  code: string;
  label: string;
}

interface CourseStatsRow {
  project: string;
  label: string;
  orderCount: number;
  revenue: number;
  revenue7d: number;
  revenue30d: number;
  count7d: number;
  count30d: number;
  avgOrderValue: number;
}

interface CourseStats {
  projects: CourseStatsRow[];
  totalRevenue: number;
  totalOrders: number;
}

interface PnLRow {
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
}

interface ProjectPnL {
  projects: PnLRow[];
  sharedExpense: number;
  sharedAdSpend: number;
  sharedAllocated: boolean;
  unallocatedShared?: number;
  totals: {
    revenue: number;
    channelFees: number;
    adSpend: number;
    directAdSpend: number;
    sharedAdSpend: number;
    directExpense: number;
    sharedExpense: number;
    netProfit: number;
  };
}

interface IncomeRecord {
  id: number;
  category: string;
  description: string;
  amount: number;
  currency: string;
  feeRate: number | null;
  date: string;
  note: string | null;
  orderId: number | null;
  purchaseId: number | null;
}

interface ForeignCurrencyData {
  count: number;
  total: number;
  totalTWD: number;
}

interface Summary {
  totalExpenses: number;
  totalIncome: number;
  totalManualIncome: number;
  totalAutoIncome: number;
  totalPurchaseIncome: number;
  totalOrderIncome: number;
  totalFees: number;
  totalStripeFees: number;
  totalManualFees: number;
  totalInvoiceTax: number;
  totalNetIncome: number;
  netProfit: number;
  thisMonthExpenses: number;
  thisMonthIncome: number;
  thisMonthFees: number;
  thisMonthInvoiceTax: number;
  thisMonthNetIncome: number;
  thisMonthProfit: number;
  expenseCount: number;
  incomeCount: number;
  purchaseCount: number;
  foreignPurchaseCount: number;
  orderCount: number;
  invoicedPurchaseCount: number;
  foreignByCurrency: Record<string, ForeignCurrencyData>;
  thisMonthForeignByCurrency: Record<string, ForeignCurrencyData>;
  fxRates?: Record<string, number>;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  TWD: "NT$",
  USD: "US$",
  MYR: "RM",
  SGD: "S$",
  HKD: "HK$",
};

function fmtForeignCurrency(cur: string, amount: number): string {
  const sym = CURRENCY_SYMBOLS[cur] || cur;
  return `${sym}${amount.toLocaleString("zh-TW", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

const EXPENSE_CATEGORIES: Record<string, string> = {
  ad_spend: "廣告費",
  tool_cost: "工具費用",
  service_fee: "服務費",
  salary: "人事成本",
  other: "其他支出",
};

const INCOME_CATEGORIES: Record<string, string> = {
  course_sale: "課程銷售",
  credit_topup: "積分充值",
  other: "其他收入",
};

function formatCurrency(amount: number) {
  return `NT$${amount.toLocaleString("zh-TW", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function toInputDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toISOString().split("T")[0];
}

// ── 全域日期範圍（台北時區） ──────────────────────────────────────────────
type RangePreset = "today" | "7d" | "30d" | "month" | "all" | "custom";

interface DateRange {
  startDate: string; // YYYY-MM-DD（台北時區）
  endDate: string;
}

// 「全部」的下界：早於任何可能的資料，確保彙總類分頁等同於全部資料。
const ALL_START = "2020-01-01";

function taipeiToday(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Taipei" });
}

function addDaysStr(s: string, n: number): string {
  const d = new Date(s + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().split("T")[0];
}

function computeRange(preset: RangePreset, customStart: string, customEnd: string): DateRange {
  const today = taipeiToday();
  switch (preset) {
    case "today":
      return { startDate: today, endDate: today };
    case "7d":
      return { startDate: addDaysStr(today, -6), endDate: today };
    case "30d":
      return { startDate: addDaysStr(today, -29), endDate: today };
    case "month":
      return { startDate: today.slice(0, 8) + "01", endDate: today };
    case "all":
      return { startDate: ALL_START, endDate: today };
    case "custom":
      return { startDate: customStart || ALL_START, endDate: customEnd || today };
  }
}

function rangeQuery(range: DateRange): string {
  const params = new URLSearchParams();
  if (range.startDate) params.set("startDate", range.startDate);
  if (range.endDate) params.set("endDate", range.endDate);
  const s = params.toString();
  return s ? `?${s}` : "";
}

// ── 交易明細（下鑽） ──────────────────────────────────────────────────────
interface TransactionRow {
  id: string;
  type: "purchase" | "order" | "manual";
  date: string;
  customerName: string;
  customerEmail: string;
  productName: string;
  planCode: string;
  project: string;
  projectLabel: string;
  channel: string;
  channelLabel: string;
  currency: string;
  amount: number;
  amountTWD: number;
  status: string;
}

interface TransactionsResponse {
  rows: TransactionRow[];
  totalTWD: number;
  count: number;
}

interface DrillParams {
  date?: string;
  project?: string;
  type?: "purchase" | "order" | "manual";
}

const TXN_TYPE_LABELS: Record<string, string> = {
  purchase: "課程購買",
  order: "積分充值",
  manual: "手動收入",
};

interface DailyOrder {
  date: string;
  purchaseCount: number;
  purchaseAmount: number;
  foreignPurchases?: Record<string, { count: number; total: number; totalTWD: number }>;
  orderCount: number;
  orderAmount: number;
  manualCount: number;
  manualAmount: number;
}

interface AdRoasData {
  daily: Array<{
    date: string;
    revenue: number;
    purchaseCount: number;
    adSpend: number;
    byCountry: Record<string, { revenue: number; count: number }>;
  }>;
  countryTotals: Record<string, { revenue: number; count: number }>;
  totalRevenue: number;
  totalAdSpend: number;
  totalAllExpenses: number;
  totalPurchaseCount: number;
  roas: number;
  roi: number;
}

type Tab = "overview" | "daily" | "expenses" | "income" | "ad-roas" | "course-pnl" | "channel-pnl";

type ChannelPnLRow = {
  channel: string;
  label: string;
  count: number;
  revenue: number;
  fees: number;
  tax: number;
  grossProfit: number;
  feeEstimated: boolean;
};

type ChannelPnL = {
  channels: ChannelPnLRow[];
  totals: { count: number; revenue: number; fees: number; tax: number; grossProfit: number };
};

type SourceStats = {
  sources: { source: string; orderCount: number; revenue: number }[];
  totalOrders: number;
  totalRevenue: number;
};

export default function AdminFinance() {
  const [tab, setTab] = React.useState<Tab>("overview");
  const [summary, setSummary] = React.useState<Summary | null>(null);
  const [expenses, setExpenses] = React.useState<Expense[]>([]);
  const [income, setIncome] = React.useState<IncomeRecord[]>([]);
  const [dailyOrders, setDailyOrders] = React.useState<DailyOrder[]>([]);
  const [adRoas, setAdRoas] = React.useState<AdRoasData | null>(null);
  const [projects, setProjects] = React.useState<ProjectInfo[]>([]);
  const [courseStats, setCourseStats] = React.useState<CourseStats | null>(null);
  const [projectPnl, setProjectPnl] = React.useState<ProjectPnL | null>(null);
  const [channelPnl, setChannelPnl] = React.useState<ChannelPnL | null>(null);
  const [sourceStats, setSourceStats] = React.useState<SourceStats | null>(null);
  const [allocateShared, setAllocateShared] = React.useState(true);
  const [loading, setLoading] = React.useState(true);

  // 全域日期範圍（所有分頁共用）
  const [rangePreset, setRangePreset] = React.useState<RangePreset>("30d");
  const [customStart, setCustomStart] = React.useState("");
  const [customEnd, setCustomEnd] = React.useState("");
  const range = React.useMemo(
    () => computeRange(rangePreset, customStart, customEnd),
    [rangePreset, customStart, customEnd],
  );
  const rangeQs = rangeQuery(range);

  // 下鑽 modal
  const [drill, setDrill] = React.useState<{ params: DrillParams; title: string } | null>(null);

  const [showExpenseForm, setShowExpenseForm] = React.useState(false);
  const [editingExpense, setEditingExpense] = React.useState<Expense | null>(null);
  const [showIncomeForm, setShowIncomeForm] = React.useState(false);
  const [editingIncome, setEditingIncome] = React.useState<IncomeRecord | null>(null);
  const [saving, setSaving] = React.useState(false);

  const fetchProjectPnl = React.useCallback(async (alloc: boolean, qs: string) => {
    try {
      const sep = qs ? "&" : "?";
      const res = await fetch(`${API}/api/admin/finance/project-pnl${qs}${sep}allocateShared=${alloc}`, { credentials: "include" });
      if (res.ok) setProjectPnl(await res.json());
    } catch (err) {
      console.error("Failed to fetch project pnl:", err);
    }
  }, []);

  const fetchAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, eRes, iRes, pRes, csRes, doRes, arRes, cpRes, ssRes] = await Promise.all([
        fetch(`${API}/api/admin/finance/summary${rangeQs}`, { credentials: "include" }),
        fetch(`${API}/api/admin/finance/expenses${rangeQs}`, { credentials: "include" }),
        fetch(`${API}/api/admin/finance/income${rangeQs}`, { credentials: "include" }),
        fetch(`${API}/api/admin/finance/projects`, { credentials: "include" }),
        fetch(`${API}/api/admin/finance/course-stats${rangeQs}`, { credentials: "include" }),
        fetch(`${API}/api/admin/finance/daily-orders${rangeQs}`, { credentials: "include" }),
        fetch(`${API}/api/admin/finance/ad-roas${rangeQs}`, { credentials: "include" }),
        fetch(`${API}/api/admin/finance/channel-pnl${rangeQs}`, { credentials: "include" }),
        fetch(`${API}/api/admin/finance/source-stats${rangeQs}`, { credentials: "include" }),
      ]);
      if (sRes.ok) setSummary(await sRes.json());
      if (eRes.ok) setExpenses(await eRes.json());
      if (iRes.ok) setIncome(await iRes.json());
      if (pRes.ok) setProjects(await pRes.json());
      if (csRes.ok) setCourseStats(await csRes.json());
      if (doRes.ok) setDailyOrders(await doRes.json());
      if (arRes.ok) setAdRoas(await arRes.json());
      if (cpRes.ok) setChannelPnl(await cpRes.json());
      if (ssRes.ok) setSourceStats(await ssRes.json());
      await fetchProjectPnl(allocateShared, rangeQs);
    } catch (err) {
      console.error("Failed to fetch finance data:", err);
    } finally {
      setLoading(false);
    }
  }, [rangeQs, fetchProjectPnl, allocateShared]);

  React.useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleSaveExpense = async (data: Record<string, string>) => {
    setSaving(true);
    try {
      const url = editingExpense
        ? `${API}/api/admin/finance/expenses/${editingExpense.id}`
        : `${API}/api/admin/finance/expenses`;
      const res = await fetch(url, {
        method: editingExpense ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (res.ok) {
        setShowExpenseForm(false);
        setEditingExpense(null);
        fetchAll();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExpense = async (id: number) => {
    if (!confirm("確定要刪除此支出記錄？")) return;
    await fetch(`${API}/api/admin/finance/expenses/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    fetchAll();
  };

  const handleSaveIncome = async (data: Record<string, string>) => {
    setSaving(true);
    try {
      const url = editingIncome
        ? `${API}/api/admin/finance/income/${editingIncome.id}`
        : `${API}/api/admin/finance/income`;
      const res = await fetch(url, {
        method: editingIncome ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (res.ok) {
        setShowIncomeForm(false);
        setEditingIncome(null);
        fetchAll();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteIncome = async (id: number) => {
    if (!confirm("確定要刪除此收入記錄？")) return;
    await fetch(`${API}/api/admin/finance/income/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    fetchAll();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-3xl font-display font-bold text-foreground flex items-center gap-3">
          <BarChart3 className="w-8 h-8 text-primary" />
          損益管理
        </h1>
        <p className="text-muted-foreground mt-1">記錄專案的收入與支出，掌握營運損益狀況</p>
      </motion.div>

      <DateRangeBar
        preset={rangePreset}
        customStart={customStart}
        customEnd={customEnd}
        range={range}
        onPreset={setRangePreset}
        onCustomStart={setCustomStart}
        onCustomEnd={setCustomEnd}
      />

      <div className="flex gap-2 border-b border-border pb-0 overflow-x-auto">
        {(["overview", "course-pnl", "channel-pnl", "daily", "ad-roas", "expenses", "income"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-5 py-2.5 text-sm font-medium rounded-t-xl border-b-2 transition-all whitespace-nowrap ${
              tab === t
                ? "border-primary text-primary bg-primary/5"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
            }`}
          >
            {t === "overview" ? "總覽" : t === "course-pnl" ? "按課程損益" : t === "channel-pnl" ? "收款管道" : t === "daily" ? "每日訂單" : t === "ad-roas" ? "廣告 ROAS" : t === "expenses" ? "支出記錄" : "收入記錄"}
          </button>
        ))}
      </div>

      {tab === "overview" && summary && <OverviewTab summary={summary} sourceStats={sourceStats} />}
      {tab === "course-pnl" && (
        <CoursePnlTab
          stats={courseStats}
          pnl={projectPnl}
          allocateShared={allocateShared}
          onToggleAllocate={(v) => {
            setAllocateShared(v);
            fetchProjectPnl(v, rangeQs);
          }}
          onDrill={(params, title) => setDrill({ params, title })}
        />
      )}
      {tab === "channel-pnl" && <ChannelPnlTab data={channelPnl} />}
      {tab === "ad-roas" && adRoas && <AdRoasTab data={adRoas} />}
      {tab === "daily" && (
        <DailyOrdersTab
          data={dailyOrders}
          onDrill={(params, title) => setDrill({ params, title })}
        />
      )}
      {tab === "expenses" && (
        <ExpensesTab
          expenses={expenses}
          projects={projects}
          onRefresh={fetchAll}
          onAdd={() => {
            setEditingExpense(null);
            setShowExpenseForm(true);
          }}
          onEdit={(e) => {
            setEditingExpense(e);
            setShowExpenseForm(true);
          }}
          onDelete={handleDeleteExpense}
        />
      )}
      {tab === "income" && (
        <IncomeTab
          income={income}
          onAdd={() => {
            setEditingIncome(null);
            setShowIncomeForm(true);
          }}
          onEdit={(r) => {
            setEditingIncome(r);
            setShowIncomeForm(true);
          }}
          onDelete={handleDeleteIncome}
        />
      )}

      <AnimatePresence>
        {showExpenseForm && (
          <FormModal
            title={editingExpense ? "編輯支出" : "新增支出"}
            onClose={() => {
              setShowExpenseForm(false);
              setEditingExpense(null);
            }}
            onSave={handleSaveExpense}
            saving={saving}
            fields={[
              {
                name: "category",
                label: "類別",
                type: "select",
                options: Object.entries(EXPENSE_CATEGORIES).map(([v, l]) => ({ value: v, label: l })),
                defaultValue: editingExpense?.category || "ad_spend",
              },
              { name: "description", label: "說明", type: "text", defaultValue: editingExpense?.description || "" },
              { name: "amount", label: "金額 (NT$)", type: "number", defaultValue: editingExpense?.amount?.toString() || "" },
              {
                name: "projectCode",
                label: "歸屬課程（用於計算每課程損益）",
                type: "select",
                options: [
                  { value: "", label: "未指定（視為公共成本）" },
                  ...projects.map((p) => ({ value: p.code, label: p.label })),
                ],
                defaultValue: editingExpense?.projectCode || "",
              },
              { name: "date", label: "日期", type: "date", defaultValue: editingExpense ? toInputDate(editingExpense.date) : new Date().toISOString().split("T")[0] },
              { name: "note", label: "備註", type: "text", defaultValue: editingExpense?.note || "" },
            ]}
          />
        )}
        {showIncomeForm && (
          <FormModal
            title={editingIncome ? "編輯收入" : "新增收入"}
            onClose={() => {
              setShowIncomeForm(false);
              setEditingIncome(null);
            }}
            onSave={handleSaveIncome}
            saving={saving}
            fields={[
              {
                name: "category",
                label: "類別",
                type: "select",
                options: Object.entries(INCOME_CATEGORIES).map(([v, l]) => ({ value: v, label: l })),
                defaultValue: editingIncome?.category || "course_sale",
              },
              { name: "description", label: "說明", type: "text", defaultValue: editingIncome?.description || "" },
              { name: "amount", label: "金額 (NT$)", type: "number", defaultValue: editingIncome?.amount?.toString() || "" },
              { name: "feeRate", label: "手續費率 (%)", type: "number", defaultValue: editingIncome?.feeRate?.toString() || "0" },
              { name: "date", label: "日期", type: "date", defaultValue: editingIncome ? toInputDate(editingIncome.date) : new Date().toISOString().split("T")[0] },
              { name: "note", label: "備註", type: "text", defaultValue: editingIncome?.note || "" },
            ]}
          />
        )}
        {drill && (
          <TransactionsModal
            range={range}
            params={drill.params}
            title={drill.title}
            onClose={() => setDrill(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function DateRangeBar({
  preset,
  customStart,
  customEnd,
  range,
  onPreset,
  onCustomStart,
  onCustomEnd,
}: {
  preset: RangePreset;
  customStart: string;
  customEnd: string;
  range: DateRange;
  onPreset: (p: RangePreset) => void;
  onCustomStart: (v: string) => void;
  onCustomEnd: (v: string) => void;
}) {
  const presets: { value: RangePreset; label: string }[] = [
    { value: "today", label: "今日" },
    { value: "7d", label: "近 7 天" },
    { value: "30d", label: "近 30 天" },
    { value: "month", label: "本月" },
    { value: "all", label: "全部" },
    { value: "custom", label: "自訂" },
  ];

  return (
    <div className="bg-card rounded-2xl border border-border/50 shadow-sm p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Calendar className="w-4 h-4 text-primary" />
        {presets.map((p) => (
          <button
            key={p.value}
            onClick={() => onPreset(p.value)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              preset === p.value
                ? "bg-primary text-white"
                : "bg-muted/50 text-muted-foreground hover:bg-muted border border-border"
            }`}
          >
            {p.label}
          </button>
        ))}
        {preset !== "custom" && preset !== "all" && (
          <span className="text-xs text-muted-foreground ml-1">
            {range.startDate} ~ {range.endDate}
          </span>
        )}
      </div>
      {preset === "custom" && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input
            type="date"
            value={customStart}
            max={customEnd || undefined}
            onChange={(e) => onCustomStart(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <span className="text-muted-foreground">至</span>
          <input
            type="date"
            value={customEnd}
            min={customStart || undefined}
            onChange={(e) => onCustomEnd(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          {(!customStart || !customEnd) && (
            <span className="text-xs text-amber-600">請選擇起訖日期（未選則視為不限）</span>
          )}
        </div>
      )}
    </div>
  );
}

function TransactionsModal({
  range,
  params,
  title,
  onClose,
}: {
  range: DateRange;
  params: DrillParams;
  title: string;
  onClose: () => void;
}) {
  const [data, setData] = React.useState<TransactionsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    const fetchData = async () => {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        if (range.startDate) qs.set("startDate", range.startDate);
        if (range.endDate) qs.set("endDate", range.endDate);
        if (params.date) qs.set("date", params.date);
        if (params.project) qs.set("project", params.project);
        if (params.type) qs.set("type", params.type);
        const res = await fetch(`${API}/api/admin/finance/transactions?${qs.toString()}`, {
          credentials: "include",
        });
        if (res.ok && !cancelled) setData(await res.json());
      } catch (err) {
        console.error("Failed to fetch transactions:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchData();
    return () => {
      cancelled = true;
    };
  }, [range.startDate, range.endDate, params.date, params.project, params.type]);

  const handleExportCsv = () => {
    if (!data || data.rows.length === 0) return;
    const headers = [
      "日期", "類型", "客戶", "Email", "商品", "方案代碼",
      "課程", "收款管道", "幣別", "原幣金額", "台幣金額", "狀態",
    ];
    const escape = (v: string | number) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = data.rows.map((r) =>
      [
        formatDate(r.date),
        TXN_TYPE_LABELS[r.type] || r.type,
        r.customerName,
        r.customerEmail,
        r.productName,
        r.planCode,
        r.projectLabel,
        r.channelLabel,
        r.currency,
        r.amount,
        Math.round(r.amountTWD),
        r.status,
      ].map(escape).join(","),
    );
    const csv = "\uFEFF" + [headers.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `交易明細_${params.date || range.startDate}_${range.endDate}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.97, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.97, opacity: 0 }}
        className="bg-white rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div>
            <h3 className="text-lg font-bold font-display">{title}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {data ? `共 ${data.count} 筆，台幣合計 ${formatCurrency(Math.round(data.totalTWD))}` : "載入中…"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCsv}
              disabled={!data || data.rows.length === 0}
              className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              匯出 CSV
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="overflow-auto flex-1">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-7 h-7 text-primary animate-spin" />
            </div>
          ) : !data || data.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground py-16 text-center">此範圍內沒有對應的交易紀錄</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted/50 backdrop-blur">
                <tr className="border-b border-border">
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground whitespace-nowrap">日期</th>
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground whitespace-nowrap">類型</th>
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">客戶</th>
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">商品</th>
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground whitespace-nowrap">收款管道</th>
                  <th className="text-right px-4 py-2.5 font-medium text-muted-foreground whitespace-nowrap">台幣金額</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id} className="border-b border-border/40 hover:bg-muted/20">
                    <td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">{formatDate(r.date)}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{TXN_TYPE_LABELS[r.type] || r.type}</td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-foreground">{r.customerName || "—"}</div>
                      {r.customerEmail && <div className="text-xs text-muted-foreground">{r.customerEmail}</div>}
                    </td>
                    <td className="px-4 py-2.5">{r.productName || "—"}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">{r.channelLabel}</td>
                    <td className="px-4 py-2.5 text-right font-medium text-green-600 whitespace-nowrap">
                      {formatCurrency(Math.round(r.amountTWD))}
                      {r.currency !== "TWD" && (
                        <div className="text-[10px] text-blue-500">{fmtForeignCurrency(r.currency, r.amount)}</div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border bg-muted/30 font-bold">
                  <td className="px-4 py-3" colSpan={5}>合計（{data.count} 筆）</td>
                  <td className="px-4 py-3 text-right text-green-700">{formatCurrency(Math.round(data.totalTWD))}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

function ChannelPnlTab({ data }: { data: ChannelPnL | null }) {
  if (!data) {
    return <p className="text-sm text-muted-foreground py-8 text-center">載入中…</p>;
  }
  if (data.channels.length === 0) {
    return <p className="text-sm text-muted-foreground py-8 text-center">尚無已完成的線上購買紀錄</p>;
  }

  const hasEstimated = data.channels.some((c) => c.feeEstimated);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <p className="text-sm text-muted-foreground">
        依「收款管道」彙整所有已完成的線上購買（已換算為新台幣）。毛利 = 收款金額 − 手續費 − 營業稅。
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="總收款" value={formatCurrency(data.totals.revenue)} icon={<TrendingUp className="w-5 h-5" />} color="green" sub={`${data.totals.count} 筆`} />
        <StatCard label="總手續費" value={`-${formatCurrency(data.totals.fees)}`} icon={<ArrowDownRight className="w-5 h-5" />} color="orange" sub="各管道手續費合計" />
        <StatCard label="總營業稅" value={`-${formatCurrency(data.totals.tax)}`} icon={<ArrowDownRight className="w-5 h-5" />} color="orange" sub="需開發票的 5% 稅金" />
        <StatCard label="總毛利" value={formatCurrency(data.totals.grossProfit)} icon={<DollarSign className="w-5 h-5" />} color="blue" sub="扣除手續費與稅金後" />
      </div>

      <div className="bg-card rounded-2xl border border-border/50 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">收款管道</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">筆數</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">收款金額</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">手續費</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">營業稅</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">毛利</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">毛利率</th>
              </tr>
            </thead>
            <tbody>
              {data.channels.map((c) => {
                const margin = c.revenue > 0 ? (c.grossProfit / c.revenue) * 100 : 0;
                return (
                  <tr key={c.channel} className="border-b border-border/50 last:border-0 hover:bg-muted/20">
                    <td className="px-4 py-3 font-medium text-foreground">
                      {c.label}
                      {c.feeEstimated && <span className="ml-2 text-xs text-amber-600">＊估算</span>}
                    </td>
                    <td className="px-4 py-3 text-right text-muted-foreground">{c.count}</td>
                    <td className="px-4 py-3 text-right font-medium text-green-600">{formatCurrency(c.revenue)}</td>
                    <td className="px-4 py-3 text-right text-orange-600">-{formatCurrency(c.fees)}</td>
                    <td className="px-4 py-3 text-right text-orange-600">{c.tax > 0 ? `-${formatCurrency(c.tax)}` : "—"}</td>
                    <td className="px-4 py-3 text-right font-bold text-blue-600">{formatCurrency(c.grossProfit)}</td>
                    <td className="px-4 py-3 text-right text-muted-foreground">{margin.toFixed(1)}%</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border bg-muted/30 font-bold">
                <td className="px-4 py-3 text-foreground">合計</td>
                <td className="px-4 py-3 text-right text-muted-foreground">{data.totals.count}</td>
                <td className="px-4 py-3 text-right text-green-600">{formatCurrency(data.totals.revenue)}</td>
                <td className="px-4 py-3 text-right text-orange-600">-{formatCurrency(data.totals.fees)}</td>
                <td className="px-4 py-3 text-right text-orange-600">{data.totals.tax > 0 ? `-${formatCurrency(data.totals.tax)}` : "—"}</td>
                <td className="px-4 py-3 text-right text-blue-600">{formatCurrency(data.totals.grossProfit)}</td>
                <td className="px-4 py-3 text-right text-muted-foreground">
                  {data.totals.revenue > 0 ? ((data.totals.grossProfit / data.totals.revenue) * 100).toFixed(1) : "0.0"}%
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="bg-muted/30 rounded-xl border border-border/50 p-4 text-xs text-muted-foreground space-y-1">
        <p>・收款金額、手續費、營業稅皆以資料庫實際記錄為主，外幣已依匯率換算為新台幣。</p>
        {hasEstimated && (
          <p>・標示「＊估算」的管道，部分交易未記錄手續費，系統以該管道的標準費率估算（Stripe 6%、信用卡分期 2.5%、中租 2.6%、Airwallex 3.6%、綠界分期 3 期 2.65% / 6 期 3.65%）。</p>
        )}
        <p>・此頁僅統計「線上購買（課程）」，點數儲值訂單不列入。</p>
      </div>
    </motion.div>
  );
}

function AdRoasTab({
  data,
}: {
  data: AdRoasData;
}) {
  const roasColor = data.roas >= 3 ? "text-green-600" : data.roas >= 2 ? "text-amber-600" : "text-red-600";
  const roasBg = data.roas >= 3 ? "bg-green-50 border-green-200" : data.roas >= 2 ? "bg-amber-50 border-amber-200" : "bg-red-50 border-red-200";
  const roasLabel = data.roas >= 3 ? "✅ 達標" : data.roas >= 2 ? "⚠️ 接近" : "❌ 未達";

  const countries = Object.entries(data.countryTotals).sort((a, b) => b[1].revenue - a[1].revenue);
  const dailyWithData = data.daily.filter(d => d.revenue > 0 || d.adSpend > 0);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          基於後台實際購買數據計算，廣告花費來自支出記錄中的「廣告費」類別
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className={`p-5 rounded-xl border ${roasBg}`}>
          <p className="text-sm text-muted-foreground mb-1">整體 ROAS</p>
          <p className={`text-3xl font-bold ${roasColor}`}>
            {data.totalAdSpend > 0 ? data.roas.toFixed(2) : "—"}x
          </p>
          <p className={`text-sm mt-1 font-medium ${roasColor}`}>{data.totalAdSpend > 0 ? roasLabel : "尚無廣告費"}</p>
          <p className="text-xs text-muted-foreground mt-1">目標：3.00x</p>
        </div>
        <div className={`p-5 rounded-xl border ${data.roi >= 100 ? "bg-green-50 border-green-200" : data.roi >= 0 ? "bg-amber-50 border-amber-200" : "bg-red-50 border-red-200"}`}>
          <p className="text-sm text-muted-foreground mb-1">整體 ROI</p>
          <p className={`text-3xl font-bold ${data.roi >= 100 ? "text-green-600" : data.roi >= 0 ? "text-amber-600" : "text-red-600"}`}>
            {data.totalAllExpenses > 0 ? data.roi.toFixed(1) : "—"}%
          </p>
          <p className={`text-sm mt-1 font-medium ${data.roi >= 100 ? "text-green-600" : data.roi >= 0 ? "text-amber-600" : "text-red-600"}`}>
            {data.totalAllExpenses > 0 ? (data.roi >= 100 ? "✅ 回本" : data.roi >= 0 ? "⚠️ 微利" : "❌ 虧損") : "尚無支出"}
          </p>
          <p className="text-xs text-muted-foreground mt-1">總支出：{formatCurrency(Math.round(data.totalAllExpenses))}</p>
        </div>
        <div className="p-5 rounded-xl bg-blue-50 border border-blue-200">
          <p className="text-sm text-blue-700 mb-1">後台營收</p>
          <p className="text-2xl font-bold text-blue-700">{formatCurrency(Math.round(data.totalRevenue))}</p>
          <p className="text-sm text-blue-600 mt-1">{data.totalPurchaseCount} 筆購買</p>
        </div>
        <div className="p-5 rounded-xl bg-orange-50 border border-orange-200">
          <p className="text-sm text-orange-700 mb-1">廣告花費</p>
          <p className="text-2xl font-bold text-orange-700">{formatCurrency(Math.round(data.totalAdSpend))}</p>
          <p className="text-xs text-orange-600 mt-1">來自支出記錄</p>
        </div>
        <div className="p-5 rounded-xl bg-violet-50 border border-violet-200">
          <p className="text-sm text-violet-700 mb-1">淨利潤</p>
          <p className={`text-2xl font-bold ${data.totalRevenue - data.totalAllExpenses >= 0 ? "text-green-700" : "text-red-700"}`}>
            {formatCurrency(Math.round(data.totalRevenue - data.totalAllExpenses))}
          </p>
          <p className="text-xs text-violet-600 mt-1">營收 - 總支出</p>
        </div>
      </div>

      {countries.length > 0 && (
        <div className="bg-card rounded-2xl border border-border/50 overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-border/50 bg-muted/30">
            <h3 className="text-lg font-bold font-display text-foreground flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              各地區購買表現
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 bg-muted/20">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">地區</th>
                  <th className="text-center px-4 py-3 font-medium text-muted-foreground">購買數</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">營收</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">佔比</th>
                </tr>
              </thead>
              <tbody>
                {countries.map(([country, stats]) => (
                  <tr key={country} className="border-b border-border/30 hover:bg-muted/20">
                    <td className="px-4 py-3 font-medium">{country}</td>
                    <td className="px-4 py-3 text-center font-bold">{stats.count} 筆</td>
                    <td className="px-4 py-3 text-right font-bold text-green-600">{formatCurrency(Math.round(stats.revenue))}</td>
                    <td className="px-4 py-3 text-right text-muted-foreground">
                      {data.totalRevenue > 0 ? ((stats.revenue / data.totalRevenue) * 100).toFixed(1) : 0}%
                    </td>
                  </tr>
                ))}
                <tr className="bg-muted/30 font-bold">
                  <td className="px-4 py-3">合計</td>
                  <td className="px-4 py-3 text-center">{data.totalPurchaseCount} 筆</td>
                  <td className="px-4 py-3 text-right text-green-600">{formatCurrency(Math.round(data.totalRevenue))}</td>
                  <td className="px-4 py-3 text-right">100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {dailyWithData.length > 0 && (
        <div className="bg-card rounded-2xl border border-border/50 overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-border/50 bg-muted/30">
            <h3 className="text-lg font-bold font-display text-foreground flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" />
              每日營收 vs 廣告花費
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 bg-muted/20">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">日期</th>
                  <th className="text-center px-4 py-3 font-medium text-muted-foreground">購買數</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">營收</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">廣告費</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">ROAS</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">地區分佈</th>
                </tr>
              </thead>
              <tbody>
                {dailyWithData.map((d) => {
                  const dayRoas = d.adSpend > 0 ? d.revenue / d.adSpend : 0;
                  const dayRoasColor = d.adSpend === 0 ? "text-muted-foreground" : dayRoas >= 3 ? "text-green-600" : dayRoas >= 2 ? "text-amber-600" : "text-red-600";
                  const countryEntries = Object.entries(d.byCountry).sort((a, b) => b[1].revenue - a[1].revenue);

                  return (
                    <tr key={d.date} className="border-b border-border/30 hover:bg-muted/20">
                      <td className="px-4 py-3 whitespace-nowrap font-medium">{d.date}</td>
                      <td className="px-4 py-3 text-center font-bold">{d.purchaseCount > 0 ? `${d.purchaseCount} 筆` : "—"}</td>
                      <td className="px-4 py-3 text-right font-bold text-green-600">
                        {d.revenue > 0 ? formatCurrency(Math.round(d.revenue)) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right text-orange-600">
                        {d.adSpend > 0 ? formatCurrency(Math.round(d.adSpend)) : "—"}
                      </td>
                      <td className={`px-4 py-3 text-right font-bold ${dayRoasColor}`}>
                        {d.adSpend > 0 ? `${dayRoas.toFixed(2)}x` : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {countryEntries.map(([country, stats]) => (
                            <span key={country} className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-muted border border-border">
                              {country} {stats.count}筆
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </motion.div>
  );
}

function DailyOrdersTab({
  data,
  onDrill,
}: {
  data: DailyOrder[];
  onDrill: (params: DrillParams, title: string) => void;
}) {
  const totals = React.useMemo(() => {
    return data.reduce(
      (acc, d) => ({
        purchaseCount: acc.purchaseCount + d.purchaseCount,
        purchaseAmount: acc.purchaseAmount + d.purchaseAmount,
        orderCount: acc.orderCount + d.orderCount,
        orderAmount: acc.orderAmount + d.orderAmount,
        manualCount: acc.manualCount + d.manualCount,
        manualAmount: acc.manualAmount + d.manualAmount,
      }),
      { purchaseCount: 0, purchaseAmount: 0, orderCount: 0, orderAmount: 0, manualCount: 0, manualAmount: 0 }
    );
  }, [data]);

  const totalCount = totals.purchaseCount + totals.orderCount + totals.manualCount;
  const totalAmount = totals.purchaseAmount + totals.orderAmount + totals.manualAmount;
  const maxDayAmount = Math.max(...data.map((d) => d.purchaseAmount + d.orderAmount + d.manualAmount), 1);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            區間內共 <span className="font-bold text-foreground">{totalCount}</span> 筆訂單，
            總金額 <span className="font-bold text-green-600">{formatCurrency(Math.round(totalAmount))}</span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-violet-50 border border-violet-200">
          <p className="text-sm text-violet-700 mb-1">課程購買</p>
          <p className="text-xl font-bold text-violet-700">{totals.purchaseCount} 筆</p>
          <p className="text-sm text-violet-600 mt-1">{formatCurrency(Math.round(totals.purchaseAmount))}</p>
        </div>
        <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
          <p className="text-sm text-blue-700 mb-1">積分充值</p>
          <p className="text-xl font-bold text-blue-700">{totals.orderCount} 筆</p>
          <p className="text-sm text-blue-600 mt-1">{formatCurrency(Math.round(totals.orderAmount))}</p>
        </div>
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
          <p className="text-sm text-emerald-700 mb-1">手動記錄</p>
          <p className="text-xl font-bold text-emerald-700">{totals.manualCount} 筆</p>
          <p className="text-sm text-emerald-600 mt-1">{formatCurrency(Math.round(totals.manualAmount))}</p>
        </div>
      </div>

      <div className="bg-card rounded-2xl border border-border/50 p-6 shadow-sm">
        <h3 className="text-lg font-bold font-display text-foreground mb-4 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-primary" />
          每日訂單趨勢
        </h3>
        <div className="space-y-1.5">
          {data.map((d) => {
            const dayTotal = d.purchaseCount + d.orderCount + d.manualCount;
            const dayAmount = d.purchaseAmount + d.orderAmount + d.manualAmount;
            const barWidth = maxDayAmount > 0 ? (dayAmount / maxDayAmount) * 100 : 0;
            const dateObj = new Date(d.date + "T00:00:00");
            const weekday = dateObj.toLocaleDateString("zh-TW", { weekday: "short" });
            const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;

            return (
              <div
                key={d.date}
                className={`flex items-center gap-3 py-2 px-3 rounded-lg transition-colors ${
                  dayTotal > 0 ? "hover:bg-muted/30" : ""
                } ${isWeekend ? "bg-muted/20" : ""}`}
              >
                <div className="w-24 sm:w-28 flex-shrink-0 text-xs">
                  <span className={`font-medium ${isWeekend ? "text-orange-600" : "text-foreground"}`}>
                    {d.date.slice(5)}
                  </span>
                  <span className={`ml-1 ${isWeekend ? "text-orange-400" : "text-muted-foreground"}`}>
                    {weekday}
                  </span>
                </div>

                <div className="flex-1 h-6 bg-muted/30 rounded-full overflow-hidden relative">
                  {d.purchaseAmount > 0 && (
                    <div
                      className="absolute inset-y-0 left-0 bg-violet-400 rounded-l-full"
                      style={{ width: `${(d.purchaseAmount / maxDayAmount) * 100}%` }}
                    />
                  )}
                  {d.orderAmount > 0 && (
                    <div
                      className="absolute inset-y-0 bg-blue-400"
                      style={{
                        left: `${(d.purchaseAmount / maxDayAmount) * 100}%`,
                        width: `${(d.orderAmount / maxDayAmount) * 100}%`,
                      }}
                    />
                  )}
                  {d.manualAmount > 0 && (
                    <div
                      className="absolute inset-y-0 bg-emerald-400 rounded-r-full"
                      style={{
                        left: `${((d.purchaseAmount + d.orderAmount) / maxDayAmount) * 100}%`,
                        width: `${(d.manualAmount / maxDayAmount) * 100}%`,
                      }}
                    />
                  )}
                </div>

                <div className="w-16 sm:w-20 text-right flex-shrink-0">
                  {dayTotal > 0 ? (
                    <span className="text-xs font-bold text-foreground">{dayTotal} 筆</span>
                  ) : (
                    <span className="text-xs text-muted-foreground/40">—</span>
                  )}
                </div>
                <div className="w-20 sm:w-24 text-right flex-shrink-0">
                  {dayAmount > 0 ? (
                    <span className="text-xs font-medium text-green-600">{formatCurrency(Math.round(dayAmount))}</span>
                  ) : (
                    <span className="text-xs text-muted-foreground/40">—</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-6 mt-4 pt-4 border-t border-border/30">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-violet-400" />
            <span className="text-xs text-muted-foreground">課程購買</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-blue-400" />
            <span className="text-xs text-muted-foreground">積分充值</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-emerald-400" />
            <span className="text-xs text-muted-foreground">手動記錄</span>
          </div>
        </div>
      </div>

      <div className="bg-card rounded-2xl border border-border/50 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 bg-muted/30">
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">日期</th>
                <th className="text-center px-4 py-3 font-medium text-muted-foreground">課程購買</th>
                <th className="text-center px-4 py-3 font-medium text-muted-foreground">積分充值</th>
                <th className="text-center px-4 py-3 font-medium text-muted-foreground">手動記錄</th>
                <th className="text-center px-4 py-3 font-medium text-muted-foreground">當日總計</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">當日金額</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => {
                const dayTotal = d.purchaseCount + d.orderCount + d.manualCount;
                const dayAmount = d.purchaseAmount + d.orderAmount + d.manualAmount;
                const dateObj = new Date(d.date + "T00:00:00");
                const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;

                return (
                  <tr
                    key={d.date}
                    className={`border-b border-border/30 transition-colors ${
                      dayTotal > 0 ? "hover:bg-muted/20" : "opacity-40"
                    } ${isWeekend ? "bg-orange-50/30" : ""}`}
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`font-medium ${isWeekend ? "text-orange-600" : ""}`}>
                        {d.date}
                      </span>
                      <span className={`ml-2 text-xs ${isWeekend ? "text-orange-400" : "text-muted-foreground"}`}>
                        {dateObj.toLocaleDateString("zh-TW", { weekday: "short" })}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {d.purchaseCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => onDrill({ date: d.date, type: "purchase" }, `${d.date} 課程購買明細`)}
                          className="hover:underline"
                        >
                          <span className="font-bold text-violet-700">{d.purchaseCount} 筆</span>
                          <br />
                          <span className="text-xs text-violet-500">{formatCurrency(Math.round(d.purchaseAmount))}</span>
                        </button>
                      ) : (
                        <span className="text-muted-foreground/30">—</span>
                      )}
                      {d.foreignPurchases && Object.entries(d.foreignPurchases).map(([cur, fd]) => (
                        <div key={cur} className="mt-1 text-[10px] text-blue-600">
                          含 {fd.count} 筆 {fmtForeignCurrency(cur, fd.total)} ≈{formatCurrency(fd.totalTWD)}
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {d.orderCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => onDrill({ date: d.date, type: "order" }, `${d.date} 積分充值明細`)}
                          className="hover:underline"
                        >
                          <span className="font-bold text-blue-700">{d.orderCount} 筆</span>
                          <br />
                          <span className="text-xs text-blue-500">{formatCurrency(Math.round(d.orderAmount))}</span>
                        </button>
                      ) : (
                        <span className="text-muted-foreground/30">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {d.manualCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => onDrill({ date: d.date, type: "manual" }, `${d.date} 手動收入明細`)}
                          className="hover:underline"
                        >
                          <span className="font-bold text-emerald-700">{d.manualCount} 筆</span>
                          <br />
                          <span className="text-xs text-emerald-500">{formatCurrency(Math.round(d.manualAmount))}</span>
                        </button>
                      ) : (
                        <span className="text-muted-foreground/30">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {dayTotal > 0 ? (
                        <span className="font-bold text-foreground">{dayTotal} 筆</span>
                      ) : (
                        <span className="text-muted-foreground/30">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {dayAmount > 0 ? (
                        <button
                          type="button"
                          onClick={() => onDrill({ date: d.date }, `${d.date} 當日交易明細`)}
                          className="font-bold text-green-600 hover:underline"
                        >
                          {formatCurrency(Math.round(dayAmount))}
                        </button>
                      ) : (
                        <span className="text-muted-foreground/30">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-muted/50 border-t-2 border-border">
                <td className="px-4 py-3 font-bold text-foreground">合計</td>
                <td className="px-4 py-3 text-center font-bold text-violet-700">
                  {totals.purchaseCount} 筆
                  <br />
                  <span className="text-xs">{formatCurrency(Math.round(totals.purchaseAmount))}</span>
                </td>
                <td className="px-4 py-3 text-center font-bold text-blue-700">
                  {totals.orderCount} 筆
                  <br />
                  <span className="text-xs">{formatCurrency(Math.round(totals.orderAmount))}</span>
                </td>
                <td className="px-4 py-3 text-center font-bold text-emerald-700">
                  {totals.manualCount} 筆
                  <br />
                  <span className="text-xs">{formatCurrency(Math.round(totals.manualAmount))}</span>
                </td>
                <td className="px-4 py-3 text-center font-bold text-foreground">{totalCount} 筆</td>
                <td className="px-4 py-3 text-right font-bold text-green-600">{formatCurrency(Math.round(totalAmount))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </motion.div>
  );
}

const SOURCE_LABELS: Record<string, string> = {
  vsl: "VSL 銷售頁 (/vsl)",
  webout: "Webout 結帳頁 (/webout)",
  "(未標記)": "未標記來源",
};

const TRACKED_SOURCES = ["vsl", "webout"];

function OverviewTab({ summary, sourceStats }: { summary: Summary; sourceStats: SourceStats | null }) {
  const monthProfitColor = summary.thisMonthProfit >= 0 ? "text-green-600" : "text-red-600";

  const displaySources = (() => {
    const rows = sourceStats ? [...sourceStats.sources] : [];
    for (const t of TRACKED_SOURCES) {
      if (!rows.some((r) => r.source === t)) {
        rows.push({ source: t, orderCount: 0, revenue: 0 });
      }
    }
    return rows;
  })();

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {sourceStats && displaySources.length > 0 && (
        <div className="bg-card rounded-2xl border border-border/50 p-6 shadow-sm">
          <h3 className="text-lg font-bold font-display text-foreground mb-1 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            銷售頁來源成交
          </h3>
          <p className="text-sm text-muted-foreground mb-4">依落地頁來源統計已完成訂單（區間內）</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted-foreground border-b border-border">
                <th className="py-2 font-medium">來源</th>
                <th className="py-2 font-medium text-right">成交筆數</th>
                <th className="py-2 font-medium text-right">營收</th>
              </tr>
            </thead>
            <tbody>
              {displaySources.map((s) => (
                <tr key={s.source} className="border-b border-border/50">
                  <td className="py-2.5 text-foreground">{SOURCE_LABELS[s.source] || s.source}</td>
                  <td className="py-2.5 text-right font-semibold text-foreground">{s.orderCount}</td>
                  <td className="py-2.5 text-right text-foreground">{formatCurrency(Math.round(s.revenue))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-bold text-foreground">
                <td className="py-2.5">合計</td>
                <td className="py-2.5 text-right">{sourceStats.totalOrders}</td>
                <td className="py-2.5 text-right">{formatCurrency(Math.round(sourceStats.totalRevenue))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="總收入（税前）"
          value={formatCurrency(summary.totalIncome)}
          icon={<TrendingUp className="w-5 h-5" />}
          color="green"
          sub={`${summary.purchaseCount + summary.orderCount} 筆線上 + ${summary.incomeCount} 筆手動${summary.foreignPurchaseCount > 0 ? `（含 ${summary.foreignPurchaseCount} 筆外幣換算）` : ""}`}
        />
        <StatCard
          label="總手續費 & 稅金"
          value={`-${formatCurrency(Math.round(summary.totalFees + (summary.totalInvoiceTax || 0)))}`}
          icon={<ArrowDownRight className="w-5 h-5" />}
          color="orange"
          sub={`Stripe 6%: ${formatCurrency(Math.round(summary.totalStripeFees))}${summary.totalInvoiceTax ? ` / 營業稅 5%: ${formatCurrency(Math.round(summary.totalInvoiceTax))}` : ""}${summary.totalManualFees ? ` / 其他: ${formatCurrency(Math.round(summary.totalManualFees))}` : ""}`}
        />
        <StatCard
          label="實際收入（税後）"
          value={formatCurrency(Math.round(summary.totalNetIncome))}
          icon={<DollarSign className="w-5 h-5" />}
          color="blue"
          sub="扣除手續費及營業稅後的實際入帳金額"
        />
        <StatCard
          label="淨利潤"
          value={formatCurrency(Math.round(summary.netProfit))}
          icon={<BarChart3 className="w-5 h-5" />}
          color={summary.netProfit >= 0 ? "green" : "red"}
          sub={`實際收入 - 支出 ${formatCurrency(summary.totalExpenses)}`}
        />
      </div>

      {summary.foreignByCurrency && Object.keys(summary.foreignByCurrency).length > 0 && (
        <div className="bg-blue-50 rounded-2xl border border-blue-200 p-6 shadow-sm">
          <h3 className="text-lg font-bold font-display text-blue-800 mb-4 flex items-center gap-2">
            <Globe className="w-5 h-5 text-blue-600" />
            外幣收款明細（已換算計入總收入）
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(summary.foreignByCurrency).map(([cur, data]) => (
              <div key={cur} className="p-4 rounded-xl bg-white border border-blue-200">
                <p className="text-sm text-blue-700 mb-1">{cur} 收款</p>
                <p className="text-xl font-bold text-blue-800">{fmtForeignCurrency(cur, data.total)}</p>
                <p className="text-sm text-green-700 mt-1">≈ {formatCurrency(data.totalTWD)}</p>
                <p className="text-xs text-blue-600 mt-0.5">{data.count} 筆・匯率 1 {cur} = {summary.fxRates?.[cur] || "?"} TWD</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-card rounded-2xl border border-border/50 p-6 shadow-sm">
        <h3 className="text-lg font-bold font-display text-foreground mb-4 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-primary" />
          本月損益
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-green-50 border border-green-200">
            <p className="text-sm text-green-700 mb-1">本月收入</p>
            <p className="text-xl font-bold text-green-700">{formatCurrency(summary.thisMonthIncome)}</p>
          </div>
          <div className="p-4 rounded-xl bg-orange-50 border border-orange-200">
            <p className="text-sm text-orange-700 mb-1">本月手續費 & 稅金</p>
            <p className="text-xl font-bold text-orange-700">-{formatCurrency(Math.round(summary.thisMonthFees + (summary.thisMonthInvoiceTax || 0)))}</p>
            {summary.thisMonthInvoiceTax > 0 && (
              <p className="text-xs text-orange-600 mt-0.5">含營業稅 {formatCurrency(Math.round(summary.thisMonthInvoiceTax))}</p>
            )}
          </div>
          <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
            <p className="text-sm text-blue-700 mb-1">本月實際收入</p>
            <p className="text-xl font-bold text-blue-700">{formatCurrency(Math.round(summary.thisMonthNetIncome))}</p>
          </div>
          <div className={`p-4 rounded-xl ${summary.thisMonthProfit >= 0 ? "bg-emerald-50 border border-emerald-200" : "bg-red-50 border border-red-200"}`}>
            <p className={`text-sm mb-1 ${summary.thisMonthProfit >= 0 ? "text-emerald-700" : "text-red-700"}`}>本月淨利</p>
            <p className={`text-xl font-bold ${monthProfitColor}`}>{formatCurrency(Math.round(summary.thisMonthProfit))}</p>
          </div>
        </div>
      </div>

      <div className="bg-card rounded-2xl border border-border/50 p-6 shadow-sm">
        <h3 className="text-lg font-bold font-display text-foreground mb-4">收入明細</h3>
        <div className="space-y-3">
          <div className="flex items-center justify-between py-2 border-b border-border/30">
            <span className="text-sm text-muted-foreground">課程銷售（Stripe 自動）</span>
            <div className="text-right">
              <span className="font-bold text-green-600 flex items-center gap-1 justify-end">
                <ArrowUpRight className="w-4 h-4" />
                {formatCurrency(summary.totalPurchaseIncome)}
                <span className="text-xs text-muted-foreground font-normal ml-1">({summary.purchaseCount} 筆)</span>
              </span>
              <span className="text-xs text-orange-600">手續費 6%: -{formatCurrency(Math.round(summary.totalPurchaseIncome * 0.06))}</span>
            </div>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-border/30">
            <span className="text-sm text-muted-foreground">積分充值（Stripe 自動）</span>
            <div className="text-right">
              <span className="font-bold text-green-600 flex items-center gap-1 justify-end">
                <ArrowUpRight className="w-4 h-4" />
                {formatCurrency(summary.totalOrderIncome)}
                <span className="text-xs text-muted-foreground font-normal ml-1">({summary.orderCount} 筆)</span>
              </span>
              <span className="text-xs text-orange-600">手續費 6%: -{formatCurrency(Math.round(summary.totalOrderIncome * 0.06))}</span>
            </div>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-border/30">
            <span className="text-sm text-muted-foreground">手動記錄收入</span>
            <div className="text-right">
              <span className="font-bold text-green-600 flex items-center gap-1 justify-end">
                <ArrowUpRight className="w-4 h-4" />
                {formatCurrency(summary.totalManualIncome)}
                <span className="text-xs text-muted-foreground font-normal ml-1">({summary.incomeCount} 筆)</span>
              </span>
              {summary.totalManualFees > 0 && (
                <span className="text-xs text-orange-600">手續費: -{formatCurrency(Math.round(summary.totalManualFees))}</span>
              )}
            </div>
          </div>
          {(summary.totalInvoiceTax || 0) > 0 && (
            <div className="flex items-center justify-between py-2">
              <span className="text-sm text-muted-foreground">營業稅 5%（開立發票）</span>
              <div className="text-right">
                <span className="font-bold text-orange-600 flex items-center gap-1 justify-end">
                  <ArrowDownRight className="w-4 h-4" />
                  -{formatCurrency(Math.round(summary.totalInvoiceTax))}
                  <span className="text-xs text-muted-foreground font-normal ml-1">({summary.invoicedPurchaseCount} 筆需開發票)</span>
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function StatCard({
  label,
  value,
  icon,
  color,
  sub,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  color: string;
  sub: string;
}) {
  const colorMap: Record<string, string> = {
    green: "bg-green-50 border-green-200 text-green-700",
    red: "bg-red-50 border-red-200 text-red-700",
    blue: "bg-blue-50 border-blue-200 text-blue-700",
    orange: "bg-orange-50 border-orange-200 text-orange-700",
  };
  const cls = colorMap[color] || colorMap.blue;

  return (
    <div className={`rounded-2xl p-5 border shadow-sm ${cls}`}>
      <div className="flex items-center gap-2 mb-2 opacity-80">
        {icon}
        <span className="text-sm font-medium">{label}</span>
      </div>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs mt-1 opacity-70">{sub}</p>
    </div>
  );
}

function ExpensesTab({
  expenses,
  projects,
  onAdd,
  onEdit,
  onDelete,
  onRefresh,
}: {
  expenses: Expense[];
  projects: ProjectInfo[];
  onAdd: () => void;
  onEdit: (e: Expense) => void;
  onDelete: (id: number) => void;
  onRefresh: () => void;
}) {
  const projectLabel = (code: string | null) => {
    if (!code) return "—";
    return projects.find((p) => p.code === code)?.label || code;
  };

  const [selected, setSelected] = React.useState<Set<number>>(new Set());
  const [batchProject, setBatchProject] = React.useState<string>("");
  const [applying, setApplying] = React.useState(false);

  React.useEffect(() => {
    setSelected((prev) => {
      const valid = new Set(expenses.map((e) => e.id));
      const next = new Set<number>();
      prev.forEach((id) => { if (valid.has(id)) next.add(id); });
      return next;
    });
  }, [expenses]);

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const allSelected = expenses.length > 0 && selected.size === expenses.length;
  const someSelected = selected.size > 0 && !allSelected;
  const toggleAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(expenses.map((e) => e.id)));
  };

  const applyBatch = async () => {
    if (selected.size === 0) return;
    const label = batchProject ? projectLabel(batchProject) : "未分類（清空）";
    if (!confirm(`要把已選的 ${selected.size} 筆支出的歸屬成本項目改為「${label}」嗎？`)) return;
    setApplying(true);
    try {
      const res = await fetch(`${API}/api/admin/finance/expenses/batch-project`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ids: Array.from(selected),
          projectCode: batchProject || null,
        }),
      });
      if (res.ok) {
        setSelected(new Set());
        onRefresh();
      } else {
        let msg = "批次更新失敗";
        try {
          const body = await res.json();
          if (body?.message) msg = `批次更新失敗：${body.message}`;
        } catch { /* ignore parse error */ }
        alert(msg);
      }
    } catch {
      alert("批次更新失敗");
    }
    setApplying(false);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <p className="text-sm text-muted-foreground">
          共 {expenses.length} 筆支出記錄
          {selected.size > 0 && <span className="ml-2 text-primary font-medium">（已選 {selected.size} 筆）</span>}
        </p>
        <button
          onClick={onAdd}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          新增支出
        </button>
      </div>

      {selected.size > 0 && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 flex items-center gap-3 flex-wrap">
          <Tag className="w-4 h-4 text-indigo-600 flex-shrink-0" />
          <span className="text-sm text-indigo-900 font-medium">將 {selected.size} 筆支出歸屬為：</span>
          <select
            value={batchProject}
            onChange={(ev) => setBatchProject(ev.target.value)}
            className="px-3 py-1.5 border border-indigo-300 rounded-lg text-sm bg-white min-w-[180px]"
          >
            <option value="">未分類（清空）</option>
            {projects.map((p) => (
              <option key={p.code} value={p.code}>{p.label}</option>
            ))}
          </select>
          <button
            onClick={applyBatch}
            disabled={applying}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
          >
            {applying ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckSquare className="w-4 h-4" />}
            套用到 {selected.size} 筆
          </button>
          <button
            onClick={() => setSelected(new Set())}
            className="px-3 py-1.5 rounded-lg border border-indigo-300 text-indigo-700 text-sm hover:bg-white"
          >
            取消選取
          </button>
        </div>
      )}

      {expenses.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <ArrowDownRight className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p>尚無支出記錄，點擊「新增支出」開始記錄</p>
        </div>
      ) : (
        <div className="bg-card rounded-2xl border border-border/50 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 bg-muted/30">
                  <th className="px-3 py-3 w-10">
                    <button onClick={toggleAll} className="p-0.5 rounded hover:bg-muted" title={allSelected ? "全部取消" : "全選"}>
                      {allSelected ? (
                        <CheckSquare className="w-4 h-4 text-primary" />
                      ) : someSelected ? (
                        <CheckSquare className="w-4 h-4 text-primary/50" />
                      ) : (
                        <Square className="w-4 h-4 text-muted-foreground" />
                      )}
                    </button>
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">日期</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">類別</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">歸屬課程</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">說明</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">金額</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">備註</th>
                  <th className="text-center px-4 py-3 font-medium text-muted-foreground">操作</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((e) => {
                  const isSel = selected.has(e.id);
                  return (
                  <tr key={e.id} className={`border-b border-border/30 hover:bg-muted/20 transition-colors ${isSel ? "bg-indigo-50/50" : ""}`}>
                    <td className="px-3 py-3">
                      <button onClick={() => toggle(e.id)} className="p-0.5 rounded hover:bg-muted">
                        {isSel ? <CheckSquare className="w-4 h-4 text-primary" /> : <Square className="w-4 h-4 text-muted-foreground" />}
                      </button>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatDate(e.date)}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 rounded-lg bg-red-100 text-red-700 text-xs font-medium">
                        {EXPENSE_CATEGORIES[e.category] || e.category}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-lg text-xs font-medium ${e.projectCode ? "bg-indigo-100 text-indigo-700" : "bg-gray-100 text-gray-500"}`}>
                        {projectLabel(e.projectCode)}
                      </span>
                    </td>
                    <td className="px-4 py-3">{e.description}</td>
                    <td className="px-4 py-3 text-right font-bold text-red-600">{formatCurrency(e.amount)}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs max-w-[200px] truncate">{e.note || "-"}</td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => onEdit(e)} className="p-1.5 rounded-lg hover:bg-primary/10 text-primary transition-colors">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => onDelete(e.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500 transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </motion.div>
  );
}

function IncomeTab({
  income,
  onAdd,
  onEdit,
  onDelete,
}: {
  income: IncomeRecord[];
  onAdd: () => void;
  onEdit: (r: IncomeRecord) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">共 {income.length} 筆手動收入記錄（Stripe 自動收入請見總覽）</p>
        <button
          onClick={onAdd}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-green-600 text-white text-sm font-medium hover:bg-green-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          新增收入
        </button>
      </div>

      {income.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <ArrowUpRight className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p>尚無手動收入記錄。Stripe 自動收入已包含在總覽中。</p>
        </div>
      ) : (
        <div className="bg-card rounded-2xl border border-border/50 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 bg-muted/30">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">日期</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">類別</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">說明</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">金額</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">手續費率</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">手續費</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">實收</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">備註</th>
                  <th className="text-center px-4 py-3 font-medium text-muted-foreground">操作</th>
                </tr>
              </thead>
              <tbody>
                {income.map((r) => {
                  const fee = r.amount * ((r.feeRate || 0) / 100);
                  const net = r.amount - fee;
                  return (
                  <tr key={r.id} className="border-b border-border/30 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">{formatDate(r.date)}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 rounded-lg bg-green-100 text-green-700 text-xs font-medium">
                        {INCOME_CATEGORIES[r.category] || r.category}
                      </span>
                    </td>
                    <td className="px-4 py-3">{r.description}</td>
                    <td className="px-4 py-3 text-right font-bold text-green-600">{formatCurrency(r.amount)}</td>
                    <td className="px-4 py-3 text-right text-muted-foreground">{(r.feeRate || 0)}%</td>
                    <td className="px-4 py-3 text-right text-orange-600">{fee > 0 ? `-${formatCurrency(Math.round(fee))}` : "-"}</td>
                    <td className="px-4 py-3 text-right font-bold text-blue-600">{formatCurrency(Math.round(net))}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs max-w-[200px] truncate">{r.note || "-"}</td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => onEdit(r)} className="p-1.5 rounded-lg hover:bg-primary/10 text-primary transition-colors">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => onDelete(r.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500 transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </motion.div>
  );
}

function CoursePnlTab({
  stats,
  pnl,
  allocateShared,
  onToggleAllocate,
  onDrill,
}: {
  stats: CourseStats | null;
  pnl: ProjectPnL | null;
  allocateShared: boolean;
  onToggleAllocate: (v: boolean) => void;
  onDrill: (params: DrillParams, title: string) => void;
}) {
  if (!stats || !pnl) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-900">
        <p className="font-medium mb-1">💡 計算方式說明</p>
        <ul className="space-y-1 text-xs list-disc pl-5">
          <li><strong>訂單數 / 營收</strong>：依訂單的方案代碼（plan code）對應到所屬募資專案分組</li>
          <li><strong>金流手續費</strong>：營收 × 6%（預設費率）</li>
          <li><strong>廣告費</strong>：支出記錄中類別為「廣告費」且歸屬到該課程的金額</li>
          <li><strong>其他直接支出</strong>：歸屬到該課程的其他支出（工具、人事、服務費等）</li>
          <li><strong>公共成本分攤</strong>：未標註課程的支出，依各課程營收比例分攤</li>
          <li><strong>ROAS</strong>：營收 ÷ 廣告費（僅該課程已標註的廣告費，越高越好）</li>
          <li><strong>淨利</strong> = 營收 − 手續費 − 廣告費 − 其他直接支出 − 分攤的公共成本</li>
        </ul>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
          <p className="text-sm text-blue-700 mb-1">總營收</p>
          <p className="text-2xl font-bold text-blue-700">{formatCurrency(Math.round(pnl.totals.revenue))}</p>
          <p className="text-xs text-blue-600 mt-1">{stats.totalOrders} 筆訂單</p>
        </div>
        <div className="p-4 rounded-xl bg-orange-50 border border-orange-200">
          <p className="text-sm text-orange-700 mb-1">金流手續費</p>
          <p className="text-2xl font-bold text-orange-700">{formatCurrency(Math.round(pnl.totals.channelFees))}</p>
        </div>
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
          <p className="text-sm text-amber-700 mb-1">廣告費總計</p>
          <p className="text-2xl font-bold text-amber-700">{formatCurrency(Math.round(pnl.totals.adSpend || 0))}</p>
          <p className="text-xs text-amber-600 mt-1">
            已分課程 {formatCurrency(Math.round(pnl.totals.directAdSpend || 0))}
            {pnl.totals.sharedAdSpend > 0 && ` ・公共 ${formatCurrency(Math.round(pnl.totals.sharedAdSpend))}`}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-red-50 border border-red-200">
          <p className="text-sm text-red-700 mb-1">公共成本</p>
          <p className="text-2xl font-bold text-red-700">{formatCurrency(Math.round(pnl.sharedExpense))}</p>
          <p className="text-xs text-red-600 mt-1">未標註課程的支出</p>
        </div>
        <div className="p-4 rounded-xl bg-violet-50 border border-violet-200">
          <p className="text-sm text-violet-700 mb-1">總淨利</p>
          <p className={`text-2xl font-bold ${pnl.totals.netProfit >= 0 ? "text-emerald-700" : "text-red-700"}`}>
            {formatCurrency(Math.round(pnl.totals.netProfit))}
          </p>
        </div>
      </div>

      <div className="bg-card rounded-2xl border border-border/50 overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-border/50 bg-muted/30 flex items-center justify-between flex-wrap gap-3">
          <h3 className="text-lg font-bold font-display text-foreground flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-primary" />
            各課程損益明細
          </h3>
          <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={allocateShared}
              onChange={(e) => onToggleAllocate(e.target.checked)}
              className="w-4 h-4 accent-primary"
            />
            <span>依營收比例分攤公共成本</span>
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 bg-muted/20">
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">課程</th>
                <th className="text-center px-4 py-3 font-medium text-muted-foreground">訂單數</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">營收</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">手續費</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">廣告費</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">ROAS</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">其他直接支出</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">分攤公共</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">淨利</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">淨利率</th>
              </tr>
            </thead>
            <tbody>
              {pnl.projects.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center text-muted-foreground py-10">
                    尚無資料。請先在募資後台建立方案，並有訂單成立。
                  </td>
                </tr>
              ) : (
                pnl.projects.map((row) => {
                  const margin = row.revenue > 0 ? (row.netProfit / row.revenue) * 100 : 0;
                  const roasColor = row.roas >= 3 ? "text-emerald-600" : row.roas >= 2 ? "text-amber-600" : "text-red-600";
                  return (
                    <tr key={row.project} className="border-b border-border/30 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3 font-medium">{row.label}</td>
                      <td className="px-4 py-3 text-center font-bold">{row.orderCount}</td>
                      <td className="px-4 py-3 text-right font-bold text-green-600">
                        {row.revenue > 0 ? (
                          <button
                            type="button"
                            onClick={() => onDrill({ project: row.project, type: "purchase" }, `${row.label} 課程購買明細`)}
                            className="hover:underline"
                          >
                            {formatCurrency(Math.round(row.revenue))}
                          </button>
                        ) : (
                          formatCurrency(Math.round(row.revenue))
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-orange-600">−{formatCurrency(Math.round(row.channelFees))}</td>
                      <td className="px-4 py-3 text-right text-amber-700 font-medium">
                        {row.adSpend > 0 ? `−${formatCurrency(Math.round(row.adSpend))}` : "—"}
                      </td>
                      <td className={`px-4 py-3 text-right text-sm font-bold ${roasColor}`}>
                        {row.adSpend > 0 ? `${row.roas.toFixed(2)}x` : "—"}
                      </td>
                      <td className="px-4 py-3 text-right text-red-600">{row.otherDirectExpense > 0 ? `−${formatCurrency(Math.round(row.otherDirectExpense))}` : "—"}</td>
                      <td className="px-4 py-3 text-right text-red-500">{row.allocatedShared > 0 ? `−${formatCurrency(Math.round(row.allocatedShared))}` : "—"}</td>
                      <td className={`px-4 py-3 text-right font-bold ${row.netProfit >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                        {formatCurrency(Math.round(row.netProfit))}
                      </td>
                      <td className={`px-4 py-3 text-right text-sm ${margin >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                        {row.revenue > 0 ? `${margin.toFixed(1)}%` : "—"}
                      </td>
                    </tr>
                  );
                })
              )}
              {!pnl.sharedAllocated && pnl.sharedExpense > 0 && (
                <tr className="bg-amber-50/50 border-b border-border/30">
                  <td className="px-4 py-3 font-medium text-amber-800">
                    公共未分攤
                    {allocateShared && pnl.totals.revenue === 0 && (
                      <span className="text-xs text-amber-600 ml-2">（無營收可分攤）</span>
                    )}
                    {pnl.sharedAdSpend > 0 && (
                      <div className="text-xs text-amber-600 mt-0.5">
                        其中廣告 {formatCurrency(Math.round(pnl.sharedAdSpend))}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">—</td>
                  <td className="px-4 py-3 text-right">—</td>
                  <td className="px-4 py-3 text-right">—</td>
                  <td className="px-4 py-3 text-right">—</td>
                  <td className="px-4 py-3 text-right">—</td>
                  <td className="px-4 py-3 text-right">—</td>
                  <td className="px-4 py-3 text-right text-red-600">−{formatCurrency(Math.round(pnl.sharedExpense))}</td>
                  <td className="px-4 py-3 text-right font-bold text-red-700">−{formatCurrency(Math.round(pnl.sharedExpense))}</td>
                  <td className="px-4 py-3 text-right">—</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="bg-muted/40 font-bold border-t-2 border-border">
                <td className="px-4 py-3">合計</td>
                <td className="px-4 py-3 text-center">{stats.totalOrders}</td>
                <td className="px-4 py-3 text-right text-green-700">{formatCurrency(Math.round(pnl.totals.revenue))}</td>
                <td className="px-4 py-3 text-right text-orange-700">−{formatCurrency(Math.round(pnl.totals.channelFees))}</td>
                <td className="px-4 py-3 text-right text-amber-700">−{formatCurrency(Math.round(pnl.totals.directAdSpend || 0))}</td>
                <td className="px-4 py-3 text-right">—</td>
                <td className="px-4 py-3 text-right text-red-700">
                  −{formatCurrency(Math.round((pnl.totals.directExpense || 0) - (pnl.totals.directAdSpend || 0)))}
                </td>
                <td className="px-4 py-3 text-right text-red-600">−{formatCurrency(Math.round(pnl.sharedExpense))}</td>
                <td className={`px-4 py-3 text-right ${pnl.totals.netProfit >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                  {formatCurrency(Math.round(pnl.totals.netProfit))}
                </td>
                <td className="px-4 py-3 text-right">—</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="bg-card rounded-2xl border border-border/50 overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-border/50 bg-muted/30">
          <h3 className="text-lg font-bold font-display text-foreground flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            各課程營收趨勢
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 bg-muted/20">
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">課程</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">近 7 天</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">近 30 天</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">累計</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">平均客單</th>
              </tr>
            </thead>
            <tbody>
              {stats.projects.map((row) => (
                <tr key={row.project} className="border-b border-border/30 hover:bg-muted/20">
                  <td className="px-4 py-3 font-medium">{row.label}</td>
                  <td className="px-4 py-3 text-right">
                    {row.count7d > 0 ? (
                      <>
                        <span className="font-bold text-green-600">{formatCurrency(Math.round(row.revenue7d))}</span>
                        <span className="text-xs text-muted-foreground ml-2">({row.count7d} 筆)</span>
                      </>
                    ) : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {row.count30d > 0 ? (
                      <>
                        <span className="font-bold text-green-600">{formatCurrency(Math.round(row.revenue30d))}</span>
                        <span className="text-xs text-muted-foreground ml-2">({row.count30d} 筆)</span>
                      </>
                    ) : "—"}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-blue-700">
                    {row.revenue > 0 ? (
                      <button
                        type="button"
                        onClick={() => onDrill({ project: row.project, type: "purchase" }, `${row.label} 課程購買明細`)}
                        className="hover:underline"
                      >
                        {formatCurrency(Math.round(row.revenue))}
                      </button>
                    ) : (
                      formatCurrency(Math.round(row.revenue))
                    )}
                  </td>
                  <td className="px-4 py-3 text-right text-muted-foreground">{row.avgOrderValue > 0 ? formatCurrency(Math.round(row.avgOrderValue)) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
}

interface FormField {
  name: string;
  label: string;
  type: "text" | "number" | "date" | "select";
  options?: { value: string; label: string }[];
  defaultValue?: string;
}

function FormModal({
  title,
  onClose,
  onSave,
  saving,
  fields,
}: {
  title: string;
  onClose: () => void;
  onSave: (data: Record<string, string>) => void;
  saving: boolean;
  fields: FormField[];
}) {
  const [values, setValues] = React.useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    fields.forEach((f) => {
      init[f.name] = f.defaultValue || "";
    });
    return init;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(values);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-bold font-display">{title}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {fields.map((f) => (
            <div key={f.name}>
              <label className="block text-sm font-medium text-foreground mb-1.5">{f.label}</label>
              {f.type === "select" ? (
                <select
                  value={values[f.name]}
                  onChange={(e) => setValues((prev) => ({ ...prev, [f.name]: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  {f.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={f.type}
                  value={values[f.name]}
                  onChange={(e) => setValues((prev) => ({ ...prev, [f.name]: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  required={f.name !== "note" && f.name !== "feeRate"}
                />
              )}
            </div>
          ))}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm font-medium hover:bg-muted transition-colors"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {saving ? "儲存中..." : "儲存"}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
