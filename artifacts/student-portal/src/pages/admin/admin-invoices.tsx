import React from "react";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Search, Plus, Upload, Trash2, FileText, Receipt, X, Download } from "lucide-react";
import { Link } from "wouter";

interface Invoice {
  id: number;
  invoiceNo: string;
  invoiceDate: string | null;
  randomNumber: string | null;
  buyerName: string | null;
  buyerEmail: string | null;
  buyerIdentifier: string | null;
  itemName: string;
  amount: number;
  currency: string;
  source: "ecpay" | "manual";
  purchaseId: number | null;
  note: string | null;
  createdAt: string;
}

function AddInvoiceModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [invoiceNo, setInvoiceNo] = React.useState("");
  const [invoiceDate, setInvoiceDate] = React.useState("");
  const [buyerName, setBuyerName] = React.useState("");
  const [buyerEmail, setBuyerEmail] = React.useState("");
  const [buyerIdentifier, setBuyerIdentifier] = React.useState("");
  const [itemName, setItemName] = React.useState("AI創業家課程");
  const [amount, setAmount] = React.useState("");
  const [note, setNote] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ invoiceNo, invoiceDate, buyerName, buyerEmail, buyerIdentifier, itemName, amount: Number(amount), note }),
      });
      if (res.ok) {
        onSaved();
        onClose();
      }
    } catch { /* ignore */ } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 relative" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        <h3 className="text-lg font-bold mb-4 flex items-center gap-2"><Plus className="w-5 h-5 text-primary" />新增發票紀錄</h3>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">發票號碼 *</label>
              <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} required className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm" placeholder="AA-12345678" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">發票日期</label>
              <input value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm" placeholder="2025-04-08" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">買受人</label>
              <input value={buyerName} onChange={(e) => setBuyerName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <input value={buyerEmail} onChange={(e) => setBuyerEmail(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">統編</label>
              <input value={buyerIdentifier} onChange={(e) => setBuyerIdentifier(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">金額 (NTD) *</label>
              <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} required className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">商品名稱 *</label>
            <input value={itemName} onChange={(e) => setItemName(e.target.value)} required className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">備註</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm" />
          </div>
          <button type="submit" disabled={saving} className="w-full py-2.5 bg-primary text-white rounded-xl font-bold hover:bg-primary/90 disabled:opacity-50">
            {saving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : "新增"}
          </button>
        </form>
      </div>
    </div>
  );
}

function ImportModal({ onClose, onImported }: { onClose: () => void; onImported: (count: number) => void }) {
  const [jsonText, setJsonText] = React.useState("");
  const [importing, setImporting] = React.useState(false);
  const [error, setError] = React.useState("");
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      if (file.name.endsWith(".csv")) {
        try {
          const lines = text.split("\n").filter((l) => l.trim());
          if (lines.length < 2) { setError("CSV 至少需要標題行和一行資料"); return; }
          const headers = lines[0].split(",").map((h) => h.trim().replace(/^"/, "").replace(/"$/, ""));
          const rows = lines.slice(1).map((line) => {
            const vals = line.split(",").map((v) => v.trim().replace(/^"/, "").replace(/"$/, ""));
            const obj: Record<string, string> = {};
            headers.forEach((h, i) => { obj[h] = vals[i] || ""; });
            return obj;
          });
          setJsonText(JSON.stringify(rows, null, 2));
          setError("");
        } catch { setError("CSV 格式解析失敗"); }
      } else {
        setJsonText(text);
        setError("");
      }
    };
    reader.readAsText(file);
  }

  async function handleImport() {
    setImporting(true);
    setError("");
    try {
      const parsed = JSON.parse(jsonText);
      const invoices = Array.isArray(parsed) ? parsed : [parsed];
      const res = await fetch("/api/admin/invoices/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ invoices }),
      });
      const data = await res.json();
      if (res.ok) {
        onImported(data.imported);
        onClose();
      } else {
        setError(data.message || "匯入失敗");
      }
    } catch {
      setError("JSON 格式錯誤，請確認格式");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl p-6 relative" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        <h3 className="text-lg font-bold mb-4 flex items-center gap-2"><Upload className="w-5 h-5 text-primary" />批量匯入發票</h3>

        <div className="space-y-4">
          <div>
            <p className="text-sm text-gray-500 mb-2">上傳 CSV 或 JSON 檔案，或直接在下方貼上 JSON 資料</p>
            <input ref={fileInputRef} type="file" accept=".csv,.json" onChange={handleFileUpload} className="hidden" />
            <button onClick={() => fileInputRef.current?.click()} className="px-4 py-2 border border-gray-200 rounded-lg text-sm hover:bg-gray-50 flex items-center gap-2">
              <Upload className="w-4 h-4" />選擇檔案 (.csv / .json)
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">JSON 資料</label>
            <textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              rows={10}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs font-mono"
              placeholder={`[\n  {\n    "invoiceNo": "AA-12345678",\n    "invoiceDate": "2025-04-08",\n    "buyerName": "王小明",\n    "buyerEmail": "test@test.com",\n    "itemName": "AI創業家課程",\n    "amount": 6888\n  }\n]`}
            />
          </div>

          <div className="bg-blue-50 rounded-lg p-3 text-xs text-blue-700">
            <p className="font-bold mb-1">支援的欄位名稱（中英文皆可）：</p>
            <p>invoiceNo / 發票號碼, invoiceDate / 發票日期, buyerName / 買受人, buyerEmail / Email, buyerIdentifier / 統編, itemName / 品名 / 商品名稱, amount / 金額, note / 備註</p>
          </div>

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <button onClick={handleImport} disabled={importing || !jsonText.trim()} className="w-full py-2.5 bg-primary text-white rounded-xl font-bold hover:bg-primary/90 disabled:opacity-50">
            {importing ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : "確認匯入"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminInvoices() {
  const { data: me } = useGetMe();
  const [invoices, setInvoices] = React.useState<Invoice[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [sourceFilter, setSourceFilter] = React.useState<"all" | "ecpay" | "manual">("all");
  const [showAddModal, setShowAddModal] = React.useState(false);
  const [showImportModal, setShowImportModal] = React.useState(false);
  const [toast, setToast] = React.useState("");

  async function fetchInvoices() {
    try {
      const res = await fetch("/api/admin/invoices", { credentials: "include" });
      const data = await res.json();
      setInvoices(data.invoices || []);
    } catch { /* ignore */ } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => { fetchInvoices(); }, []);

  async function handleDelete(id: number) {
    if (!confirm("確定要刪除此發票紀錄？")) return;
    try {
      await fetch(`/api/admin/invoices/${id}`, { method: "DELETE", credentials: "include" });
      fetchInvoices();
    } catch { /* ignore */ }
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  }

  function handleExportCSV() {
    const rows = filteredInvoices;
    const headers = ["發票號碼", "發票日期", "買受人", "Email", "統編", "商品名稱", "金額", "幣別", "來源", "關聯訂單", "備註", "建立時間"];
    const csvRows = [headers.join(",")];
    rows.forEach((inv) => {
      csvRows.push([
        inv.invoiceNo,
        inv.invoiceDate || "",
        inv.buyerName || "",
        inv.buyerEmail || "",
        inv.buyerIdentifier || "",
        inv.itemName,
        inv.amount,
        inv.currency,
        inv.source === "ecpay" ? "綠界" : "手動",
        inv.purchaseId ? `PUR-${String(inv.purchaseId).padStart(6, "0")}` : "",
        inv.note || "",
        new Date(inv.createdAt).toLocaleString("zh-TW"),
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));
    });
    const blob = new Blob(["\uFEFF" + csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `invoices_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const filteredInvoices = invoices.filter((inv) => {
    if (sourceFilter !== "all" && inv.source !== sourceFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        inv.invoiceNo.toLowerCase().includes(q) ||
        (inv.buyerName || "").toLowerCase().includes(q) ||
        (inv.buyerEmail || "").toLowerCase().includes(q) ||
        (inv.buyerIdentifier || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalAmount = filteredInvoices.reduce((sum, inv) => sum + inv.amount, 0);
  const ecpayCount = invoices.filter((i) => i.source === "ecpay").length;
  const manualCount = invoices.filter((i) => i.source === "manual").length;

  const isAdmin = me?.role === "admin";

  if (!me?.role || (me.role !== "admin" && me.role !== "sub_admin")) {
    return <div className="p-8 text-center text-gray-500">無權限</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/admin/orders">
            <button className="p-2 hover:bg-gray-100 rounded-xl transition-colors"><ArrowLeft className="w-5 h-5" /></button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">發票管理</h1>
            <p className="text-sm text-gray-500">追蹤與管理所有發票開立紀錄</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleExportCSV} className="px-3 py-2 border border-gray-200 rounded-xl text-sm hover:bg-gray-50 flex items-center gap-1.5">
            <Download className="w-4 h-4" />匯出 CSV
          </button>
          {isAdmin && (
            <>
              <button onClick={() => setShowImportModal(true)} className="px-3 py-2 border border-gray-200 rounded-xl text-sm hover:bg-gray-50 flex items-center gap-1.5">
                <Upload className="w-4 h-4" />匯入
              </button>
              <button onClick={() => setShowAddModal(true)} className="px-3 py-2 bg-primary text-white rounded-xl text-sm hover:bg-primary/90 flex items-center gap-1.5">
                <Plus className="w-4 h-4" />新增發票
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center"><Receipt className="w-5 h-5 text-blue-600" /></div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{invoices.length}</p>
              <p className="text-xs text-gray-500">總發票數</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center"><FileText className="w-5 h-5 text-green-600" /></div>
            <div>
              <p className="text-2xl font-bold text-gray-900">NT$ {totalAmount.toLocaleString()}</p>
              <p className="text-xs text-gray-500">篩選結果總金額</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center"><FileText className="w-5 h-5 text-purple-600" /></div>
            <div>
              <p className="text-sm font-bold text-gray-900">綠界 {ecpayCount} 筆 / 手動 {manualCount} 筆</p>
              <p className="text-xs text-gray-500">來源分佈</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋發票號碼、買受人、Email、統編..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-200 text-sm"
          />
        </div>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as "all" | "ecpay" | "manual")}
          className="px-3 py-2.5 rounded-xl border border-gray-200 text-sm"
        >
          <option value="all">全部來源</option>
          <option value="ecpay">綠界開立</option>
          <option value="manual">手動匯入</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : filteredInvoices.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <Receipt className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">尚無發票紀錄</p>
          <p className="text-sm mt-1">可透過開立發票或手動匯入新增</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 text-gray-500 text-xs">
                  <th className="px-4 py-3 text-left font-medium">發票號碼</th>
                  <th className="px-4 py-3 text-left font-medium">日期</th>
                  <th className="px-4 py-3 text-left font-medium">買受人</th>
                  <th className="px-4 py-3 text-left font-medium">商品</th>
                  <th className="px-4 py-3 text-right font-medium">金額</th>
                  <th className="px-4 py-3 text-center font-medium">來源</th>
                  <th className="px-4 py-3 text-left font-medium">關聯訂單</th>
                  <th className="px-4 py-3 text-center font-medium">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-gray-50/50">
                    <td className="px-4 py-3 font-mono font-bold text-primary">{inv.invoiceNo}</td>
                    <td className="px-4 py-3 text-gray-500">{inv.invoiceDate || "-"}</td>
                    <td className="px-4 py-3">
                      <div>
                        <p className="font-medium text-gray-800">{inv.buyerName || "-"}</p>
                        {inv.buyerEmail && <p className="text-xs text-gray-400">{inv.buyerEmail}</p>}
                        {inv.buyerIdentifier && <p className="text-xs text-blue-500">統編: {inv.buyerIdentifier}</p>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{inv.itemName}</td>
                    <td className="px-4 py-3 text-right font-bold text-gray-800">NT$ {inv.amount.toLocaleString()}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${inv.source === "ecpay" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                        {inv.source === "ecpay" ? "綠界" : "手動"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {inv.purchaseId ? (
                        <Link href="/admin/orders">
                          <span className="text-primary hover:underline cursor-pointer">PUR-{String(inv.purchaseId).padStart(6, "0")}</span>
                        </Link>
                      ) : (
                        <span className="text-gray-300">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {isAdmin && (
                        <button onClick={() => handleDelete(inv.id)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="刪除">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showAddModal && <AddInvoiceModal onClose={() => setShowAddModal(false)} onSaved={() => { fetchInvoices(); showToast("發票已新增"); }} />}
      {showImportModal && <ImportModal onClose={() => setShowImportModal(false)} onImported={(n) => { fetchInvoices(); showToast(`成功匯入 ${n} 筆發票`); }} />}
      {toast && (
        <div className="fixed bottom-6 right-6 bg-green-600 text-white px-5 py-3 rounded-xl shadow-lg text-sm font-medium z-50 animate-in fade-in slide-in-from-bottom-4">
          {toast}
        </div>
      )}
    </div>
  );
}
