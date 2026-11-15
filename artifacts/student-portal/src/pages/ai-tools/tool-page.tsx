import React from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { useGetMe, getGetMeQueryKey, useGenerateArkImage, useGenerateArkVideo, useGetArkVideoStatus } from "@workspace/api-client-react";
import type { ArkImageRequestToolType, ArkImageRequestSize } from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Coins,
  Loader2,
  Download,
  ImageIcon,
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
  Clock,
} from "lucide-react";

interface ToolConfig {
  id: string;
  name: string;
  description: string;
  toolType: "text-to-image" | "text-to-multi-image" | "ref-image-to-image" | "image-expand-multi" | "multi-image-fusion" | "text-image-to-video";
  showImageUpload: boolean;
  multipleImages: boolean;
  showImageCount: boolean;
  showResolution: boolean;
  showDuration: boolean;
  isVideo: boolean;
}

const toolConfigs: Record<string, ToolConfig> = {
  "text-to-image": {
    id: "text-to-image",
    name: "文字生圖",
    description: "輸入文字描述，AI 會為您生成一張精美的 2K 高畫質圖片。描述越詳細，生成效果越好。",
    toolType: "text-to-image",
    showImageUpload: false,
    multipleImages: false,
    showImageCount: false,
    showResolution: false,
    showDuration: false,
    isVideo: false,
  },
  "text-to-multi-image": {
    id: "text-to-multi-image",
    name: "文字生多圖",
    description: "輸入文字描述，一次生成多張不同風格的圖片。可選擇生成 1~4 張。",
    toolType: "text-to-multi-image",
    showImageUpload: false,
    multipleImages: false,
    showImageCount: true,
    showResolution: false,
    showDuration: false,
    isVideo: false,
  },
  "ref-image-to-image": {
    id: "ref-image-to-image",
    name: "參考圖像生圖",
    description: "上傳一張參考圖片搭配文字描述，AI 會根據參考圖片的風格和內容生成全新的創意圖片。",
    toolType: "ref-image-to-image",
    showImageUpload: true,
    multipleImages: false,
    showImageCount: false,
    showResolution: false,
    showDuration: false,
    isVideo: false,
  },
  "image-expand-multi": {
    id: "image-expand-multi",
    name: "圖像擴展多圖",
    description: "上傳一張參考圖片，AI 會生成多張基於原圖的衍生變化圖片。",
    toolType: "image-expand-multi",
    showImageUpload: true,
    multipleImages: false,
    showImageCount: true,
    showResolution: false,
    showDuration: false,
    isVideo: false,
  },
  "multi-image-fusion": {
    id: "multi-image-fusion",
    name: "多圖融合",
    description: "上傳多張參考圖片，AI 會將它們融合在一起，生成全新的創意作品。",
    toolType: "multi-image-fusion",
    showImageUpload: true,
    multipleImages: true,
    showImageCount: true,
    showResolution: false,
    showDuration: false,
    isVideo: false,
  },
  "text-image-to-video": {
    id: "text-image-to-video",
    name: "文字/圖片生影片",
    description: "輸入文字描述（可選上傳圖片），選擇解析度和時長，AI 會為您生成精彩影片。",
    toolType: "text-image-to-video",
    showImageUpload: true,
    multipleImages: true,
    showImageCount: false,
    showResolution: true,
    showDuration: true,
    isVideo: true,
  },
};

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function ToolPage({ toolId }: { toolId: string }) {
  const config = toolConfigs[toolId];
  const queryClient = useQueryClient();
  const { data: user } = useGetMe();

  const [prompt, setPrompt] = React.useState("");
  const [imageCount, setImageCount] = React.useState(2);
  const [imageSize, setImageSize] = React.useState<string>("2048x2048");
  const [videoAspectRatio, setVideoAspectRatio] = React.useState<string>("16:9");
  const [resolution] = React.useState<"720p">("720p");
  const [durationSeconds, setDurationSeconds] = React.useState(5);
  const [referenceVideoUrl, setReferenceVideoUrl] = React.useState("");
  const [generateAudio, setGenerateAudio] = React.useState(true);
  const [uploadedImages, setUploadedImages] = React.useState<string[]>([]);
  const [generatedImages, setGeneratedImages] = React.useState<string[]>([]);
  const taskStorageKey = `arkVideoTaskId:${toolId}`;
  const [videoTaskId, setVideoTaskIdState] = React.useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(taskStorageKey);
    } catch {
      return null;
    }
  });
  const setVideoTaskId = React.useCallback(
    (id: string | null) => {
      setVideoTaskIdState(id);
      if (typeof window === "undefined") return;
      try {
        if (id) {
          window.localStorage.setItem(taskStorageKey, id);
        } else {
          window.localStorage.removeItem(taskStorageKey);
        }
      } catch {
        // ignore quota / private mode errors
      }
    },
    [taskStorageKey],
  );
  const [finalVideoResult, setFinalVideoResult] = React.useState<{
    status: "completed" | "failed";
    videoUrl?: string | null;
    errorMessage?: string | null;
  } | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  // Images sent through 創意工坊 finish a minute or more later; until then this is the job being waited on.
  const [imageJobId, setImageJobId] = React.useState<number | null>(null);
  const { data: imageConfig } = useQuery({
    queryKey: ["arkImageConfig"],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<{ creditsPerImage: number }> => {
      const res = await fetch("/api/ark/images/config", { credentials: "include" });
      if (!res.ok) throw new Error("config");
      return res.json();
    },
  });
  const { data: imageJob } = useQuery({
    queryKey: ["arkImageJob", imageJobId],
    enabled: imageJobId !== null,
    refetchInterval: imageJobId !== null ? 4000 : false,
    queryFn: async (): Promise<{ status: "processing" | "completed" | "failed"; images: string[]; errorMessage: string | null }> => {
      const res = await fetch(`/api/ark/images/${imageJobId}`, { credentials: "include" });
      if (!res.ok) throw new Error("status");
      return res.json();
    },
  });
  React.useEffect(() => {
    if (!imageJob || imageJob.status === "processing") return;
    if (imageJob.status === "completed") {
      setGeneratedImages(imageJob.images);
      setError(null);
    } else {
      setError(imageJob.errorMessage ? `${imageJob.errorMessage}（積分已退回）` : "生成失敗，積分已退回");
    }
    setImageJobId(null);
    queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
  }, [imageJob, queryClient]);

  const imageMutation = useGenerateArkImage({
    mutation: {
      onSuccess: (data) => {
        const pending = (data as { status?: string }).status === "processing";
        if (pending) setImageJobId(data.generationId);
        else setGeneratedImages(data.images);
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        setError(null);
      },
      onError: (err) => {
        const msg = err instanceof Error && "data" in err
          ? (err as { data?: { message?: string } }).data?.message
          : undefined;
        setError(msg || "生成失敗，請稍後再試");
      },
    },
  });

  const videoMutation = useGenerateArkVideo({
    mutation: {
      onSuccess: (data) => {
        setVideoTaskId(data.taskId);
        setFinalVideoResult(null);
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        setError(null);
      },
      onError: (err) => {
        const msg = err instanceof Error && "data" in err
          ? (err as { data?: { message?: string } }).data?.message
          : undefined;
        setError(msg || "生成失敗，請稍後再試");
      },
    },
  });

  const isPolling = !!videoTaskId;
  const { data: videoStatus } = useGetArkVideoStatus(videoTaskId ?? "", {
    query: {
      queryKey: ["arkVideoStatus", videoTaskId],
      enabled: isPolling,
      refetchInterval: isPolling ? 5000 : false,
    },
  });

  React.useEffect(() => {
    if (videoStatus?.status === "completed" || videoStatus?.status === "failed") {
      setFinalVideoResult({
        status: videoStatus.status,
        videoUrl: videoStatus.videoUrl,
        errorMessage: videoStatus.errorMessage,
      });
      setVideoTaskId(null);
    }
  }, [videoStatus?.status, videoStatus?.videoUrl, videoStatus?.errorMessage]);

  if (!config) {
    return (
      <div className="text-center py-20">
        <p className="text-muted-foreground">找不到此工具</p>
        <Link href="/ai-tools">
          <span className="text-primary mt-4 inline-block cursor-pointer">返回工具列表</span>
        </Link>
      </div>
    );
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const newImages: string[] = [];
    for (const file of Array.from(files)) {
      const base64 = await fileToBase64(file);
      newImages.push(base64);
    }
    if (config.multipleImages) {
      setUploadedImages((prev) => [...prev, ...newImages]);
    } else {
      setUploadedImages(newImages.slice(0, 1));
    }
  };

  const removeImage = (index: number) => {
    setUploadedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const calculateCost = () => {
    if (config.isVideo) {
      return Math.ceil(8 * durationSeconds * 10) / 10;
    }
    const count = config.showImageCount ? imageCount : 1;
    return count * (imageConfig?.creditsPerImage ?? 3);
  };

  const handleGenerate = () => {
    setError(null);
    setGeneratedImages([]);

    if (!prompt.trim()) {
      setError("請輸入文字描述");
      return;
    }

    if (config.showImageUpload && !config.isVideo && uploadedImages.length === 0) {
      setError("請上傳參考圖片");
      return;
    }

    if (config.isVideo) {
      const trimmedVideoUrl = referenceVideoUrl.trim();
      if (trimmedVideoUrl && !/^https?:\/\//i.test(trimmedVideoUrl)) {
        setError("參考影片網址必須是 http(s) 開頭");
        return;
      }
      videoMutation.mutate({
        data: {
          prompt: prompt.trim(),
          referenceImages: uploadedImages.length > 0 ? uploadedImages : undefined,
          referenceVideoUrl: trimmedVideoUrl || undefined,
          generateAudio,
          resolution,
          durationSeconds,
          aspectRatio: videoAspectRatio as "1:1" | "16:9" | "9:16" | "4:3" | "3:4",
        },
      });
    } else {
      imageMutation.mutate({
        data: {
          toolType: config.toolType as ArkImageRequestToolType,
          prompt: prompt.trim(),
          imageCount: config.showImageCount ? imageCount : undefined,
          referenceImages: uploadedImages.length > 0 ? uploadedImages : undefined,
          size: imageSize as ArkImageRequestSize,
        },
      });
    }
  };

  const isLoading = imageMutation.isPending || videoMutation.isPending || imageJobId !== null;
  const cost = calculateCost();
  const hasEnoughCredits = (user?.credits ?? 0) >= cost;

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link href="/ai-tools">
          <span className="p-2 rounded-xl hover:bg-muted transition-colors cursor-pointer">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </span>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">
            {config.name}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {config.description}
          </p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 border border-amber-200">
          <Coins className="w-5 h-5 text-amber-600" />
          <span className="font-bold text-amber-700">
            {user?.credits ?? 0} 點
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">
              文字描述 (Prompt)
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="請描述您想要生成的內容..."
              className="w-full h-32 px-4 py-3 rounded-xl border border-border bg-white text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none transition-all"
            />
          </div>

          {config.showImageUpload && (
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">
                {config.multipleImages ? "上傳參考圖片（可多張）" : config.isVideo ? "上傳參考圖片（選填）" : "上傳參考圖片"}
              </label>
              <div className="border-2 border-dashed border-border rounded-xl p-6 text-center hover:border-primary/40 transition-colors">
                <input
                  type="file"
                  accept="image/*"
                  multiple={config.multipleImages}
                  onChange={handleImageUpload}
                  className="hidden"
                  id="image-upload"
                />
                <label htmlFor="image-upload" className="cursor-pointer">
                  <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">
                    點擊上傳圖片
                  </p>
                </label>
              </div>
              {uploadedImages.length > 0 && (
                <div className="flex flex-wrap gap-3 mt-3">
                  {uploadedImages.map((img, i) => (
                    <div key={i} className="relative w-20 h-20 rounded-lg overflow-hidden border border-border">
                      <img src={img} alt="" className="w-full h-full object-cover" />
                      <button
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

          {config.showImageCount && (
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">
                生成數量
              </label>
              <div className="flex gap-2">
                {[1, 2, 3, 4].map((n) => (
                  <button
                    key={n}
                    onClick={() => setImageCount(n)}
                    className={`flex-1 py-2.5 rounded-xl font-medium transition-all ${
                      imageCount === n
                        ? "bg-primary text-white shadow-md"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    {n} 張
                  </button>
                ))}
              </div>
            </div>
          )}

          {!config.isVideo && (
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">
                圖片尺寸
              </label>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { value: "2048x2048", label: "1:1", desc: "2048×2048" },
                  { value: "2560x1440", label: "橫向", desc: "2560×1440" },
                  { value: "1440x2560", label: "直向", desc: "1440×2560" },
                  { value: "2880x1920", label: "3:2 橫", desc: "2880×1920" },
                  { value: "1920x2880", label: "2:3 直", desc: "1920×2880" },
                  { value: "1920x1920", label: "標準", desc: "1920×1920" },
                ] as const).map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setImageSize(opt.value)}
                    className={`py-2.5 px-2 rounded-xl font-medium transition-all text-center ${
                      imageSize === opt.value
                        ? "bg-primary text-white shadow-md"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    <div className="text-sm">{opt.label}</div>
                    <div className="text-xs mt-0.5 opacity-80">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {config.showResolution && (
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">
                影片比例
              </label>
              <div className="grid grid-cols-3 gap-2 mb-4">
                {([
                  { value: "16:9", label: "16:9", desc: "橫向" },
                  { value: "9:16", label: "9:16", desc: "直向" },
                  { value: "1:1", label: "1:1", desc: "正方" },
                  { value: "4:3", label: "4:3", desc: "傳統" },
                  { value: "3:4", label: "3:4", desc: "直立" },
                ] as const).map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setVideoAspectRatio(opt.value)}
                    className={`py-2.5 px-2 rounded-xl font-medium transition-all text-center ${
                      videoAspectRatio === opt.value
                        ? "bg-primary text-white shadow-md"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    <div className="text-sm">{opt.label}</div>
                    <div className="text-xs mt-0.5 opacity-80">{opt.desc}</div>
                  </button>
                ))}
              </div>
              <div className="rounded-xl bg-muted/50 border border-border/60 px-4 py-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">解析度</span>
                  <span className="font-bold">720p</span>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-muted-foreground">計費</span>
                  <span className="font-bold">8 點/秒</span>
                </div>
              </div>
            </div>
          )}

          {config.isVideo && (
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">
                參考影片網址（選填）
              </label>
              <input
                type="url"
                value={referenceVideoUrl}
                onChange={(e) => setReferenceVideoUrl(e.target.value)}
                placeholder="https://... 貼上一段參考影片的網址"
                className="w-full px-4 py-3 rounded-xl border border-border bg-white text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
              <p className="text-xs text-muted-foreground mt-1.5">
                可放置一段公開可下載的 mp4 網址，作為運鏡／風格參考
              </p>
            </div>
          )}

          {config.isVideo && (
            <div className="flex items-start justify-between gap-3 p-4 rounded-xl border border-border/60 bg-card">
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground">自動配音</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  由模型自動加入符合情境的音效與背景音樂
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={generateAudio}
                onClick={() => setGenerateAudio((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors ${
                  generateAudio ? "bg-primary" : "bg-muted-foreground/30"
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform translate-y-0.5 ${
                    generateAudio ? "translate-x-[1.4rem]" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          )}

          {config.showDuration && (
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">
                影片時長：{durationSeconds} 秒
              </label>
              <input
                type="range"
                min="1"
                max="12"
                step="1"
                value={durationSeconds}
                onChange={(e) => setDurationSeconds(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-1">
                <span>1 秒</span>
                <span>12 秒</span>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-destructive/10 text-destructive text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          <div className="flex items-center justify-between p-4 rounded-xl bg-muted/50 border border-border/60">
            <div className="text-sm">
              <span className="text-muted-foreground">預估費用：</span>
              <span className="font-bold text-foreground">{cost} 點積分</span>
            </div>
            {!hasEnoughCredits && (
              <span className="text-xs text-destructive font-medium">積分不足</span>
            )}
          </div>

          <button
            onClick={handleGenerate}
            disabled={isLoading || !hasEnoughCredits}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-primary to-primary/90 text-white font-bold shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300"
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin" />
                生成中...
              </span>
            ) : (
              "開始生成"
            )}
          </button>
        </div>

        <div>
          <h2 className="text-lg font-bold text-foreground mb-4">生成結果</h2>

          {imageJobId !== null && (
            <div className="flex flex-col items-center justify-center py-16 rounded-2xl border border-border bg-white" data-testid="image-waiting">
              <Loader2 className="w-12 h-12 text-primary animate-spin mb-4" />
              <p className="text-muted-foreground font-medium">圖片生成中，大約需要 1 到 3 分鐘</p>
              <p className="text-xs text-muted-foreground mt-2">可以先離開這一頁，完成後會出現在生成紀錄；失敗會自動退回積分</p>
            </div>
          )}

          {videoTaskId && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-16 rounded-2xl border border-border bg-white"
            >
              <Loader2 className="w-12 h-12 text-primary animate-spin mb-4" />
              <p className="text-muted-foreground font-medium">影片生成中，請稍候...</p>
              <p className="text-xs text-muted-foreground mt-2">系統會自動檢查進度</p>
            </motion.div>
          )}

          {finalVideoResult?.status === "completed" && finalVideoResult.videoUrl && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="rounded-2xl border border-border bg-white overflow-hidden"
            >
              <video
                src={finalVideoResult.videoUrl}
                controls
                className="w-full rounded-t-2xl"
              />
              <div className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-2 text-green-600">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="text-sm font-medium">影片生成完成</span>
                </div>
                <a
                  href={finalVideoResult.videoUrl}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-sm text-primary hover:underline"
                >
                  <Download className="w-4 h-4" />
                  下載
                </a>
              </div>
            </motion.div>
          )}

          {finalVideoResult?.status === "failed" && (
            <div className="flex flex-col items-center justify-center py-16 rounded-2xl border border-destructive/20 bg-destructive/5">
              <AlertCircle className="w-12 h-12 text-destructive mb-4" />
              <p className="text-destructive font-medium">影片生成失敗</p>
              <p className="text-xs text-muted-foreground mt-2">
                {finalVideoResult.errorMessage || "請稍後再試"}
              </p>
            </div>
          )}

          {generatedImages.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              {generatedImages.map((url, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.1 }}
                  className="rounded-2xl border border-border bg-white overflow-hidden group"
                >
                  <img
                    src={url}
                    alt={`生成圖片 ${i + 1}`}
                    className="w-full aspect-square object-cover"
                  />
                  <div className="p-3 flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">圖片 {i + 1}</span>
                    <a
                      href={url}
                      download={`generated-${i + 1}.png`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-primary hover:underline"
                    >
                      <Download className="w-3 h-3" />
                      下載
                    </a>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}

          {!videoTaskId && !finalVideoResult && imageJobId === null && generatedImages.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 rounded-2xl border-2 border-dashed border-border/60 bg-muted/20">
              <ImageIcon className="w-16 h-16 text-muted-foreground/30 mb-4" />
              <p className="text-muted-foreground text-sm">
                生成結果將顯示在這裡
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
