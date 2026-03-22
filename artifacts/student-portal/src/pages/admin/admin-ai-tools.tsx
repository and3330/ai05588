import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Wrench, Plus, Pencil, Trash2, Save, X, GripVertical } from "lucide-react";

interface ToolField {
  name: string;
  label: string;
  placeholder: string;
}

interface CustomTool {
  id: number;
  toolId: string;
  name: string;
  description: string;
  systemPrompt: string;
  fields: ToolField[];
  lessonNumber: number | null;
  enabled: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

const emptyTool: Omit<CustomTool, "id" | "createdAt" | "updatedAt" | "sortOrder"> = {
  toolId: "",
  name: "",
  description: "",
  systemPrompt: "",
  fields: [{ name: "input1", label: "輸入內容", placeholder: "請輸入..." }],
  lessonNumber: null,
  enabled: true,
};

export default function AdminAiTools() {
  const { data: user } = useGetMe();
  const [tools, setTools] = React.useState<CustomTool[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [editing, setEditing] = React.useState<Partial<CustomTool> | null>(null);
  const [isNew, setIsNew] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const fetchTools = React.useCallback(async () => {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/admin/custom-tools`, { credentials: "include" });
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

  const handleCreate = () => {
    setEditing({ ...emptyTool });
    setIsNew(true);
  };

  const handleEdit = (tool: CustomTool) => {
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
      const url = isNew
        ? `${import.meta.env.BASE_URL}api/admin/custom-tools`
        : `${import.meta.env.BASE_URL}api/admin/custom-tools/${editing.id}`;
      const method = isNew ? "POST" : "PUT";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          toolId: editing.toolId,
          name: editing.name,
          description: editing.description,
          systemPrompt: editing.systemPrompt,
          fields: editing.fields,
          lessonNumber: editing.lessonNumber || null,
          enabled: editing.enabled,
        }),
      });

      if (res.ok) {
        handleCancel();
        fetchTools();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("確定要刪除此工具嗎？")) return;
    try {
      await fetch(`${import.meta.env.BASE_URL}api/admin/custom-tools/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      fetchTools();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggle = async (tool: CustomTool) => {
    try {
      await fetch(`${import.meta.env.BASE_URL}api/admin/custom-tools/${tool.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ enabled: !tool.enabled }),
      });
      fetchTools();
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

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link href="/admin/lessons">
          <span className="p-2 rounded-xl hover:bg-muted transition-colors cursor-pointer">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </span>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground">AI 工具管理</h1>
          <p className="text-sm text-muted-foreground mt-1">建立和管理自訂 AI 人設角色工具</p>
        </div>
        <button
          onClick={handleCreate}
          className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors shadow-md shadow-primary/20"
        >
          <Plus className="w-4 h-4" />
          新增工具
        </button>
      </div>

      {editing && (
        <div className="mb-6 rounded-2xl border-2 border-primary/30 bg-white shadow-lg p-6">
          <h2 className="text-lg font-bold text-foreground mb-4">
            {isNew ? "新增自訂 AI 工具" : "編輯工具"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-semibold text-foreground mb-1">工具 ID（英文，唯一）</label>
              <input
                value={editing.toolId || ""}
                onChange={(e) => setEditing({ ...editing, toolId: e.target.value })}
                placeholder="例如：sales-copywriter"
                disabled={!isNew}
                className="w-full px-3 py-2 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-muted disabled:text-muted-foreground"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-foreground mb-1">工具名稱</label>
              <input
                value={editing.name || ""}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="例如：銷售文案專家"
                className="w-full px-3 py-2 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-sm font-semibold text-foreground mb-1">工具說明</label>
            <input
              value={editing.description || ""}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              placeholder="簡短描述此工具的用途"
              className="w-full px-3 py-2 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="mb-4">
            <label className="block text-sm font-semibold text-foreground mb-1">
              系統提示詞（人設角色設定）
            </label>
            <textarea
              value={editing.systemPrompt || ""}
              onChange={(e) => setEditing({ ...editing, systemPrompt: e.target.value })}
              placeholder="你是一位......請用以下格式輸出：..."
              rows={8}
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
                  <GripVertical className="w-4 h-4 text-muted-foreground/40 flex-shrink-0" />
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-semibold text-foreground mb-1">對應課程（選填）</label>
              <input
                type="number"
                value={editing.lessonNumber ?? ""}
                onChange={(e) => setEditing({ ...editing, lessonNumber: e.target.value ? Number(e.target.value) : null })}
                placeholder="課程編號"
                className="w-full px-3 py-2 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <div className="flex items-center gap-3 pt-6">
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.enabled ?? true}
                  onChange={(e) => setEditing({ ...editing, enabled: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary" />
              </label>
              <span className="text-sm text-foreground font-medium">啟用此工具</span>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={handleSave}
              disabled={saving || !editing.toolId || !editing.name || !editing.systemPrompt}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {isNew ? "建立工具" : "儲存變更"}
            </button>
            <button
              onClick={handleCancel}
              className="px-5 py-2.5 bg-muted text-muted-foreground rounded-xl font-medium hover:bg-muted/80 transition-colors"
            >
              取消
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : tools.length === 0 && !editing ? (
        <div className="text-center py-20">
          <Wrench className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-muted-foreground mb-4">尚未建立自訂 AI 工具</p>
          <button
            onClick={handleCreate}
            className="px-5 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors"
          >
            建立第一個工具
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {tools.map((tool) => (
            <div
              key={tool.id}
              className={`rounded-2xl border bg-white shadow-sm p-5 transition-all ${
                tool.enabled ? "border-border" : "border-border/50 opacity-60"
              }`}
            >
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center flex-shrink-0">
                  <Wrench className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-foreground">{tool.name}</h3>
                    <span className="text-xs font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded">
                      {tool.toolId}
                    </span>
                    {!tool.enabled && (
                      <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-500">已停用</span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{tool.description}</p>
                  <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                    <span>{tool.fields.length} 個輸入欄位</span>
                    {tool.lessonNumber && <span>對應第 {tool.lessonNumber} 課</span>}
                    <span>建立於 {new Date(tool.createdAt).toLocaleDateString("zh-TW")}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => handleToggle(tool)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      tool.enabled
                        ? "bg-green-100 text-green-700 hover:bg-green-200"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    {tool.enabled ? "啟用中" : "已停用"}
                  </button>
                  <button
                    onClick={() => handleEdit(tool)}
                    className="p-2 rounded-lg hover:bg-muted transition-colors"
                  >
                    <Pencil className="w-4 h-4 text-muted-foreground" />
                  </button>
                  <button
                    onClick={() => handleDelete(tool.id)}
                    className="p-2 rounded-lg hover:bg-destructive/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
