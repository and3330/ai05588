import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Building2, Search, Eye, EyeOff } from "lucide-react";

interface SubsidyApplication {
  id: number;
  userId: number;
  taxId: string;
  companyName: string | null;
  category: string;
  smebizPassword: string;
  smebizPasswordDecryptable: boolean;
  status: string;
  note: string | null;
  createdAt: string;
  updatedAt?: string;
  userName: string | null;
  userEmail: string | null;
}

const statusOrder = ["submitted", "processing", "completed", "cancelled"] as const;

const statusLabels: Record<string, string> = {
  submitted: "已送出",
  processing: "處理中",
  completed: "已完成",
  cancelled: "已取消",
};

const statusColors: Record<string, string> = {
  submitted: "bg-amber-100 text-amber-700",
  processing: "bg-blue-100 text-blue-700",
  completed: "bg-green-100 text-green-700",
  cancelled: "bg-gray-100 text-gray-600",
};

export default function AdminSubsidy() {
  const { data: user } = useGetMe();
  const [rows, setRows] = React.useState<SubsidyApplication[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [revealed, setRevealed] = React.useState<Record<number, boolean>>({});
  const [savingId, setSavingId] = React.useState<number | null>(null);
  const [noteDrafts, setNoteDrafts] = React.useState<Record<number, string>>({});

  React.useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/admin/subsidy-applications", { credentials: "include" });
        if (res.ok) {
          setRows(await res.json());
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function patchApplication(id: number, payload: { status?: string; note?: string | null }) {
    setSavingId(id);
    try {
      const res = await fetch(`/api/admin/subsidy-applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.message || (res.status === 401 ? "登入已過期，請重新登入" : "更新失敗"));
        return;
      }
      const updated = await res.json();
      setRows((prev) =>
        prev.map((r) =>
          r.id === id
            ? { ...r, status: updated.status, note: updated.note, updatedAt: updated.updatedAt }
            : r,
        ),
      );
    } catch (err) {
      console.error(err);
      alert("更新失敗，請稍後再試");
    } finally {
      setSavingId(null);
    }
  }

  function handleStatusChange(row: SubsidyApplication, status: string) {
    if (status === row.status) return;
    patchApplication(row.id, { status });
  }

  function handleNoteSave(row: SubsidyApplication) {
    const draft = noteDrafts[row.id] ?? row.note ?? "";
    if (draft === (row.note ?? "")) return;
    patchApplication(row.id, { note: draft });
  }

  if (user?.role !== "admin" && user?.role !== "sub_admin") {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  const filtered = rows.filter((r) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      r.taxId.includes(q) ||
      r.companyName?.toLowerCase().includes(q) ||
      r.userName?.toLowerCase().includes(q) ||
      r.userEmail?.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        {user?.role === "admin" && (
          <Link href="/admin/courses" aria-label="返回課程中心">
            <span className="p-2 rounded-xl hover:bg-muted transition-colors cursor-pointer">
              <ArrowLeft className="w-5 h-5 text-muted-foreground" />
            </span>
          </Link>
        )}
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground">補助申辦管理</h1>
          <p className="text-sm text-muted-foreground mt-1">
            學員送出的補助申辦資料，供小幫手後續跟進與核銷
          </p>
        </div>
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-primary/5 border border-primary/10">
          <Building2 className="w-4 h-4 text-primary" />
          <span className="font-bold text-primary text-sm">{rows.length} 筆</span>
        </div>
      </div>

      <div className="relative flex-1 mb-6 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜尋統編 / 公司 / 學員 / Email..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <Building2 className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-muted-foreground">目前沒有補助申辦資料</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-4 py-3 font-semibold">統一編號</th>
                <th className="text-left px-4 py-3 font-semibold">公司名稱</th>
                <th className="text-left px-4 py-3 font-semibold">行業別</th>
                <th className="text-left px-4 py-3 font-semibold">smebiz 密碼</th>
                <th className="text-left px-4 py-3 font-semibold">學員</th>
                <th className="text-center px-4 py-3 font-semibold">狀態</th>
                <th className="text-left px-4 py-3 font-semibold">備註</th>
                <th className="text-left px-4 py-3 font-semibold">送出時間</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3 font-mono font-medium text-foreground">{r.taxId}</td>
                  <td className="px-4 py-3 text-foreground">{r.companyName || "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{r.category || "—"}</td>
                  <td className="px-4 py-3">
                    {!r.smebizPasswordDecryptable ? (
                      <span className="text-xs text-red-500">無法解密</span>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-foreground">
                          {revealed[r.id] ? r.smebizPassword : "••••••••"}
                        </span>
                        <button
                          onClick={() =>
                            setRevealed((s) => ({ ...s, [r.id]: !s[r.id] }))
                          }
                          className="p-1 rounded-lg hover:bg-muted transition-colors text-muted-foreground"
                          title={revealed[r.id] ? "隱藏" : "顯示"}
                        >
                          {revealed[r.id] ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-foreground">{r.userName || "—"}</div>
                    <div className="text-xs text-muted-foreground">{r.userEmail}</div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <select
                        value={r.status}
                        disabled={savingId === r.id}
                        onChange={(e) => handleStatusChange(r, e.target.value)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border-0 focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer disabled:opacity-50 ${
                          statusColors[r.status] || "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {statusOrder.map((s) => (
                          <option key={s} value={s}>
                            {statusLabels[s]}
                          </option>
                        ))}
                      </select>
                      {savingId === r.id && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-start gap-2">
                      <textarea
                        value={noteDrafts[r.id] ?? r.note ?? ""}
                        disabled={savingId === r.id}
                        onChange={(e) =>
                          setNoteDrafts((s) => ({ ...s, [r.id]: e.target.value }))
                        }
                        onBlur={() => handleNoteSave(r)}
                        rows={1}
                        placeholder="新增備註..."
                        className="w-44 min-h-[2.25rem] resize-y rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-50"
                      />
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs whitespace-nowrap">
                    <div>{new Date(r.createdAt).toLocaleString("zh-TW")}</div>
                    {r.updatedAt && r.updatedAt !== r.createdAt && (
                      <div className="text-[10px] text-muted-foreground/70 mt-0.5">
                        更新：{new Date(r.updatedAt).toLocaleString("zh-TW")}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
