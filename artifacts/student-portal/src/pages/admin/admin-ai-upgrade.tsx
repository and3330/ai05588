import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import {
  ArrowLeft,
  Loader2,
  Sparkles,
  Search,
  Calendar,
  X,
  Eye,
  Copy,
  Check,
  Trash2,
} from "lucide-react";

interface AnalysisSection {
  id: string;
  title: string;
  description: string;
  benefits: string[];
}
interface ExecutionStep {
  step: number;
  title: string;
  description: string;
}
interface AnalysisResult {
  industryName?: string;
  headline?: string;
  opening?: string;
  summary?: string;
  sections?: AnalysisSection[];
  executionSteps?: ExecutionStep[];
  bigPicture?: string;
  andyReference?: string;
  revenueBlueprint?: any;
  costComparison?: any;
  cta?: string;
}

interface Submission {
  id: number;
  industry: string;
  result: AnalysisResult;
  userId: number | null;
  ipAddress: string | null;
  createdAt: string;
}

function resultToText(industry: string, r: AnalysisResult): string {
  const lines: string[] = [];
  lines.push(`【學員輸入】${industry}`);
  lines.push("");
  if (r.industryName) lines.push(`產業：${r.industryName}`);
  if (r.headline) lines.push(`標語：${r.headline}`);
  if (r.opening) lines.push(`\n開場：${r.opening}`);
  if (r.summary) lines.push(`\n總結：${r.summary}`);
  if (Array.isArray(r.sections) && r.sections.length) {
    lines.push("\n── 轉型方案 ──");
    r.sections.forEach((s) => {
      lines.push(`\n● ${s.title}`);
      if (s.description) lines.push(s.description);
      (s.benefits || []).forEach((b) => lines.push(`  - ${b}`));
    });
  }
  if (Array.isArray(r.executionSteps) && r.executionSteps.length) {
    lines.push("\n── 執行步驟 ──");
    r.executionSteps.forEach((st) => lines.push(`${st.step}. ${st.title}：${st.description}`));
  }
  if (r.bigPicture) lines.push(`\n做完之後的全貌：${r.bigPicture}`);
  if (r.andyReference) lines.push(`\n小安老師：${r.andyReference}`);
  if (r.cta) lines.push(`\nCTA：${r.cta}`);
  return lines.join("\n");
}

export default function AdminAiUpgrade() {
  const { data: user } = useGetMe();
  const [items, setItems] = React.useState<Submission[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [activeSearch, setActiveSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [total, setTotal] = React.useState(0);
  const [selected, setSelected] = React.useState<Submission | null>(null);
  const [copiedId, setCopiedId] = React.useState<number | null>(null);
  const [deletingId, setDeletingId] = React.useState<number | null>(null);

  const fetchItems = async (p = 1, search = activeSearch) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(p), pageSize: "100" });
      if (search) qs.set("search", search);
      const r = await fetch(`/api/admin/ai-upgrade-submissions?${qs.toString()}`, { credentials: "include" });
      if (r.ok) {
        const data = await r.json();
        setItems((prev) => (p === 1 ? data.submissions : [...prev, ...data.submissions]));
        setTotal(data.total);
        setTotalPages(data.totalPages);
        setPage(data.page);
      }
    } catch {}
    setLoading(false);
  };

  React.useEffect(() => {
    fetchItems(1, "");
  }, []);

  const runSearch = () => {
    setActiveSearch(searchTerm.trim());
    fetchItems(1, searchTerm.trim());
  };

  const clearSearch = () => {
    setSearchTerm("");
    setActiveSearch("");
    fetchItems(1, "");
  };

  const copyResult = async (s: Submission) => {
    try {
      await navigator.clipboard.writeText(resultToText(s.industry, s.result));
      setCopiedId(s.id);
      setTimeout(() => setCopiedId((c) => (c === s.id ? null : c)), 2000);
    } catch {}
  };

  const deleteItem = async (id: number) => {
    if (!confirm("確定要刪除這筆紀錄嗎？此動作無法復原。")) return;
    setDeletingId(id);
    try {
      const r = await fetch(`/api/admin/ai-upgrade-submissions/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (r.ok) {
        setItems((prev) => prev.filter((x) => x.id !== id));
        setTotal((t) => Math.max(0, t - 1));
        if (selected?.id === id) setSelected(null);
      } else {
        const data = await r.json().catch(() => ({}));
        alert(data.message || "刪除失敗");
      }
    } catch {
      alert("刪除失敗，請稍後再試");
    }
    setDeletingId(null);
  };

  if (user?.role !== "admin" && user?.role !== "sub_admin") {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/admin/users">
          <button className="p-2 rounded-lg hover:bg-muted transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-primary" />
            AI 升級計畫紀錄
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            學員在「AI 產業升級」頁面輸入的內容與 AI 生成結果，可直接查看、複製重用，不需重新生成。
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-border shadow-sm p-4 mb-6">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium text-muted-foreground">總紀錄數</span>
          <span className="text-2xl font-bold text-foreground ml-auto">{total}</span>
        </div>
      </div>

      <div className="flex gap-3 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && runSearch()}
            placeholder="搜尋產業 / 輸入內容關鍵字..."
            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <button
          onClick={runSearch}
          className="px-4 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary/90"
        >
          搜尋
        </button>
        {activeSearch && (
          <button
            onClick={clearSearch}
            className="flex items-center gap-1 px-3 py-2 border rounded-lg text-sm text-muted-foreground hover:bg-muted"
          >
            <X className="w-3.5 h-3.5" />
            清除
          </button>
        )}
      </div>

      {loading && items.length === 0 ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <Sparkles className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-lg mb-1">{activeSearch ? "找不到符合條件的紀錄" : "尚無紀錄"}</p>
          {!activeSearch && <p className="text-sm">學員使用「AI 產業升級」後會自動記錄在此</p>}
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground mb-2">
            共 {total} 筆紀錄{activeSearch ? `（搜尋：${activeSearch}）` : ""}
          </p>
          <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground whitespace-nowrap">時間</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">學員輸入內容</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">AI 產業名稱</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((s) => (
                    <tr key={s.id} className="border-b last:border-0 hover:bg-muted/20 align-top">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Calendar className="w-3 h-3" />
                          {new Date(s.createdAt).toLocaleString("zh-TW")}
                        </div>
                      </td>
                      <td className="px-4 py-3 max-w-md">
                        <p className="text-foreground line-clamp-2 break-words">{s.industry}</p>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{s.result?.industryName || "—"}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setSelected(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs text-foreground hover:bg-muted"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            查看
                          </button>
                          <button
                            onClick={() => copyResult(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs text-foreground hover:bg-muted"
                          >
                            {copiedId === s.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-green-600" />
                                已複製
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                複製
                              </>
                            )}
                          </button>
                          {user?.role === "admin" && (
                            <button
                              onClick={() => deleteItem(s.id)}
                              disabled={deletingId === s.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
                            >
                              {deletingId === s.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {page < totalPages && (
            <div className="text-center mt-4">
              <button
                onClick={() => fetchItems(page + 1)}
                className="px-4 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary/90"
              >
                載入更多（第 {page + 1}/{totalPages} 頁）
              </button>
            </div>
          )}
        </>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <h2 className="text-lg font-bold text-foreground truncate">
                  {selected.result?.industryName || "AI 升級計畫紀錄"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {new Date(selected.createdAt).toLocaleString("zh-TW")}
                  {selected.ipAddress ? ` · IP ${selected.ipAddress}` : ""}
                </p>
              </div>
              <button
                onClick={() => copyResult(selected)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-white text-sm hover:bg-primary/90"
              >
                {copiedId === selected.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedId === selected.id ? "已複製" : "複製全部"}
              </button>
              <button onClick={() => setSelected(null)} className="p-2 rounded-lg hover:bg-muted">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-5 text-sm">
              <div className="bg-muted/40 rounded-xl p-4">
                <p className="text-xs font-semibold text-primary mb-1">學員輸入內容</p>
                <p className="text-foreground whitespace-pre-wrap break-words">{selected.industry}</p>
              </div>

              {selected.result?.headline && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">標語</p>
                  <p className="text-foreground font-bold">{selected.result.headline}</p>
                </div>
              )}
              {selected.result?.opening && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">開場</p>
                  <p className="text-foreground whitespace-pre-wrap">{selected.result.opening}</p>
                </div>
              )}
              {selected.result?.summary && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">總結</p>
                  <p className="text-foreground whitespace-pre-wrap">{selected.result.summary}</p>
                </div>
              )}

              {Array.isArray(selected.result?.sections) && selected.result.sections.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-2">轉型方案</p>
                  <div className="space-y-3">
                    {selected.result.sections.map((sec, i) => (
                      <div key={i} className="border rounded-xl p-3">
                        <p className="font-bold text-foreground mb-1">{sec.title}</p>
                        {sec.description && (
                          <p className="text-muted-foreground mb-2 whitespace-pre-wrap">{sec.description}</p>
                        )}
                        <ul className="space-y-1">
                          {(sec.benefits || []).map((b, j) => (
                            <li key={j} className="flex items-start gap-1.5">
                              <Check className="w-3.5 h-3.5 text-green-500 mt-0.5 shrink-0" />
                              <span className="text-foreground">{b}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(selected.result?.executionSteps) && selected.result.executionSteps.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-2">執行步驟</p>
                  <ol className="space-y-2">
                    {selected.result.executionSteps.map((st, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center font-bold text-xs shrink-0">
                          {st.step}
                        </span>
                        <div>
                          <p className="font-semibold text-foreground">{st.title}</p>
                          <p className="text-muted-foreground whitespace-pre-wrap">{st.description}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {selected.result?.bigPicture && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">做完之後的全貌</p>
                  <p className="text-foreground whitespace-pre-wrap">{selected.result.bigPicture}</p>
                </div>
              )}
              {selected.result?.andyReference && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">小安老師</p>
                  <p className="text-foreground whitespace-pre-wrap">{selected.result.andyReference}</p>
                </div>
              )}
              {selected.result?.cta && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">CTA</p>
                  <p className="text-foreground whitespace-pre-wrap">{selected.result.cta}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
