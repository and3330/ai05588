import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, FileCheck, Search, Filter, Eye, ChevronDown, ChevronUp } from "lucide-react";

interface AssignmentRow {
  id: number;
  userId: number;
  lessonId: number;
  currentWork: string;
  targetAudience: string;
  painPoint: string;
  monetization: string;
  aiSkillScore: number;
  systemScore: number;
  passiveIncomeScore: number;
  status: string;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  userName: string | null;
  userEmail: string | null;
  lessonTitle: string | null;
  lessonNumber: number | null;
}

export default function AdminAssignments() {
  const { data: user } = useGetMe();
  const [assignments, setAssignments] = React.useState<AssignmentRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [expandedId, setExpandedId] = React.useState<number | null>(null);

  React.useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}api/admin/assignments`, { credentials: "include" });
        if (res.ok) setAssignments(await res.json());
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (user?.role !== "admin") {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  const filteredAssignments = assignments.filter((a) => {
    const matchSearch =
      !search ||
      a.userName?.toLowerCase().includes(search.toLowerCase()) ||
      a.userEmail?.toLowerCase().includes(search.toLowerCase()) ||
      a.lessonTitle?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || a.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const submittedCount = assignments.filter((a) => a.status === "submitted").length;

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link href="/admin/lessons">
          <span className="p-2 rounded-xl hover:bg-muted transition-colors cursor-pointer">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </span>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground">作業審核</h1>
          <p className="text-sm text-muted-foreground mt-1">查看所有學員提交的作業</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-50 border border-green-200">
            <FileCheck className="w-5 h-5 text-green-600" />
            <span className="font-bold text-green-700">{submittedCount} 已提交</span>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-muted border border-border">
            <span className="font-bold text-muted-foreground">{assignments.length} 總計</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋學員名稱、課程..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="all">全部狀態</option>
            <option value="submitted">已提交</option>
            <option value="draft">草稿</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : filteredAssignments.length === 0 ? (
        <div className="text-center py-20">
          <FileCheck className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-muted-foreground">目前沒有作業資料</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredAssignments.map((a) => (
            <div key={a.id} className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
              <button
                onClick={() => setExpandedId(expandedId === a.id ? null : a.id)}
                className="w-full flex items-center gap-4 px-5 py-4 hover:bg-muted/20 transition-colors text-left"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-foreground">{a.userName || "未知學員"}</span>
                    <span className="text-xs text-muted-foreground">{a.userEmail}</span>
                  </div>
                  <div className="text-sm text-muted-foreground mt-1">
                    第 {a.lessonNumber} 課：{a.lessonTitle || "—"}
                  </div>
                </div>
                <span className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                  a.status === "submitted" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"
                }`}>
                  {a.status === "submitted" ? "已提交" : "草稿"}
                </span>
                <span className="text-xs text-muted-foreground">
                  {a.submittedAt
                    ? new Date(a.submittedAt).toLocaleString("zh-TW")
                    : new Date(a.updatedAt).toLocaleString("zh-TW")}
                </span>
                {expandedId === a.id ? (
                  <ChevronUp className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                )}
              </button>

              {expandedId === a.id && (
                <div className="px-5 pb-5 border-t border-border/50">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">目前工作</label>
                        <p className="mt-1 text-sm text-foreground bg-muted/30 rounded-lg p-3">{a.currentWork || "（未填寫）"}</p>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">目標受眾</label>
                        <p className="mt-1 text-sm text-foreground bg-muted/30 rounded-lg p-3">{a.targetAudience || "（未填寫）"}</p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">痛點分析</label>
                        <p className="mt-1 text-sm text-foreground bg-muted/30 rounded-lg p-3">{a.painPoint || "（未填寫）"}</p>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">變現方式</label>
                        <p className="mt-1 text-sm text-foreground bg-muted/30 rounded-lg p-3">{a.monetization || "（未填寫）"}</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-4 mt-4 pt-4 border-t border-border/30">
                    <div className="flex-1 text-center p-3 rounded-xl bg-blue-50 border border-blue-100">
                      <div className="text-2xl font-bold text-blue-600">{a.aiSkillScore}</div>
                      <div className="text-xs text-blue-500 mt-1">AI 技能分</div>
                    </div>
                    <div className="flex-1 text-center p-3 rounded-xl bg-purple-50 border border-purple-100">
                      <div className="text-2xl font-bold text-purple-600">{a.systemScore}</div>
                      <div className="text-xs text-purple-500 mt-1">系統化分</div>
                    </div>
                    <div className="flex-1 text-center p-3 rounded-xl bg-green-50 border border-green-100">
                      <div className="text-2xl font-bold text-green-600">{a.passiveIncomeScore}</div>
                      <div className="text-xs text-green-500 mt-1">被動收入分</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
