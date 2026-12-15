import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Wrench, ToggleLeft, ToggleRight, BookOpen, Zap, Edit3, Save, X, RotateCcw, Plus, Trash2, ChevronDown, Sparkles, Film } from "lucide-react";

interface ToolField {
  name: string;
  label: string;
  placeholder: string;
}

interface ToolItem {
  toolId: string;
  name: string;
  description: string;
  lessonNumber: number | null;
  enabled: boolean;
  isBuiltIn: boolean;
  isVideoTool?: boolean;
}

interface ToolDetail {
  toolId: string;
  name: string;
  description: string;
  systemPrompt: string;
  fields: ToolField[];
  lessonNumber: number | null;
  enabled: boolean;
  isBuiltIn: boolean;
  hasOverride: boolean;
  defaults: {
    name: string;
    description: string;
    systemPrompt: string;
    fields: ToolField[];
  } | null;
}

export default function AdminAllTools() {
  const { data: user } = useGetMe();
  const [tools, setTools] = React.useState<ToolItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [toggling, setToggling] = React.useState<string | null>(null);
  const [editingTool, setEditingTool] = React.useState<ToolDetail | null>(null);
  const [editLoading, setEditLoading] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    name: "",
    description: "",
    systemPrompt: "",
    fields: [] as ToolField[],
  });

  const fetchTools = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/all-tools`, { credentials: "include" });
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

  const handleToggle = async (tool: ToolItem) => {
    setToggling(tool.toolId);
    try {
      const res = await fetch(`/api/admin/all-tools/${tool.toolId}/toggle`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ enabled: !tool.enabled }),
      });
      if (res.ok) {
        setTools((prev) =>
          prev.map((t) =>
            t.toolId === tool.toolId ? { ...t, enabled: !t.enabled } : t,
          ),
        );
      }
    } catch (err) {
      console.error(err);
    } finally {
      setToggling(null);
    }
  };

  const openEditor = async (toolId: string) => {
    setEditLoading(toolId);
    try {
      const res = await fetch(`/api/admin/all-tools/${toolId}/detail`, { credentials: "include" });
      if (res.ok) {
        const detail: ToolDetail = await res.json();
        setEditingTool(detail);
        setForm({
          name: detail.name,
          description: detail.description,
          systemPrompt: detail.systemPrompt,
          fields: detail.fields || [],
        });
      }
    } catch {}
    setEditLoading(null);
  };

  const savePrompt = async () => {
    if (!editingTool) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/all-tools/${editingTool.toolId}/prompt`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setEditingTool({ ...editingTool, ...form, hasOverride: true });
        fetchTools();
        alert("已儲存！修改會立即生效。");
      } else {
        const data = await res.json();
        alert(data.message || "儲存失敗");
      }
    } catch { alert("儲存失敗"); }
    setSaving(false);
  };

  const resetToDefault = async () => {
    if (!editingTool || !editingTool.isBuiltIn || !editingTool.defaults) return;
    if (!confirm("確定要重置為預設值嗎？你的自訂修改將被清除。")) return;
    try {
      const res = await fetch(`/api/admin/all-tools/${editingTool.toolId}/reset`, {
        method: "PUT",
        credentials: "include",
      });
      if (res.ok) {
        setForm({
          name: editingTool.defaults.name,
          description: editingTool.defaults.description,
          systemPrompt: editingTool.defaults.systemPrompt,
          fields: editingTool.defaults.fields,
        });
        setEditingTool({
          ...editingTool,
          hasOverride: false,
          name: editingTool.defaults.name,
          description: editingTool.defaults.description,
          systemPrompt: editingTool.defaults.systemPrompt,
          fields: editingTool.defaults.fields,
        });
        alert("已重置為預設值");
      }
    } catch { alert("重置失敗"); }
  };

  const addField = () => {
    setForm((prev) => ({
      ...prev,
      fields: [...prev.fields, { name: `field_${Date.now()}`, label: "", placeholder: "" }],
    }));
  };

  const removeField = (index: number) => {
    setForm((prev) => ({
      ...prev,
      fields: prev.fields.filter((_, i) => i !== index),
    }));
  };

  const updateField = (index: number, key: keyof ToolField, value: string) => {
    setForm((prev) => ({
      ...prev,
      fields: prev.fields.map((f, i) => (i === index ? { ...f, [key]: value } : f)),
    }));
  };

  const builtInTools = tools.filter((t) => t.isBuiltIn && !t.isVideoTool);
  const videoTools = tools.filter((t) => t.isVideoTool);
  const customTools = tools.filter((t) => !t.isBuiltIn);
  const enabledCount = tools.filter((t) => t.enabled).length;

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link href="/admin/courses" aria-label="返回課程中心">
          <span className="p-2 rounded-xl hover:bg-muted transition-colors cursor-pointer">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </span>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground">AI 工具中心</h1>
          <p className="text-sm text-muted-foreground mt-1">
            管理所有 AI 工具：開關狀態、提示詞編輯 · {enabledCount}/{tools.length} 個工具已啟用
          </p>
        </div>
        <Link href="/admin/ai-tools">
          <span className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors shadow-md shadow-primary/20 cursor-pointer">
            <Wrench className="w-4 h-4" />
            自訂工具編輯
          </span>
        </Link>
      </div>

      <div className="mb-4 p-4 rounded-xl bg-purple-50 border border-purple-200">
        <div className="flex items-start gap-2">
          <Sparkles className="w-4 h-4 text-purple-600 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-purple-800">
            <strong>提示：</strong>點擊「編輯提示詞」可以修改每個 AI 工具背後的系統指令，調整 AI 回覆的內容和風格。內建工具修改後可隨時重置為預設值。
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="space-y-8">
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Zap className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-bold text-foreground">
                內建工具（{builtInTools.length} 個）
              </h2>
            </div>
            <div className="space-y-2">
              {builtInTools.map((tool) => (
                <ToolRow
                  key={tool.toolId}
                  tool={tool}
                  toggling={toggling === tool.toolId}
                  onToggle={() => handleToggle(tool)}
                  onEditPrompt={() => openEditor(tool.toolId)}
                  editLoading={editLoading === tool.toolId}
                />
              ))}
            </div>
          </section>

          {videoTools.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-4">
                <Film className="w-5 h-5 text-purple-600" />
                <h2 className="text-lg font-bold text-foreground">
                  AI 影片工具（{videoTools.length} 個）
                </h2>
              </div>
              <div className="space-y-2">
                {videoTools.map((tool) => (
                  <ToolRow
                    key={tool.toolId}
                    tool={tool}
                    toggling={toggling === tool.toolId}
                    onToggle={() => handleToggle(tool)}
                    onEditPrompt={() => openEditor(tool.toolId)}
                    editLoading={editLoading === tool.toolId}
                  />
                ))}
              </div>
            </section>
          )}

          {customTools.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-4">
                <Wrench className="w-5 h-5 text-secondary" />
                <h2 className="text-lg font-bold text-foreground">
                  自訂工具（{customTools.length} 個）
                </h2>
              </div>
              <div className="space-y-2">
                {customTools.map((tool) => (
                  <ToolRow
                    key={tool.toolId}
                    tool={tool}
                    toggling={toggling === tool.toolId}
                    onToggle={() => handleToggle(tool)}
                    onEditPrompt={() => openEditor(tool.toolId)}
                    editLoading={editLoading === tool.toolId}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {editingTool && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-xl">
            <div className="flex items-center justify-between p-5 border-b">
              <div>
                <h3 className="font-bold text-lg flex items-center gap-2">
                  編輯提示詞：{editingTool.name}
                  {editingTool.isBuiltIn && editingTool.hasOverride && (
                    <span className="px-2 py-0.5 rounded-full text-xs bg-amber-100 text-amber-700 font-medium">已自訂</span>
                  )}
                </h3>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {editingTool.isBuiltIn ? "內建工具" : "自訂工具"}
                  {editingTool.lessonNumber ? ` · 第 ${editingTool.lessonNumber} 堂課` : editingTool.lessonNumber === 0 ? " · 通用工具" : ""}
                </p>
              </div>
              <button onClick={() => setEditingTool(null)} className="p-2 rounded-lg hover:bg-muted"><X className="w-5 h-5" /></button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium block mb-1">工具名稱</label>
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm" />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">工具描述</label>
                  <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm" />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-sm font-medium">系統提示詞（System Prompt）</label>
                  <span className="text-xs text-muted-foreground">{form.systemPrompt.length} 字</span>
                </div>
                <textarea value={form.systemPrompt} onChange={(e) => setForm({ ...form, systemPrompt: e.target.value })}
                  rows={16}
                  className="w-full px-3 py-2 border rounded-lg text-sm font-mono leading-relaxed"
                  placeholder="輸入 AI 的系統提示詞..."
                />
                <p className="text-xs text-muted-foreground mt-1">
                  這段提示詞決定 AI 如何回覆學員。可以設定角色、回覆格式、語氣風格、輸出結構等。修改後立即生效。
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium">學員輸入欄位（{form.fields.length} 個）</label>
                  <button onClick={addField} className="flex items-center gap-1 px-3 py-1 text-xs bg-primary/10 text-primary rounded-lg hover:bg-primary/20">
                    <Plus className="w-3 h-3" />新增欄位
                  </button>
                </div>
                <div className="space-y-2">
                  {form.fields.map((field, i) => (
                    <div key={i} className="flex gap-2 items-start p-3 bg-muted/30 rounded-lg border">
                      <div className="flex-1 grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-xs text-muted-foreground block mb-0.5">欄位 ID（英文）</label>
                          <input value={field.name} onChange={(e) => updateField(i, "name", e.target.value)}
                            className="w-full px-2 py-1.5 border rounded text-xs font-mono" />
                        </div>
                        <div>
                          <label className="text-xs text-muted-foreground block mb-0.5">顯示名稱</label>
                          <input value={field.label} onChange={(e) => updateField(i, "label", e.target.value)}
                            className="w-full px-2 py-1.5 border rounded text-xs" />
                        </div>
                        <div>
                          <label className="text-xs text-muted-foreground block mb-0.5">提示文字</label>
                          <input value={field.placeholder} onChange={(e) => updateField(i, "placeholder", e.target.value)}
                            className="w-full px-2 py-1.5 border rounded text-xs" />
                        </div>
                      </div>
                      <button onClick={() => removeField(i)} className="p-1.5 text-red-500 hover:bg-red-50 rounded mt-4" title="刪除欄位">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {form.fields.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-3">尚無輸入欄位，點擊上方「新增欄位」添加</p>
                  )}
                </div>
              </div>

              {editingTool.isBuiltIn && editingTool.defaults && (
                <details className="group">
                  <summary className="text-sm text-muted-foreground cursor-pointer hover:text-foreground flex items-center gap-1">
                    <ChevronDown className="w-4 h-4 group-open:rotate-180 transition-transform" />
                    查看預設提示詞（原始版本）
                  </summary>
                  <div className="mt-2 p-3 bg-gray-50 rounded-lg border text-xs font-mono whitespace-pre-wrap text-muted-foreground max-h-60 overflow-y-auto">
                    {editingTool.defaults.systemPrompt}
                  </div>
                </details>
              )}
            </div>

            <div className="p-5 border-t flex gap-2">
              {editingTool.isBuiltIn && editingTool.hasOverride && (
                <button onClick={resetToDefault} className="flex items-center gap-1.5 px-4 py-2 border border-amber-300 text-amber-700 rounded-lg text-sm hover:bg-amber-50">
                  <RotateCcw className="w-4 h-4" />重置為預設
                </button>
              )}
              <div className="flex-1" />
              <button onClick={() => setEditingTool(null)} className="px-4 py-2 border rounded-lg text-sm">取消</button>
              <button onClick={savePrompt} disabled={saving}
                className="flex items-center gap-1.5 px-6 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                儲存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ToolRow({
  tool,
  toggling,
  onToggle,
  onEditPrompt,
  editLoading,
}: {
  tool: ToolItem;
  toggling: boolean;
  onToggle: () => void;
  onEditPrompt: () => void;
  editLoading: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border bg-white shadow-sm p-4 transition-all flex items-center gap-4 ${
        tool.enabled ? "border-border" : "border-border/50 opacity-60"
      }`}
    >
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
          tool.isBuiltIn
            ? "bg-gradient-to-br from-primary/20 to-primary/10"
            : "bg-gradient-to-br from-secondary/20 to-secondary/10"
        }`}
      >
        <Wrench className={`w-5 h-5 ${tool.isBuiltIn ? "text-primary" : "text-secondary"}`} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="font-bold text-foreground text-sm">{tool.name}</h3>
          {tool.lessonNumber != null && tool.lessonNumber > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-primary/10 text-primary text-xs font-bold">
              <BookOpen className="w-3 h-3" />
              第 {tool.lessonNumber} 堂
            </span>
          )}
          {tool.lessonNumber === 0 && (
            <span className="px-2 py-0.5 rounded-lg bg-green-100 text-green-700 text-xs font-medium">通用</span>
          )}
          {!tool.lessonNumber && !tool.isBuiltIn && (
            <span className="px-2 py-0.5 rounded-lg bg-gray-100 text-gray-500 text-xs">
              未指派課程
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5 truncate">{tool.description}</p>
      </div>

      <button
        onClick={onEditPrompt}
        disabled={editLoading}
        className="flex items-center gap-1.5 px-3 py-2 border border-purple-200 text-purple-700 rounded-lg text-xs font-medium hover:bg-purple-50 transition-colors disabled:opacity-50 flex-shrink-0"
        title="編輯提示詞"
      >
        {editLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Edit3 className="w-3.5 h-3.5" />}
        編輯提示詞
      </button>

      <button
        onClick={onToggle}
        disabled={toggling}
        className="flex-shrink-0 p-1 rounded-lg hover:bg-muted transition-colors disabled:opacity-50"
        title={tool.enabled ? "點擊關閉" : "點擊開啟"}
      >
        {toggling ? (
          <Loader2 className="w-7 h-7 animate-spin text-muted-foreground" />
        ) : tool.enabled ? (
          <ToggleRight className="w-7 h-7 text-green-500" />
        ) : (
          <ToggleLeft className="w-7 h-7 text-gray-400" />
        )}
      </button>
    </div>
  );
}
