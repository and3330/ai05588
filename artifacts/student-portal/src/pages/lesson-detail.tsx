import React from "react";
import { Link, useParams, useLocation } from "wouter";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Clock,
  Loader2,
  BookOpen,
  Zap,
  Users,
  Rocket,
  AlertTriangle,
  Shield,
  TrendingUp,
  Compass,
  Map,
  CheckCircle2,
  PenLine,
  MessageCircle,
  Star,
  Wand2,
  Image as ImageIcon,
  ZoomIn,
  X,
  Presentation,
  ArrowRight,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetLessonBySlug,
  useGetLessons,
  useCompleteLesson,
  getGetLessonsQueryKey,
  getGetLessonBySlugQueryKey,
} from "@workspace/api-client-react";
import { BeautifulButton } from "@/components/ui/beautiful-button";
import { VimeoPlayer } from "@/components/vimeo-player";
import { SlideViewer } from "@/components/slide-viewer";
import { getToolById } from "@/lib/ai-tools-config";

const ICON_MAP: Record<string, React.ElementType> = {
  zap: Zap,
  users: Users,
  rocket: Rocket,
  "alert-triangle": AlertTriangle,
  shield: Shield,
  "trending-up": TrendingUp,
  compass: Compass,
  map: Map,
  star: Star,
};

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 300, damping: 24 },
  },
};

function resolveImageUrl(imageUrl: string) {
  const baseUrl = import.meta.env.VITE_API_BASE_URL || "";
  if (imageUrl.startsWith("http")) return imageUrl;
  if (imageUrl.startsWith("/objects/")) return `${baseUrl}/api/storage${imageUrl}`;
  return `${baseUrl}/api/storage/objects/${imageUrl}`;
}

export default function LessonDetail() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { data: lesson, isLoading, isError, error } = useGetLessonBySlug(slug);
  const errorPayload =
    (error as { response?: { data?: { code?: string; requiresUpgrade?: boolean; message?: string } } } | null)
      ?.response?.data ?? null;
  const tierLocked =
    errorPayload?.code === "TIER_LOCKED" || errorPayload?.requiresUpgrade === true;
  const { data: allLessons } = useGetLessons();
  const [showAssignmentReminder, setShowAssignmentReminder] = React.useState(false);
  const [justCompleted, setJustCompleted] = React.useState(false);
  const completeMutation = useCompleteLesson({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetLessonsQueryKey() });
        queryClient.invalidateQueries({
          queryKey: getGetLessonBySlugQueryKey(slug),
        });
        if (lesson?.requireAssignment) {
          setShowAssignmentReminder(true);
        } else {
          setJustCompleted(true);
        }
      },
    },
  });
  const [lightboxImage, setLightboxImage] = React.useState<{ url: string; title: string } | null>(null);

  React.useEffect(() => {
    setJustCompleted(false);
    setShowAssignmentReminder(false);
  }, [slug]);

  const nextLesson = React.useMemo(() => {
    if (!lesson || !allLessons) return null;
    // Stay within the same course series — never cross over to another course
    // that happens to share the next lessonNumber. Lessons without a course
    // (legacy/orphan data) have no series to advance within.
    if (lesson.courseId == null) return null;
    const sameCourse = allLessons.filter((l) => l.courseId === lesson.courseId);
    const sorted = sameCourse.sort((a, b) => a.lessonNumber - b.lessonNumber);
    const idx = sorted.findIndex((l) => l.id === lesson.id);
    return idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : null;
  }, [lesson, allLessons]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  if (tierLocked) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center mx-auto mb-5">
          <Star className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-3xl font-black mb-3">This lesson requires the Full Plan</h1>
        <p className="text-muted-foreground mb-6">
          You're on the Starter Plan. Upgrade for just $101 more to unlock every advanced lesson, mentorship, and 400 extra credits.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/upgrade">
            <BeautifulButton variant="primary" size="lg">
              Upgrade to Full — $101 <ArrowRight className="w-4 h-4 ml-1" />
            </BeautifulButton>
          </Link>
          <Link href="/dashboard">
            <BeautifulButton variant="outline" size="lg">
              Back to courses
            </BeautifulButton>
          </Link>
        </div>
      </div>
    );
  }

  if (isError || !lesson) {
    return (
      <div className="text-center py-20 space-y-4">
        <BookOpen className="w-12 h-12 text-muted-foreground mx-auto" />
        <h2 className="text-2xl font-display font-bold text-foreground">
          找不到此課程
        </h2>
        <p className="text-muted-foreground">此課程可能尚未開放或不存在。</p>
        <Link href="/dashboard">
          <BeautifulButton variant="primary" size="lg">
            返回課程總覽
          </BeautifulButton>
        </Link>
      </div>
    );
  }

  const subtitles = lesson.contents.filter((c) => c.type === "subtitle");
  const keypoints = lesson.contents.filter((c) => c.type === "keypoint");
  const images = lesson.contents.filter((c) => c.type === "image");
  const totalSections = subtitles.length + keypoints.length;
  const matchingTool = lesson.aiToolId ? getToolById(lesson.aiToolId) : undefined;
  const slides = lesson.slides || [];

  return (
    <div className="space-y-8 pb-12">
      <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}>
        <Link href={lesson.courseSlug ? `/courses/${lesson.courseSlug}` : "/dashboard"}>
          <span className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors cursor-pointer font-medium">
            <ArrowLeft className="w-4 h-4" />
            {lesson.courseTitle ? `返回「${lesson.courseTitle}」` : "返回課程總覽"}
          </span>
        </Link>
      </motion.div>

      {lesson.vimeoUrl && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
        >
          <VimeoPlayer url={lesson.vimeoUrl} />
        </motion.div>
      )}

      {slides.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <SlideViewer slides={slides} lessonTitle={lesson.title} />
        </motion.div>
      )}

      {lesson.googleSlidesUrl && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
          className="space-y-3"
        >
          <h2 className="text-xl font-display font-bold text-foreground flex items-center gap-2">
            <Presentation className="w-5 h-5 text-primary" />
            課程簡報
          </h2>
          <div className="rounded-2xl overflow-hidden border border-border/50 shadow-lg shadow-black/[0.03] bg-card">
            <iframe
              src={lesson.googleSlidesUrl.includes("/embed") ? lesson.googleSlidesUrl : `${lesson.googleSlidesUrl.replace(/\/edit.*$|\/pub.*$|\/$/, "")}/embed?start=false&loop=false&delayms=3000`}
              className="w-full aspect-[16/9]"
              allowFullScreen
              title={`${lesson.title} 簡報`}
            />
          </div>
        </motion.div>
      )}

      {lesson.gammaUrl && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.14 }}
          className="space-y-3"
        >
          <h2 className="text-xl font-display font-bold text-foreground flex items-center gap-2">
            <Presentation className="w-5 h-5 text-accent" />
            Gamma 簡報
          </h2>
          <div className="rounded-2xl overflow-hidden border border-border/50 shadow-lg shadow-black/[0.03] bg-card">
            <iframe
              src={lesson.gammaUrl.includes("/embed/") ? lesson.gammaUrl : lesson.gammaUrl.replace("/docs/", "/embed/")}
              className="w-full"
              style={{ aspectRatio: "16/9", minHeight: "500px" }}
              allowFullScreen
              title={`${lesson.title} Gamma 簡報`}
            />
          </div>
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel p-8 sm:p-10 rounded-[2rem] relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-72 h-72 bg-gradient-to-bl from-primary/20 to-secondary/20 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none" />
        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-3 mb-4">
            {lesson.courseTitle && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-accent/10 text-accent text-sm font-bold rounded-lg">
                <BookOpen className="w-3.5 h-3.5" />
                {lesson.courseTitle}
              </span>
            )}
            <span className="inline-block px-3 py-1 bg-primary/10 text-primary text-sm font-bold rounded-lg">
              第 {lesson.lessonNumber} 堂
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-secondary/10 text-secondary text-sm font-medium rounded-lg">
              <Clock className="w-3.5 h-3.5" />
              {lesson.duration}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-foreground mb-4">
            {lesson.title}
          </h1>
          <p className="text-lg text-muted-foreground max-w-3xl leading-relaxed">
            {lesson.summary}
          </p>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="bg-card rounded-2xl p-5 border border-border/50 shadow-sm"
      >
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-muted-foreground">
            學習進度
          </span>
          <span className="text-sm font-bold text-primary">
            0 / {totalSections} 區塊
          </span>
        </div>
        <div className="mt-3 h-2.5 bg-muted rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-primary to-secondary rounded-full w-0 transition-all duration-500" />
        </div>
      </motion.div>

      {subtitles.length > 0 && (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="space-y-6"
        >
          <h2 className="text-xl font-display font-bold text-foreground flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            課程內容
          </h2>

          {subtitles.map((item, idx) => {
            const IconComp = item.icon ? ICON_MAP[item.icon] : BookOpen;
            return (
              <motion.div
                key={item.id}
                variants={itemVariants}
                className="bg-card rounded-2xl p-6 sm:p-8 border border-border/50 shadow-lg shadow-black/[0.03] relative overflow-hidden group hover:border-primary/20 transition-colors"
              >
                <div className="absolute top-0 left-0 w-1.5 h-full bg-gradient-to-b from-primary to-secondary rounded-r-full" />
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0 group-hover:scale-110 transition-transform">
                    {IconComp && <IconComp className="w-6 h-6" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs font-bold text-primary/60 uppercase tracking-wide">
                        Part {idx + 1}
                      </span>
                    </div>
                    <h3 className="text-xl font-display font-bold text-foreground mb-3">
                      {item.title}
                    </h3>
                    <p className="text-muted-foreground leading-relaxed">
                      {item.body}
                    </p>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      {keypoints.length > 0 && (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="space-y-6"
        >
          <h2 className="text-xl font-display font-bold text-foreground flex items-center gap-2">
            <Star className="w-5 h-5 text-secondary" />
            重點摘要
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {keypoints.map((item, idx) => {
              const IconComp = item.icon ? ICON_MAP[item.icon] : CheckCircle2;
              return (
                <motion.div
                  key={item.id}
                  variants={itemVariants}
                  className="bg-card rounded-2xl p-6 border border-border/50 shadow-lg shadow-black/[0.03] hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 group"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-secondary/10 flex items-center justify-center text-secondary shrink-0 group-hover:scale-110 transition-transform">
                      {IconComp && <IconComp className="w-5 h-5" />}
                    </div>
                    <span className="text-xs font-bold text-secondary/60 uppercase tracking-wide">
                      Key Point {idx + 1}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-foreground mb-2 font-display">
                    {item.title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {item.body}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      )}

      {images.length > 0 && (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="space-y-6"
        >
          <h2 className="text-xl font-display font-bold text-foreground flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-orange-500" />
            參考圖片
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {images.map((item) => (
              <motion.div
                key={item.id}
                variants={itemVariants}
                className="bg-card rounded-2xl overflow-hidden border border-border/50 shadow-lg shadow-black/[0.03] hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 group cursor-pointer"
                onClick={() => setLightboxImage({ url: resolveImageUrl(item.body), title: item.title })}
              >
                <div className="relative">
                  <img
                    src={resolveImageUrl(item.body)}
                    alt={item.title}
                    className="w-full aspect-[16/10] object-cover"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                    <ZoomIn className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-lg" />
                  </div>
                </div>
                <div className="px-4 py-3">
                  <p className="text-sm font-medium text-foreground">{item.title}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <button
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="max-w-5xl max-h-[90vh] relative" onClick={(e) => e.stopPropagation()}>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.title}
              className="max-w-full max-h-[85vh] object-contain rounded-lg"
            />
            {lightboxImage.title && (
              <p className="text-center text-white/80 mt-3 text-sm">{lightboxImage.title}</p>
            )}
          </div>
        </div>
      )}

      {!lesson.completed && !showAssignmentReminder && !justCompleted && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="bg-gradient-to-br from-green-500/5 to-emerald-500/5 rounded-[2rem] p-8 sm:p-10 border border-green-500/20"
        >
          <h2 className="text-2xl font-display font-bold text-foreground mb-3">
            完成這堂課程
          </h2>
          <p className="text-muted-foreground mb-6 max-w-2xl">
            看完課程影片與內容後，點擊下方按鈕標記完成。
            {lesson.requireAssignment && (
              <span className="block mt-2 text-amber-600 font-medium">
                📝 提醒：這堂課需要繳交作業，才能解鎖下一堂課喔！
              </span>
            )}
          </p>
          <BeautifulButton
            variant="primary"
            size="lg"
            className="gap-2"
            disabled={completeMutation.isPending}
            onClick={() => completeMutation.mutate({ id: lesson.id })}
          >
            <CheckCircle2 className="w-5 h-5" />
            {completeMutation.isPending ? "處理中..." : "我已完成這堂課"}
          </BeautifulButton>
        </motion.div>
      )}

      {justCompleted && !showAssignmentReminder && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 24 }}
          className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 rounded-[2rem] p-8 sm:p-10 border border-green-500/30"
        >
          <div className="flex items-center gap-4 mb-4">
            <div className="w-14 h-14 rounded-full bg-green-500/20 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-7 h-7 text-green-600" />
            </div>
            <div>
              <h2 className="text-2xl font-display font-bold text-foreground">
                恭喜完成這堂課！🎉
              </h2>
              <p className="text-muted-foreground mt-1">
                {nextLesson ? "繼續保持，前往下一堂課吧！" : "你已完成所有課程，太棒了！"}
              </p>
            </div>
          </div>
          {nextLesson && (
            <BeautifulButton
              variant="primary"
              size="lg"
              className="gap-2"
              onClick={() => setLocation(`/lessons/${nextLesson.slug}`)}
            >
              往下一堂課：第 {nextLesson.lessonNumber} 堂
              <ArrowRight className="w-5 h-5" />
            </BeautifulButton>
          )}
        </motion.div>
      )}

      {showAssignmentReminder && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 24 }}
          className="bg-gradient-to-br from-amber-500/10 to-orange-500/10 rounded-[2rem] p-8 sm:p-10 border border-amber-500/30"
        >
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0">
              {matchingTool ? <Wand2 className="w-7 h-7 text-amber-600" /> : <PenLine className="w-7 h-7 text-amber-600" />}
            </div>
            <div className="flex-1">
              <h2 className="text-2xl font-display font-bold text-foreground mb-2">
                課程已完成！別忘了交作業 ✏️
              </h2>
              <p className="text-muted-foreground mb-6 max-w-2xl text-base leading-relaxed">
                恭喜你完成這堂課！不過要記得，<span className="text-amber-700 font-bold">交完作業才能開啟下一堂課</span>喔！{matchingTool ? `趕快去使用「${matchingTool.name}」完成作業吧 💪` : "趕快去完成作業吧 💪"}
              </p>
              <BeautifulButton
                variant="primary"
                size="lg"
                className="gap-2"
                onClick={() => setLocation(matchingTool ? `/tools/${matchingTool.id}` : `/assignments/${lesson.id}`)}
              >
                {matchingTool ? <Wand2 className="w-5 h-5" /> : <PenLine className="w-5 h-5" />}
                {matchingTool ? `前往做作業：${matchingTool.name}` : "立即前往交作業"}
              </BeautifulButton>
            </div>
          </div>
        </motion.div>
      )}

      {lesson.completed && !showAssignmentReminder && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          {lesson.requireAssignment && !lesson.submitted ? (
            <div className="bg-gradient-to-br from-amber-500/10 to-orange-500/10 rounded-[2rem] p-6 sm:p-8 border border-amber-500/30">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0">
                  {matchingTool ? <Wand2 className="w-6 h-6 text-amber-600" /> : <PenLine className="w-6 h-6 text-amber-600" />}
                </div>
                <div>
                  <h3 className="text-lg font-display font-bold text-foreground">
                    課程已完成，但還沒交作業
                  </h3>
                  <p className="text-sm text-amber-700 font-medium mt-1">
                    交完作業才能解鎖下一堂課喔！
                  </p>
                  <BeautifulButton
                    variant="primary"
                    size="sm"
                    className="gap-2 mt-4"
                    onClick={() => setLocation(matchingTool ? `/tools/${matchingTool.id}` : `/assignments/${lesson.id}`)}
                  >
                    {matchingTool ? <Wand2 className="w-4 h-4" /> : <PenLine className="w-4 h-4" />}
                    {matchingTool ? `前往做作業：${matchingTool.name}` : "前往交作業"}
                  </BeautifulButton>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 rounded-[2rem] p-6 sm:p-8 border border-green-500/30">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-green-500/20 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <h3 className="text-lg font-display font-bold text-foreground">
                    已完成此堂課程
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {lesson.submitted
                      ? "作業已繳交，下一堂課已解鎖，繼續前進吧！"
                      : "下一堂課已解鎖，繼續前進吧！"}
                  </p>
                </div>
              </div>
              {nextLesson && (
                <BeautifulButton
                  variant="primary"
                  size="sm"
                  className="gap-2 mt-4"
                  onClick={() => setLocation(`/lessons/${nextLesson.slug}`)}
                >
                  往下一堂課：第 {nextLesson.lessonNumber} 堂
                  <ArrowRight className="w-4 h-4" />
                </BeautifulButton>
              )}
            </div>
          )}
        </motion.div>
      )}

      {(lesson.requireAssignment || matchingTool) && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-gradient-to-br from-primary/5 to-secondary/5 rounded-[2rem] p-8 sm:p-10 border border-primary/10"
        >
          <h2 className="text-2xl font-display font-bold text-foreground mb-3">
            延伸學習
          </h2>
          <p className="text-muted-foreground mb-8 max-w-2xl">
            {matchingTool
              ? "透過 AI 工具完成本堂作業，鞏固你的理解。"
              : "完成作業鞏固你的理解，或向 AI 助教提問來解答你的疑惑。"}
          </p>
          <div className="flex flex-col sm:flex-row gap-4 flex-wrap">
            {matchingTool ? (
              <BeautifulButton
                variant="primary"
                size="lg"
                className="gap-2"
                onClick={() => setLocation(`/tools/${matchingTool.id}`)}
              >
                <Wand2 className="w-5 h-5" />
                前往做作業：{matchingTool.name}
              </BeautifulButton>
            ) : lesson.requireAssignment ? (
              <BeautifulButton
                variant="primary"
                size="lg"
                className="gap-2"
                onClick={() => setLocation(`/assignments/${lesson.id}`)}
              >
                <PenLine className="w-5 h-5" />
                完成我的作業
              </BeautifulButton>
            ) : null}
            <BeautifulButton
              variant="outline"
              size="lg"
              className="gap-2"
              onClick={() => setLocation("/ai-chat")}
            >
              <MessageCircle className="w-5 h-5" />
              問 AI 助教
            </BeautifulButton>
          </div>
        </motion.div>
      )}
    </div>
  );
}
