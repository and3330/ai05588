import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import {
  ArrowLeft,
  Loader2,
  Sparkles,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  FileEdit,
  ChevronDown,
  ChevronUp,
  Trash2,
} from "lucide-react";

interface SharedToolAdmin {
  id: number;
  name: string;
  description: string;
  systemPrompt: string;
  fields: Array<{ name: string; label: string; placeholder: string }>;
  pricePerUse: number;
  status: "draft" | "pending" | "approved" | "rejected";
  rejectionReason: string | null;
  usageCount: number;
  creatorId: number;
  creatorName: string | null;
  creatorEmail: string | null;
  createdAt: string;
  updatedAt: string;
}

const statusConfig: Record<string, { label: string; color: string }> = {
  draft: { label: "草稿", color: "bg-gray-100 text-gray-600" },
  pending: { label: "待審核", color: "bg-yellow-100 text-yellow-700" },
  approved: { label: "已上架", color: "bg-green-100 text-green-700" },
  rejected: { label: "已退回", color: "bg-red-100 text-red-700" },
};

export default function AdminSharedTools() {
  const { data: user } = useGetMe();
  const [tools, setTools] = React.useState<SharedToolAdmin[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [expandedId, setExpandedId] = React.useState<number | null>(null);
  const [rejectReason, setRejectReason] = React.useState("");
  const [processingId, setProcessingId] = React.useState<number | null>(null);

  const fetchTools = React.useCallback(async () => {
    try {
      const res = await fetch("/api/admin/shared-tools", { credentials: "include" });
      if (res.ok) setTools(await res.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchTools();
  }, [fetchTools]);

  if (user?.role !== "admin") {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  const handleDelete = async (id: number) => {
    if (!confirm("確定要刪除此助手嗎？此操作無法復原。")) return;
    setProcessingId(id);
    try {
      const res = await fetch(`/api/admin/shared-tools/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) fetchTools();
    } catch (err) {
      console.error(err);
    } finally {
      setProcessingId(null);
    }
  };

  const filtered = tools.filter((t) => filter === "all" || t.status === filter);

  const handleApprove = async (id: number) => {
    if (!confirm("確定要核准此助手嗎？")) return;
    setProcessingId(id);
    try {
      const res = await fetch(`/api/admin/shared-tools/${id}/approve`, {
        method: "POST",
        credentials: "include",
      });
      if (res.ok) fetchTools();
    } catch (err) {
      console.error(err);
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (id: number) => {
    if (!rejectReason.trim()) {
      alert("請填寫退回原因");
      return;
    }
    setProcessingId(id);
    try {
      const res = await fetch(`/api/admin/shared-tools/${id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ reason: rejectReason }),
      });
      if (res.ok) {
        setRejectReason("");
        fetchTools();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link href="/admin/all-tools" aria-label="返回 AI 工具中心">
          <span className="p-2 rounded-xl hover:bg-muted transition-colors cursor-pointer">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </span>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground">助手審核</h1>
          <p className="text-sm text-muted-foreground mt-1">審核學員提交的 AI 助手</p>
        </div>
      </div>

      <div className="flex gap-2 mb-6">
        {(["pending", "all", "approved", "rejected"] as const).map((f) => {
          const labels = { all: "全部", pending: "待審核", approved: "已上架", rejected: "已退回" };
          const count = f === "all" ? tools.length : tools.filter((t) => t.status === f).length;
          return (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-xl font-medium text-sm transition-all ${
                filter === f ? "bg-primary text-white shadow-md" : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {labels[f]} ({count})
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <Sparkles className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-muted-foreground">
            {filter === "pending" ? "目前沒有待審核的助手" : "沒有符合篩選的助手"}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((tool) => {
            const sc = statusConfig[tool.status];
            const isExpanded = expandedId === tool.id;
            return (
              <div key={tool.id} className="rounded-2xl border bg-white shadow-sm overflow-hidden">
                <div
                  className="p-5 cursor-pointer hover:bg-muted/30 transition-colors"
                  onClick={() => setExpandedId(isExpanded ? null : tool.id)}
                >
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-100 to-purple-100 flex items-center justify-center flex-shrink-0">
                      <Sparkles className="w-5 h-5 text-violet-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-foreground">{tool.name}</h3>
                        <span className={`text-xs px-2 py-0.5 rounded font-medium ${sc.color}`}>
                          {sc.label}
                        </span>
                        <span className="text-xs text-muted-foreground">{tool.pricePerUse} 點/次</span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">{tool.description}</p>
                      <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                        <span>建立者：{tool.creatorName} ({tool.creatorEmail})</span>
                        <span>{tool.usageCount} 次使用</span>
                      </div>
                    </div>
                    <div className="flex-shrink-0">
                      {isExpanded ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-border px-5 pb-5">
                    <div className="mt-4 space-y-4">
                      <div>
                        <h4 className="text-sm font-semibold text-foreground mb-1">系統提示詞</h4>
                        <div className="p-3 rounded-xl bg-muted/50 text-sm font-mono whitespace-pre-wrap max-h-48 overflow-y-auto">
                          {tool.systemPrompt}
                        </div>
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-foreground mb-1">輸入欄位 ({tool.fields.length} 個)</h4>
                        <div className="space-y-1">
                          {tool.fields.map((f, i) => (
                            <div key={i} className="flex gap-2 text-xs p-2 bg-muted/30 rounded-lg">
                              <span className="font-mono text-primary">{f.name}</span>
                              <span className="text-foreground font-medium">{f.label}</span>
                              <span className="text-muted-foreground">{f.placeholder}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {tool.status === "pending" && (
                        <div className="flex flex-col gap-3 pt-2 border-t border-border">
                          <div className="flex gap-3">
                            <button
                              onClick={() => handleApprove(tool.id)}
                              disabled={processingId === tool.id}
                              className="flex items-center gap-2 px-5 py-2.5 bg-green-600 text-white rounded-xl font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
                            >
                              {processingId === tool.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-4 h-4" />
                              )}
                              核准上架
                            </button>
                          </div>
                          <div className="flex gap-2">
                            <input
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              placeholder="退回原因..."
                              className="flex-1 px-3 py-2 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-red-200"
                              onClick={(e) => e.stopPropagation()}
                            />
                            <button
                              onClick={() => handleReject(tool.id)}
                              disabled={processingId === tool.id}
                              className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-xl font-medium hover:bg-red-700 disabled:opacity-50 transition-colors text-sm"
                            >
                              <XCircle className="w-4 h-4" />
                              退回
                            </button>
                          </div>
                        </div>
                      )}

                      {tool.status === "rejected" && tool.rejectionReason && (
                        <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm">
                          退回原因：{tool.rejectionReason}
                        </div>
                      )}

                      <div className="flex justify-end pt-2 border-t border-border">
                        <button
                          onClick={() => handleDelete(tool.id)}
                          disabled={processingId === tool.id}
                          className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-xl transition-colors disabled:opacity-50"
                        >
                          {processingId === tool.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                          刪除助手
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
