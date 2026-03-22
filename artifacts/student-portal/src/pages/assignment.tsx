import React from "react";
import { Link, useParams, useLocation } from "wouter";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Save,
  Send,
  Loader2,
  CheckCircle2,
  Briefcase,
  Users,
  Lightbulb,
  DollarSign,
  Cpu,
  Settings2,
  TrendingUp,
} from "lucide-react";
import {
  useGetAssignment,
  useSaveAssignment,
  getGetAssignmentQueryKey,
  getGetAssignmentsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { BeautifulButton } from "@/components/ui/beautiful-button";

const FIELDS = [
  {
    key: "currentWork" as const,
    label: "你目前的工作 / 技能",
    placeholder: "例如：行銷企劃、平面設計、業務銷售、學生...",
    icon: Briefcase,
    description: "描述你目前的工作角色或主要技能",
  },
  {
    key: "targetAudience" as const,
    label: "你想服務的客群",
    placeholder: "例如：中小企業主、自媒體創作者、電商賣家...",
    icon: Users,
    description: "你的一人公司想要幫助什麼樣的人？",
  },
  {
    key: "painPoint" as const,
    label: "你能解決的問題",
    placeholder: "例如：幫助店家用 AI 做社群內容、自動化客服回覆...",
    icon: Lightbulb,
    description: "結合你的技能和 AI，你能解決什麼痛點？",
  },
  {
    key: "monetization" as const,
    label: "你的變現方式",
    placeholder: "例如：接案服務、線上課程、數位產品、顧問諮詢...",
    icon: DollarSign,
    description: "你計畫如何將你的服務轉化為收入？",
  },
];

const SCORE_FIELDS = [
  {
    key: "aiSkillScore" as const,
    label: "AI 工具熟練度",
    icon: Cpu,
    description: "你目前對 AI 工具（如 ChatGPT、Claude 等）的掌握程度",
  },
  {
    key: "systemScore" as const,
    label: "自動化系統建構能力",
    icon: Settings2,
    description: "你建立自動化工作流程的經驗與能力",
  },
  {
    key: "passiveIncomeScore" as const,
    label: "被動收入實現進度",
    icon: TrendingUp,
    description: "你目前離建立被動收入有多近？",
  },
];

type FormData = {
  currentWork: string;
  targetAudience: string;
  painPoint: string;
  monetization: string;
  aiSkillScore: number;
  systemScore: number;
  passiveIncomeScore: number;
};

export default function AssignmentPage() {
  const params = useParams<{ lessonId: string }>();
  const lessonId = Number(params.lessonId) || 0;
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const { data: existingAssignment, isLoading } = useGetAssignment(lessonId, {
    query: {
      queryKey: getGetAssignmentQueryKey(lessonId),
      enabled: lessonId > 0,
      retry: false,
    },
  });

  const [form, setForm] = React.useState<FormData>({
    currentWork: "",
    targetAudience: "",
    painPoint: "",
    monetization: "",
    aiSkillScore: 5,
    systemScore: 3,
    passiveIncomeScore: 2,
  });

  const [showSummary, setShowSummary] = React.useState(false);
  const [saveMessage, setSaveMessage] = React.useState("");

  React.useEffect(() => {
    if (existingAssignment) {
      setForm({
        currentWork: existingAssignment.currentWork,
        targetAudience: existingAssignment.targetAudience,
        painPoint: existingAssignment.painPoint,
        monetization: existingAssignment.monetization,
        aiSkillScore: existingAssignment.aiSkillScore,
        systemScore: existingAssignment.systemScore,
        passiveIncomeScore: existingAssignment.passiveIncomeScore,
      });
      if (existingAssignment.status === "submitted") {
        setShowSummary(true);
      }
    }
  }, [existingAssignment]);

  const saveMutation = useSaveAssignment({
    mutation: {
      onSuccess: (data) => {
        queryClient.invalidateQueries({
          queryKey: getGetAssignmentQueryKey(lessonId),
        });
        queryClient.invalidateQueries({
          queryKey: getGetAssignmentsQueryKey(),
        });
        if (data.status === "submitted") {
          setShowSummary(true);
        } else {
          setSaveMessage("已暫存成功！");
          setTimeout(() => setSaveMessage(""), 3000);
        }
      },
    },
  });

  const handleSave = (status: "draft" | "submitted") => {
    saveMutation.mutate({
      data: { lessonId, status, ...form },
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  if (showSummary) {
    return (
      <SummaryView
        form={form}
        lessonNumber={existingAssignment?.lessonNumber ?? 1}
        onEdit={() => setShowSummary(false)}
        onBack={() => setLocation("/dashboard")}
      />
    );
  }

  return (
    <div className="space-y-8 pb-12">
      <motion.div
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
      >
        <Link href={`/lessons/lesson-${lessonId}`}>
          <span className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors cursor-pointer font-medium">
            <ArrowLeft className="w-4 h-4" />
            返回課程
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
          <span className="inline-block px-3 py-1 bg-primary/10 text-primary text-sm font-bold rounded-lg mb-4">
            第 {existingAssignment?.lessonNumber ?? lessonId} 堂作業
          </span>
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-foreground mb-3">
            人生定位草稿
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl">
            透過以下問題，幫你梳理出你的 AI
            一人公司定位。不需要完美答案，先寫下來再慢慢調整。
          </p>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="space-y-6"
      >
        {FIELDS.map((field, idx) => (
          <motion.div
            key={field.key}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + idx * 0.08 }}
            className="bg-card rounded-2xl p-6 sm:p-8 border border-border/50 shadow-lg shadow-black/[0.03]"
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <field.icon className="w-5 h-5" />
              </div>
              <label className="text-lg font-display font-bold text-foreground">
                {field.label}
              </label>
            </div>
            <p className="text-sm text-muted-foreground mb-4 ml-[52px]">
              {field.description}
            </p>
            <textarea
              className="w-full min-h-[100px] p-4 rounded-xl border border-border/60 bg-background text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all resize-y"
              placeholder={field.placeholder}
              value={form[field.key]}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, [field.key]: e.target.value }))
              }
            />
          </motion.div>
        ))}

        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="bg-card rounded-2xl p-6 sm:p-8 border border-border/50 shadow-lg shadow-black/[0.03]"
        >
          <h2 className="text-xl font-display font-bold text-foreground mb-6">
            自我評分
          </h2>
          <div className="space-y-8">
            {SCORE_FIELDS.map((sf) => (
              <div key={sf.key}>
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-8 h-8 rounded-lg bg-secondary/10 flex items-center justify-center text-secondary">
                    <sf.icon className="w-4 h-4" />
                  </div>
                  <span className="font-bold text-foreground">{sf.label}</span>
                  <span className="ml-auto text-2xl font-display font-bold text-primary">
                    {form[sf.key]}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mb-3 ml-11">
                  {sf.description}
                </p>
                <div className="ml-11">
                  <input
                    type="range"
                    min={0}
                    max={10}
                    value={form[sf.key]}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        [sf.key]: Number(e.target.value),
                      }))
                    }
                    className="w-full h-2 bg-muted rounded-full appearance-none cursor-pointer accent-primary"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground mt-1">
                    <span>0 — 完全不會</span>
                    <span>10 — 非常熟練</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </motion.div>

      {saveMessage && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed top-4 right-4 z-50 bg-green-500 text-white px-6 py-3 rounded-xl shadow-lg font-medium flex items-center gap-2"
        >
          <CheckCircle2 className="w-5 h-5" />
          {saveMessage}
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="flex flex-col sm:flex-row gap-4 pt-4"
      >
        <BeautifulButton
          variant="secondary"
          size="lg"
          className="gap-2"
          onClick={() => handleSave("draft")}
          disabled={saveMutation.isPending}
        >
          {saveMutation.isPending ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Save className="w-5 h-5" />
          )}
          暫存草稿
        </BeautifulButton>
        <BeautifulButton
          variant="primary"
          size="lg"
          className="gap-2"
          onClick={() => handleSave("submitted")}
          disabled={saveMutation.isPending}
        >
          {saveMutation.isPending ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Send className="w-5 h-5" />
          )}
          提交作業
        </BeautifulButton>
      </motion.div>
    </div>
  );
}

function SummaryView({
  form,
  lessonNumber,
  onEdit,
  onBack,
}: {
  form: FormData;
  lessonNumber: number;
  onEdit: () => void;
  onBack: () => void;
}) {
  return (
    <div className="space-y-8 pb-12">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center py-8"
      >
        <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-10 h-10 text-green-600" />
        </div>
        <h1 className="text-3xl font-display font-bold text-foreground mb-2">
          作業提交成功！
        </h1>
        <p className="text-muted-foreground text-lg">
          以下是你的第 {lessonNumber} 堂課成果摘要
        </p>
      </motion.div>

      <SummaryCard form={form} lessonNumber={lessonNumber} />

      <div className="flex flex-col sm:flex-row gap-4 justify-center">
        <BeautifulButton variant="secondary" size="lg" onClick={onEdit}>
          修改作業
        </BeautifulButton>
        <BeautifulButton variant="primary" size="lg" onClick={onBack}>
          返回課程總覽
        </BeautifulButton>
      </div>
    </div>
  );
}

export function SummaryCard({
  form,
  lessonNumber,
  compact,
}: {
  form: {
    currentWork: string;
    targetAudience: string;
    painPoint: string;
    monetization: string;
    aiSkillScore: number;
    systemScore: number;
    passiveIncomeScore: number;
  };
  lessonNumber: number;
  compact?: boolean;
}) {
  const avgScore = Math.round(
    ((form.aiSkillScore + form.systemScore + form.passiveIncomeScore) / 30) *
      100,
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-[2rem] border border-border/50 shadow-xl shadow-black/[0.05] overflow-hidden"
    >
      <div className="bg-gradient-to-r from-primary to-secondary p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-white/80 text-sm font-medium">
              第 {lessonNumber} 堂成果
            </span>
            <h3 className="text-xl font-display font-bold mt-1">
              我的 AI 一人公司定位
            </h3>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
            <span className="text-2xl font-display font-bold">{avgScore}%</span>
          </div>
        </div>
      </div>

      <div className={`p-6 ${compact ? "space-y-3" : "space-y-5"}`}>
        {[
          { label: "我的技能", value: form.currentWork, icon: Briefcase },
          { label: "目標客群", value: form.targetAudience, icon: Users },
          { label: "解決的問題", value: form.painPoint, icon: Lightbulb },
          { label: "變現方式", value: form.monetization, icon: DollarSign },
        ].map((item) => (
          <div key={item.label} className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0 mt-0.5">
              <item.icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
                {item.label}
              </span>
              <p
                className={`text-foreground ${compact ? "text-sm" : ""} ${
                  item.value ? "" : "text-muted-foreground italic"
                }`}
              >
                {item.value || "（尚未填寫）"}
              </p>
            </div>
          </div>
        ))}

        <div className="pt-4 border-t border-border/50">
          <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide block mb-3">
            自我評分概況
          </span>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "AI 技能", score: form.aiSkillScore },
              { label: "系統建構", score: form.systemScore },
              { label: "被動收入", score: form.passiveIncomeScore },
            ].map((s) => (
              <div
                key={s.label}
                className="text-center p-3 rounded-xl bg-muted/50"
              >
                <div className="text-2xl font-display font-bold text-primary">
                  {s.score}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
