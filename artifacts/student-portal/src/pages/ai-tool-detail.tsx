import React, { useState, useRef, useEffect, useCallback } from "react";
import { Link, useParams } from "wouter";
import { motion } from "framer-motion";
import { ArrowLeft, Wand2, Loader2, Clock, ChevronDown, ChevronUp, Copy, Check, Upload, X } from "lucide-react";
import { useGetAiToolHistoryByTool, getGetAiToolHistoryByToolQueryKey, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getToolById, type AiToolDef } from "@/lib/ai-tools-config";
import { BeautifulButton } from "@/components/ui/beautiful-button";
import { OptionalServiceNotice } from "@/components/ui/optional-service-notice";
import { TokenBillingInfo } from "@/components/ui/token-billing-info";

export default function AiToolDetail() {
  const params = useParams<{ toolId: string }>();
  const toolId = params.toolId ?? "";
  const builtInTool = getToolById(toolId);
  const queryClient = useQueryClient();

  const [customTool, setCustomTool] = useState<AiToolDef | null>(null);
  const [loadingTool, setLoadingTool] = useState(!builtInTool);

  useEffect(() => {
    if (builtInTool) return;
    (async () => {
      try {
        const res = await fetch(`/api/ai-tools/available`, { credentials: "include" });
        if (res.ok) {
          const allTools = await res.json();
          const found = allTools.find((t: { id: string }) => t.id === toolId);
          if (found) {
            setCustomTool({
              id: found.id,
              name: found.name,
              description: found.description,
              lessonNumber: found.lessonNumber ?? 0,
              icon: "🤖",
              fields: found.fields,
              imageInput: found.imageInput ?? "none",
              imageRequired: found.imageRequired ?? false,
            });
          }
        }
      } catch {}
      setLoadingTool(false);
    })();
  }, [toolId, builtInTool]);

  const tool = builtInTool || customTool;

  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const resultRef = useRef<HTMLDivElement>(null);

  const imageInput = tool?.imageInput ?? "none";
  const allowImage = imageInput !== "none";
  const allowMultiple = imageInput === "multiple";

  const handleImageUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files) return;
      const next: string[] = [];
      for (const file of Array.from(files)) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        next.push(base64);
      }
      setUploadedImages((prev) => (allowMultiple ? [...prev, ...next] : next.slice(0, 1)));
      e.target.value = "";
    },
    [allowMultiple],
  );

  const removeImage = useCallback((index: number) => {
    setUploadedImages((prev) => prev.filter((_, i) => i !== index));
  }, []);

  useEffect(() => {
    setUploadedImages([]);
    setInputs({});
  }, [toolId]);

  const { data: history, isLoading: historyLoading } = useGetAiToolHistoryByTool(toolId, {
    query: { queryKey: getGetAiToolHistoryByToolQueryKey(toolId), enabled: !!toolId },
  });

  const handleInputChange = useCallback((fieldName: string, value: string) => {
    setInputs((prev) => ({ ...prev, [fieldName]: value }));
  }, []);

  const handleGenerate = async () => {
    if (!tool) return;

    const hasEmptyRequired = tool.fields.some((f) => !f.optional && !inputs[f.name]?.trim());
    if (hasEmptyRequired) {
      setError("請填寫必填欄位");
      return;
    }

    if (allowImage && tool.imageRequired && uploadedImages.length === 0) {
      setError("此工具需要上傳圖片");
      return;
    }

    setIsGenerating(true);
    setResult("");
    setError("");

    try {
      const response = await fetch(`/api/ai-tools/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          toolId,
          inputs,
          images: allowImage && uploadedImages.length > 0 ? uploadedImages : undefined,
        }),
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
          } catch {
            // incomplete JSON — will be picked up in next chunk
          }
        }
      }

      queryClient.invalidateQueries({ queryKey: ["/api/ai-tools/history/" + toolId] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "生成失敗，請稍後再試");
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (result && resultRef.current) {
      resultRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [result]);

  if (loadingTool) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!tool) {
    return (
      <div className="text-center py-20 space-y-4">
        <Wand2 className="w-12 h-12 text-muted-foreground mx-auto" />
        <h2 className="text-2xl font-display font-bold text-foreground">找不到此工具</h2>
        <Link href="/tools">
          <BeautifulButton variant="primary" size="lg">返回 AI 工具區</BeautifulButton>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}>
        <Link href="/tools">
          <span className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors cursor-pointer font-medium">
            <ArrowLeft className="w-4 h-4" />
            返回 AI 工具區
          </span>
        </Link>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel p-8 sm:p-10 rounded-[2rem] relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-72 h-72 bg-gradient-to-bl from-primary/20 to-secondary/20 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none" />
        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <span className="text-4xl">{tool.icon}</span>
            {tool.lessonNumber > 0 ? (
              <span className="px-3 py-1 bg-primary/10 text-primary text-sm font-bold rounded-lg">
                第 {tool.lessonNumber} 堂
              </span>
            ) : (
              <span className="px-3 py-1 bg-teal-500/10 text-teal-600 text-sm font-bold rounded-lg">
                通用工具
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground mb-3">
            {tool.name}
          </h1>
          <p className="text-lg text-muted-foreground max-w-3xl">{tool.description}</p>
          <div className="mt-3 space-y-2">
            <OptionalServiceNotice />
            <TokenBillingInfo />
          </div>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="bg-card rounded-2xl p-6 sm:p-8 border border-border/50 shadow-lg shadow-black/[0.03]"
      >
        <h2 className="text-xl font-display font-bold text-foreground mb-6 flex items-center gap-2">
          <Wand2 className="w-5 h-5 text-primary" />
          填寫你的資料
        </h2>

        <div className="space-y-5">
          {tool.fields.map((field) => (
            <div key={field.name}>
              <label className="block text-sm font-semibold text-foreground mb-2">
                {field.label}
              </label>
              <textarea
                value={inputs[field.name] || ""}
                onChange={(e) => handleInputChange(field.name, e.target.value)}
                placeholder={field.placeholder}
                rows={3}
                className="w-full px-4 py-3 rounded-xl border border-border/60 bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all resize-none"
              />
            </div>
          ))}

          {allowImage && (
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">
                {allowMultiple ? "上傳圖片（可多張）" : "上傳圖片"}
                {tool.imageRequired ? "" : "（選填）"}
              </label>
              <div className="border-2 border-dashed border-border/60 rounded-xl p-6 text-center hover:border-primary/40 transition-colors">
                <input
                  type="file"
                  accept="image/*"
                  multiple={allowMultiple}
                  onChange={handleImageUpload}
                  className="hidden"
                  id="ai-tool-image-upload"
                />
                <label htmlFor="ai-tool-image-upload" className="cursor-pointer">
                  <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">點擊上傳圖片</p>
                </label>
              </div>
              {uploadedImages.length > 0 && (
                <div className="flex flex-wrap gap-3 mt-3">
                  {uploadedImages.map((img, i) => (
                    <div key={i} className="relative w-20 h-20 rounded-lg overflow-hidden border border-border/60">
                      <img src={img} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeImage(i)}
                        className="absolute top-1 right-1 w-5 h-5 bg-black/60 rounded-full flex items-center justify-center"
                      >
                        <X className="w-3 h-3 text-white" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {error && (
          <div className="mt-4 p-4 rounded-xl bg-destructive/10 text-destructive text-sm font-medium">
            {error}
          </div>
        )}

        <div className="mt-6">
          <BeautifulButton
            variant="primary"
            size="lg"
            className="w-full sm:w-auto gap-2"
            onClick={handleGenerate}
            isLoading={isGenerating}
            disabled={isGenerating}
          >
            <Wand2 className="w-5 h-5" />
            {isGenerating ? "AI 正在生成中..." : "生成我的成果"}
          </BeautifulButton>
        </div>
      </motion.div>

      {(result || isGenerating) && (
        <motion.div
          ref={resultRef}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-br from-primary/5 to-secondary/5 rounded-[2rem] p-6 sm:p-8 border border-primary/10"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-display font-bold text-foreground flex items-center gap-2">
              {tool.icon}
              AI 生成結果
              {isGenerating && <Loader2 className="w-5 h-5 animate-spin text-primary" />}
            </h2>
            {result && !isGenerating && (
              <CopyButton text={result} />
            )}
          </div>
          <div className="prose prose-sm max-w-none text-foreground/90 whitespace-pre-wrap leading-relaxed">
            {result || "正在生成中..."}
          </div>
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="bg-card rounded-2xl p-6 sm:p-8 border border-border/50 shadow-lg shadow-black/[0.03]"
      >
        <h2 className="text-xl font-display font-bold text-foreground mb-4 flex items-center gap-2">
          <Clock className="w-5 h-5 text-secondary" />
          歷史紀錄
        </h2>

        {historyLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 text-primary animate-spin" />
          </div>
        ) : !history || history.length === 0 ? (
          <p className="text-muted-foreground text-sm py-4">
            還沒有使用紀錄，填寫上方表單開始生成吧！
          </p>
        ) : (
          <div className="space-y-4">
            {history.map((item) => (
              <HistoryItem key={item.id} item={item} />
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200 bg-primary/10 text-primary hover:bg-primary/20"
    >
      {copied ? (
        <>
          <Check className="w-4 h-4" />
          已複製
        </>
      ) : (
        <>
          <Copy className="w-4 h-4" />
          複製全文
        </>
      )}
    </button>
  );
}

function HistoryItem({ item }: { item: { id: number; inputs: Record<string, string>; result: string; createdAt: string } }) {
  const [expanded, setExpanded] = useState(false);
  const date = new Date(item.createdAt);
  const dateStr = `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getDate()).padStart(2, "0")} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

  return (
    <div className="bg-background rounded-xl border border-border/50 overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-muted/50 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xs text-muted-foreground font-medium whitespace-nowrap">{dateStr}</span>
          <span className="text-sm text-foreground truncate">
            {item.result.slice(0, 60)}...
          </span>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0 ml-2" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0 ml-2" />
        )}
      </button>
      {expanded && (
        <div className="px-5 pb-5 border-t border-border/50">
          <div className="flex justify-end mt-3 mb-2">
            <CopyButton text={item.result} />
          </div>
          <div className="mt-2 prose prose-sm max-w-none text-foreground/90 whitespace-pre-wrap leading-relaxed">
            {item.result}
          </div>
        </div>
      )}
    </div>
  );
}
