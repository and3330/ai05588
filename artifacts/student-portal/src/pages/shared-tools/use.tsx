import React from "react";
import { Link, useParams } from "wouter";
import { motion } from "framer-motion";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Coins,
  Loader2,
  Sparkles,
  AlertCircle,
  Users,
} from "lucide-react";
import { OptionalServiceNotice } from "@/components/ui/optional-service-notice";

interface SharedToolDetail {
  id: number;
  name: string;
  description: string;
  fields: Array<{ name: string; label: string; placeholder: string }>;
  pricePerUse: number;
  usageCount: number;
  creatorName: string | null;
}

export default function SharedToolUse() {
  const params = useParams<{ id: string }>();
  const toolId = params.id ?? "";
  const queryClient = useQueryClient();
  const { data: user } = useGetMe();

  const [tool, setTool] = React.useState<SharedToolDetail | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [inputs, setInputs] = React.useState<Record<string, string>>({});
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [result, setResult] = React.useState("");
  const [error, setError] = React.useState("");
  const resultRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/shared-tools/pool/${toolId}`, { credentials: "include" });
        if (res.ok) setTool(await res.json());
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, [toolId]);

  React.useEffect(() => {
    if (result && resultRef.current) {
      resultRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [result]);

  const handleGenerate = async () => {
    if (!tool) return;

    const hasEmptyField = tool.fields.some((f) => !inputs[f.name]?.trim());
    if (hasEmptyField) {
      setError("請填寫所有欄位");
      return;
    }

    setIsGenerating(true);
    setResult("");
    setError("");

    try {
      const response = await fetch(`/api/shared-tools/pool/${tool.id}/use`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ inputs }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        const msg = (errData as { message?: string }).message || "生成失敗";
        if (response.status === 402) {
          setError("積分不足，請先前往充值頁面購買積分。");
          setIsGenerating(false);
          return;
        }
        throw new Error(msg);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("無法讀取串流");

      const decoder = new TextDecoder();
      let accumulated = "";
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n");
        buffer = parts.pop() ?? "";

        for (const line of parts) {
          if (!line.startsWith("data: ")) continue;
          try {
            const data = JSON.parse(line.slice(6));
            if (data.done && data.creditsUsed) {
              queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
            }
            if (data.content) {
              accumulated += data.content;
              setResult(accumulated);
            }
            if (data.error) {
              setError(data.error);
            }
          } catch {}
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "生成失敗，請稍後再試");
    } finally {
      setIsGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!tool) {
    return (
      <div className="text-center py-20">
        <Sparkles className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
        <p className="text-muted-foreground mb-4">找不到此助手</p>
        <Link href="/shared-tools">
          <span className="text-primary cursor-pointer">返回共享池</span>
        </Link>
      </div>
    );
  }

  const hasEnoughCredits = (user?.credits ?? 0) >= tool.pricePerUse;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/shared-tools">
          <span className="p-2 rounded-xl hover:bg-muted transition-colors cursor-pointer">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </span>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">{tool.name}</h1>
          <p className="text-sm text-muted-foreground mt-1">{tool.description}</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 border border-amber-200">
          <Coins className="w-5 h-5 text-amber-600" />
          <span className="font-bold text-amber-700">{user?.credits ?? 0} 點</span>
        </div>
      </div>

      <div className="flex items-center gap-4 text-sm text-muted-foreground">
        {tool.creatorName && <span>建立者：{tool.creatorName}</span>}
        <span className="flex items-center gap-1"><Users className="w-4 h-4" />{tool.usageCount} 次使用</span>
        <span className="flex items-center gap-1"><Coins className="w-4 h-4 text-amber-500" />{tool.pricePerUse} 點/次</span>
      </div>
      <OptionalServiceNotice />

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-2xl border border-border/60 p-6 space-y-5"
      >
        {tool.fields.map((field) => (
          <div key={field.name}>
            <label className="block text-sm font-semibold text-foreground mb-2">
              {field.label}
            </label>
            <textarea
              value={inputs[field.name] || ""}
              onChange={(e) => setInputs((prev) => ({ ...prev, [field.name]: e.target.value }))}
              placeholder={field.placeholder}
              rows={3}
              className="w-full px-4 py-3 rounded-xl border border-border bg-white text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none transition-all"
            />
          </div>
        ))}

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-destructive/10 text-destructive text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        <div className="flex items-center justify-between p-4 rounded-xl bg-muted/50 border border-border/60">
          <div className="text-sm">
            <span className="text-muted-foreground">使用費用：</span>
            <span className="font-bold text-foreground">{tool.pricePerUse} 點積分</span>
          </div>
          {!hasEnoughCredits && (
            <span className="text-xs text-destructive font-medium">積分不足</span>
          )}
        </div>

        <button
          onClick={handleGenerate}
          disabled={isGenerating || !hasEnoughCredits}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 text-white font-bold shadow-lg shadow-violet-500/20 hover:shadow-xl hover:shadow-violet-500/30 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300"
        >
          {isGenerating ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              AI 生成中...
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              <Sparkles className="w-5 h-5" />
              使用此助手
            </span>
          )}
        </button>
      </motion.div>

      {(result || isGenerating) && (
        <motion.div
          ref={resultRef}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-br from-violet-50 to-purple-50 rounded-2xl p-6 border border-violet-200/50"
        >
          <h2 className="text-xl font-display font-bold text-foreground mb-4 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-violet-600" />
            AI 生成結果
            {isGenerating && <Loader2 className="w-5 h-5 animate-spin text-violet-600" />}
          </h2>
          <div className="prose prose-sm max-w-none text-foreground/90 whitespace-pre-wrap leading-relaxed">
            {result || "正在生成中..."}
          </div>
        </motion.div>
      )}
    </div>
  );
}
