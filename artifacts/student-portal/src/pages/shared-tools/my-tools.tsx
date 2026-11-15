import React from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Plus,
  Loader2,
  Sparkles,
  Save,
  X,
  Pencil,
  Send,
  Eye,
  Coins,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Clock,
  XCircle,
  FileEdit,
} from "lucide-react";

interface ToolField {
  name: string;
  label: string;
  placeholder: string;
}

interface SharedTool {
  id: number;
  name: string;
  description: string;
  systemPrompt: string;
  fields: ToolField[];
  pricePerUse: number;
  status: "draft" | "pending" | "approved" | "rejected";
  rejectionReason: string | null;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

interface EarningRecord {
  id: number;
  toolId: number;
  toolName: string;
  totalAmount: number;
  creatorShare: number;
  platformShare: number;
  createdAt: string;
}

const statusConfig = {
  draft: { label: "草稿", icon: FileEdit, color: "bg-gray-100 text-gray-600" },
  pending: { label: "待審核", icon: Clock, color: "bg-yellow-100 text-yellow-700" },
  approved: { label: "已上架", icon: CheckCircle2, color: "bg-green-100 text-green-700" },
  rejected: { label: "已退回", icon: XCircle, color: "bg-red-100 text-red-700" },
};

export default function MySharedTools() {
  const [tools, setTools] = React.useState<SharedTool[]>([]);
  const [earnings, setEarnings] = React.useState<EarningRecord[]>([]);
  const [totalEarnings, setTotalEarnings] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [editing, setEditing] = React.useState<Partial<SharedTool> | null>(null);
  const [isNew, setIsNew] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [tab, setTab] = React.useState<"tools" | "earnings">("tools");

  const fetchData = React.useCallback(async () => {
    try {
      const [toolsRes, earningsRes] = await Promise.all([
        fetch("/api/shared-tools/my", { credentials: "include" }),
        fetch("/api/shared-tools/my/earnings", { credentials: "include" }),
      ]);
      if (toolsRes.ok) setTools(await toolsRes.json());
      if (earningsRes.ok) {
        const data = await earningsRes.json();
        setEarnings(data.earnings);
        setTotalEarnings(data.totalEarnings);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreate = () => {
    setEditing({
      name: "",
      description: "",
      systemPrompt: "",
      fields: [{ name: "input1", label: "輸入內容", placeholder: "請輸入..." }],
      pricePerUse: 5,
    });
    setIsNew(true);
  };

  const handleEdit = (tool: SharedTool) => {
    setEditing({ ...tool });
    setIsNew(false);
  };

  const handleCancel = () => {
    setEditing(null);
    setIsNew(false);
  };

  const handleSave = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const url = isNew ? "/api/shared-tools" : `/api/shared-tools/${editing.id}`;
      const method = isNew ? "POST" : "PUT";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: editing.name,
          description: editing.description,
          systemPrompt: editing.systemPrompt,
          fields: editing.fields,
          pricePerUse: editing.pricePerUse,
        }),
      });
      if (res.ok) {
        handleCancel();
        fetchData();
      } else {
        const data = await res.json().catch(() => ({}));
        alert((data as { message?: string }).message || "儲存失敗");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (id: number) => {
    if (!confirm("確定要提交審核嗎？提交後將無法編輯。")) return;
    try {
      const res = await fetch(`/api/shared-tools/${id}/submit`, {
        method: "POST",
        credentials: "include",
      });
      if (res.ok) fetchData();
      else {
        const data = await res.json().catch(() => ({}));
        alert((data as { message?: string }).message || "提交失敗");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const addField = () => {
    if (!editing) return;
    const fields = [...(editing.fields || [])];
    const num = fields.length + 1;
    fields.push({ name: `input${num}`, label: `欄位 ${num}`, placeholder: "請輸入..." });
    setEditing({ ...editing, fields });
  };

  const removeField = (idx: number) => {
    if (!editing) return;
    const fields = [...(editing.fields || [])].filter((_, i) => i !== idx);
    setEditing({ ...editing, fields });
  };

  const updateField = (idx: number, key: keyof ToolField, value: string) => {
    if (!editing) return;
    const fields = [...(editing.fields || [])];
    fields[idx] = { ...fields[idx], [key]: value };
    setEditing({ ...editing, fields });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link href="/shared-tools">
          <span className="p-2 rounded-xl hover:bg-muted transition-colors cursor-pointer">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </span>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">我的共享助手</h1>
          <p className="text-sm text-muted-foreground mt-1">建立和管理您的 AI 助手</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-50 border border-green-200">
          <TrendingUp className="w-5 h-5 text-green-600" />
          <span className="font-bold text-green-700">累計收益 {totalEarnings.toFixed(1)} 點</span>
        </div>
      </div>

      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setTab("tools")}
          className={`px-4 py-2 rounded-xl font-medium text-sm transition-all ${
            tab === "tools" ? "bg-primary text-white shadow-md" : "bg-muted text-muted-foreground hover:bg-muted/80"
          }`}
        >
          我的助手
        </button>
        <button
          onClick={() => setTab("earnings")}
          className={`px-4 py-2 rounded-xl font-medium text-sm transition-all ${
            tab === "earnings" ? "bg-primary text-white shadow-md" : "bg-muted text-muted-foreground hover:bg-muted/80"
          }`}
        >
          收益明細
        </button>
        {tab === "tools" && (
          <button
            onClick={handleCreate}
            className="ml-auto flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors shadow-md shadow-primary/20 text-sm"
          >
            <Plus className="w-4 h-4" />
            建立新助手
          </button>
        )}
      </div>

      {editing && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 rounded-2xl border-2 border-primary/30 bg-white shadow-lg p-6"
        >
          <h2 className="text-lg font-bold text-foreground mb-4">
            {isNew ? "建立新的 AI 助手" : "編輯助手"}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-semibold text-foreground mb-1">助手名稱</label>
              <input
                value={editing.name || ""}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="例如：社群文案專家"
                className="w-full px-3 py-2 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-foreground mb-1">每次使用定價（點數）</label>
              <input
                type="number"
                min={1}
                max={100}
                value={editing.pricePerUse ?? 5}
                onChange={(e) => setEditing({ ...editing, pricePerUse: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <p className="text-xs text-muted-foreground mt-1">使用者付此點數，您獲得 70% 分潤</p>
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-sm font-semibold text-foreground mb-1">助手描述</label>
            <input
              value={editing.description || ""}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              placeholder="簡短描述此助手的功能"
              className="w-full px-3 py-2 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="mb-4">
            <label className="block text-sm font-semibold text-foreground mb-1">系統提示詞</label>
            <textarea
              value={editing.systemPrompt || ""}
              onChange={(e) => setEditing({ ...editing, systemPrompt: e.target.value })}
              placeholder="你是一位......請用以下格式輸出：..."
              rows={6}
              className="w-full px-3 py-2 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 resize-y font-mono"
            />
          </div>

          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-semibold text-foreground">輸入欄位</label>
              <button
                onClick={addField}
                className="text-xs px-3 py-1 bg-muted hover:bg-muted/80 rounded-lg text-muted-foreground font-medium transition-colors"
              >
                + 新增欄位
              </button>
            </div>
            <div className="space-y-2">
              {(editing.fields || []).map((field, idx) => (
                <div key={idx} className="flex items-center gap-2 p-3 bg-muted/30 rounded-xl">
                  <input
                    value={field.name}
                    onChange={(e) => updateField(idx, "name", e.target.value)}
                    placeholder="欄位名稱（英文 key）"
                    className="flex-1 px-2 py-1.5 rounded-lg border border-border text-xs"
                  />
                  <input
                    value={field.label}
                    onChange={(e) => updateField(idx, "label", e.target.value)}
                    placeholder="顯示標題"
                    className="flex-1 px-2 py-1.5 rounded-lg border border-border text-xs"
                  />
                  <input
                    value={field.placeholder}
                    onChange={(e) => updateField(idx, "placeholder", e.target.value)}
                    placeholder="提示文字"
                    className="flex-1 px-2 py-1.5 rounded-lg border border-border text-xs"
                  />
                  <button
                    onClick={() => removeField(idx)}
                    className="p-1 text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={handleSave}
              disabled={saving || !editing.name || !editing.systemPrompt || !editing.description}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {isNew ? "建立助手" : "儲存變更"}
            </button>
            <button
              onClick={handleCancel}
              className="px-5 py-2.5 bg-muted text-muted-foreground rounded-xl font-medium hover:bg-muted/80 transition-colors"
            >
              取消
            </button>
          </div>
        </motion.div>
      )}

      {tab === "tools" && (
        <>
          {tools.length === 0 && !editing ? (
            <div className="text-center py-20">
              <Sparkles className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground mb-4">您還沒有建立任何共享助手</p>
              <button
                onClick={handleCreate}
                className="px-5 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors"
              >
                建立第一個助手
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {tools.map((tool) => {
                const sc = statusConfig[tool.status];
                return (
                  <div key={tool.id} className="rounded-2xl border bg-white shadow-sm p-5 transition-all border-border">
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-100 to-purple-100 flex items-center justify-center flex-shrink-0">
                        <Sparkles className="w-5 h-5 text-violet-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-foreground">{tool.name}</h3>
                          <span className={`text-xs px-2 py-0.5 rounded font-medium ${sc.color}`}>
                            <sc.icon className="w-3 h-3 inline mr-1" />
                            {sc.label}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">{tool.description}</p>
                        {tool.status === "rejected" && tool.rejectionReason && (
                          <div className="mt-2 flex items-start gap-2 p-2 rounded-lg bg-red-50 text-red-700 text-xs">
                            <AlertCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                            退回原因：{tool.rejectionReason}
                          </div>
                        )}
                        <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                          <span><Coins className="w-3 h-3 inline mr-1" />{tool.pricePerUse} 點/次</span>
                          <span>{tool.usageCount} 次使用</span>
                          <span>{tool.fields.length} 個欄位</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {(tool.status === "draft" || tool.status === "rejected") && (
                          <button
                            onClick={() => handleEdit(tool)}
                            className="p-2 rounded-lg hover:bg-muted transition-colors"
                            title="編輯"
                          >
                            <Pencil className="w-4 h-4 text-muted-foreground" />
                          </button>
                        )}
                        {(tool.status === "draft" || tool.status === "rejected") && (
                          <button
                            onClick={() => handleSubmit(tool.id)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-medium hover:bg-primary/20 transition-colors"
                          >
                            <Send className="w-3.5 h-3.5" />
                            提交審核
                          </button>
                        )}
                        {tool.status === "approved" && (
                          <Link href={`/shared-tools/use/${tool.id}`}>
                            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-100 text-green-700 text-xs font-medium hover:bg-green-200 transition-colors cursor-pointer">
                              <Eye className="w-3.5 h-3.5" />
                              查看
                            </span>
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === "earnings" && (
        <div>
          {earnings.length === 0 ? (
            <div className="text-center py-20">
              <TrendingUp className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground">還沒有收益紀錄</p>
            </div>
          ) : (
            <div className="space-y-3">
              {earnings.map((e) => {
                const date = new Date(e.createdAt);
                const dateStr = `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getDate()).padStart(2, "0")} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
                return (
                  <div key={e.id} className="rounded-xl border bg-white p-4 flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center flex-shrink-0">
                      <Coins className="w-5 h-5 text-green-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground text-sm">{e.toolName}</p>
                      <p className="text-xs text-muted-foreground">{dateStr}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-bold text-green-600 text-sm">+{e.creatorShare.toFixed(1)} 點</p>
                      <p className="text-xs text-muted-foreground">總計 {e.totalAmount.toFixed(1)} 點</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
