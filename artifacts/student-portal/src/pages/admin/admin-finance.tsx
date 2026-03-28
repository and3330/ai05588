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
  totalNetIncome: number;
  netProfit: number;
  thisMonthExpenses: number;
  thisMonthIncome: number;
  thisMonthFees: number;
  thisMonthNetIncome: number;
  thisMonthProfit: number;
  expenseCount: number;
  incomeCount: number;
  purchaseCount: number;
  orderCount: number;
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

type Tab = "overview" | "expenses" | "income";

export default function AdminFinance() {
  const [tab, setTab] = React.useState<Tab>("overview");
  const [summary, setSummary] = React.useState<Summary | null>(null);
  const [expenses, setExpenses] = React.useState<Expense[]>([]);
  const [income, setIncome] = React.useState<IncomeRecord[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [showExpenseForm, setShowExpenseForm] = React.useState(false);
  const [editingExpense, setEditingExpense] = React.useState<Expense | null>(null);
  const [showIncomeForm, setShowIncomeForm] = React.useState(false);
  const [editingIncome, setEditingIncome] = React.useState<IncomeRecord | null>(null);
  const [saving, setSaving] = React.useState(false);

  const fetchAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, eRes, iRes] = await Promise.all([
        fetch(`${API}/api/admin/finance/summary`, { credentials: "include" }),
        fetch(`${API}/api/admin/finance/expenses`, { credentials: "include" }),
        fetch(`${API}/api/admin/finance/income`, { credentials: "include" }),
      ]);
      if (sRes.ok) setSummary(await sRes.json());
      if (eRes.ok) setExpenses(await eRes.json());
      if (iRes.ok) setIncome(await iRes.json());
    } catch (err) {
      console.error("Failed to fetch finance data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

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

      <div className="flex gap-2 border-b border-border pb-0">
        {(["overview", "expenses", "income"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-5 py-2.5 text-sm font-medium rounded-t-xl border-b-2 transition-all ${
              tab === t
                ? "border-primary text-primary bg-primary/5"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
            }`}
          >
            {t === "overview" ? "總覽" : t === "expenses" ? "支出記錄" : "收入記錄"}
          </button>
        ))}
      </div>

      {tab === "overview" && summary && <OverviewTab summary={summary} />}
      {tab === "expenses" && (
        <ExpensesTab
          expenses={expenses}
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
      </AnimatePresence>
    </div>
  );
}

function OverviewTab({ summary }: { summary: Summary }) {
  const monthProfitColor = summary.thisMonthProfit >= 0 ? "text-green-600" : "text-red-600";

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="總收入（税前）"
          value={formatCurrency(summary.totalIncome)}
          icon={<TrendingUp className="w-5 h-5" />}
          color="green"
          sub={`${summary.purchaseCount + summary.orderCount} 筆 Stripe + ${summary.incomeCount} 筆手動`}
        />
        <StatCard
          label="總手續費"
          value={`-${formatCurrency(Math.round(summary.totalFees))}`}
          icon={<ArrowDownRight className="w-5 h-5" />}
          color="orange"
          sub={`Stripe 6%: ${formatCurrency(Math.round(summary.totalStripeFees))} / 其他: ${formatCurrency(Math.round(summary.totalManualFees))}`}
        />
        <StatCard
          label="實際收入（税後）"
          value={formatCurrency(Math.round(summary.totalNetIncome))}
          icon={<DollarSign className="w-5 h-5" />}
          color="blue"
          sub="扣除手續費後的實際入帳金額"
        />
        <StatCard
          label="淨利潤"
          value={formatCurrency(Math.round(summary.netProfit))}
          icon={<BarChart3 className="w-5 h-5" />}
          color={summary.netProfit >= 0 ? "green" : "red"}
          sub={`實際收入 - 支出 ${formatCurrency(summary.totalExpenses)}`}
        />
      </div>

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
            <p className="text-sm text-orange-700 mb-1">本月手續費</p>
            <p className="text-xl font-bold text-orange-700">-{formatCurrency(Math.round(summary.thisMonthFees))}</p>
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
          <div className="flex items-center justify-between py-2">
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
  onAdd,
  onEdit,
  onDelete,
}: {
  expenses: Expense[];
  onAdd: () => void;
  onEdit: (e: Expense) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">共 {expenses.length} 筆支出記錄</p>
        <button
          onClick={onAdd}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          新增支出
        </button>
      </div>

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
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">日期</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">類別</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">說明</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">金額</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">備註</th>
                  <th className="text-center px-4 py-3 font-medium text-muted-foreground">操作</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((e) => (
                  <tr key={e.id} className="border-b border-border/30 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">{formatDate(e.date)}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 rounded-lg bg-red-100 text-red-700 text-xs font-medium">
                        {EXPENSE_CATEGORIES[e.category] || e.category}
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
                ))}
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
