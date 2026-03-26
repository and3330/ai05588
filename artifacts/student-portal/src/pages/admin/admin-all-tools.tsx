import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Wrench, ToggleLeft, ToggleRight, BookOpen, Zap } from "lucide-react";

interface ToolItem {
  toolId: string;
  name: string;
  description: string;
  lessonNumber: number | null;
  enabled: boolean;
  isBuiltIn: boolean;
}

export default function AdminAllTools() {
  const { data: user } = useGetMe();
  const [tools, setTools] = React.useState<ToolItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [toggling, setToggling] = React.useState<string | null>(null);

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

  const builtInTools = tools.filter((t) => t.isBuiltIn);
  const customTools = tools.filter((t) => !t.isBuiltIn);
  const enabledCount = tools.filter((t) => t.enabled).length;

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link href="/admin/lessons">
          <span className="p-2 rounded-xl hover:bg-muted transition-colors cursor-pointer">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </span>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground">AI 工具管理中心</h1>
          <p className="text-sm text-muted-foreground mt-1">
            統一管理所有 AI 工具的開啟/關閉狀態 · {enabledCount}/{tools.length} 個工具已啟用
          </p>
        </div>
        <Link href="/admin/ai-tools">
          <span className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors shadow-md shadow-primary/20 cursor-pointer">
            <Wrench className="w-4 h-4" />
            自訂工具編輯
          </span>
        </Link>
      </div>

      <div className="mb-4 p-4 rounded-xl bg-blue-50 border border-blue-200">
        <p className="text-sm text-blue-800">
          <strong>提示：</strong>工具會依照對應的課程編號顯示給學員。只有「已解鎖」的課程對應的工具，學員才看得到。你可以在這裡快速開啟或關閉任何工具。
        </p>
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
                />
              ))}
            </div>
          </section>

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
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function ToolRow({
  tool,
  toggling,
  onToggle,
}: {
  tool: ToolItem;
  toggling: boolean;
  onToggle: () => void;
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
          {tool.lessonNumber != null && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-primary/10 text-primary text-xs font-bold">
              <BookOpen className="w-3 h-3" />
              第 {tool.lessonNumber} 堂
            </span>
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
