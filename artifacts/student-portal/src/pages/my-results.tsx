import React from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { Award, Loader2, BookOpen, ArrowRight } from "lucide-react";
import { useGetAssignments } from "@workspace/api-client-react";
import { SummaryCard } from "./assignment";
import { BeautifulButton } from "@/components/ui/beautiful-button";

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

export default function MyResults() {
  const { data: assignments, isLoading } = useGetAssignments();

  const submitted = assignments?.filter((a) => a.status === "submitted") ?? [];
  const drafts = assignments?.filter((a) => a.status === "draft") ?? [];

  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel p-8 sm:p-10 rounded-[2rem] relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-primary/20 to-secondary/20 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
        <div className="relative z-10">
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-foreground flex items-center gap-3">
            <Award className="w-9 h-9 text-primary" />
            我的成果
          </h1>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl">
            這裡收集了你在每堂課完成的作業成果。每一份成果都是你建立 AI
            AI 創業的重要里程碑。
          </p>
        </div>
      </motion.div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
      ) : submitted.length === 0 && drafts.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center py-16 space-y-4"
        >
          <BookOpen className="w-16 h-16 text-muted-foreground/40 mx-auto" />
          <h2 className="text-xl font-display font-bold text-foreground">
            還沒有完成任何作業
          </h2>
          <p className="text-muted-foreground max-w-md mx-auto">
            前往課程完成學習後，提交你的作業就能在這裡看到成果摘要。
          </p>
          <Link href="/dashboard">
            <BeautifulButton variant="primary" size="lg" className="mt-4 gap-2">
              前往課程
              <ArrowRight className="w-4 h-4" />
            </BeautifulButton>
          </Link>
        </motion.div>
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="space-y-8"
        >
          {submitted.length > 0 && (
            <div className="space-y-6">
              <h2 className="text-xl font-display font-bold text-foreground">
                已提交的成果（{submitted.length}）
              </h2>
              {submitted.map((a) => (
                <motion.div key={a.id} variants={itemVariants}>
                  <Link href={`/assignments/${a.lessonId}`}>
                    <div className="cursor-pointer hover:opacity-90 transition-opacity">
                      <SummaryCard
                        form={{
                          currentWork: a.currentWork,
                          targetAudience: a.targetAudience,
                          painPoint: a.painPoint,
                          monetization: a.monetization,
                          aiSkillScore: a.aiSkillScore,
                          systemScore: a.systemScore,
                          passiveIncomeScore: a.passiveIncomeScore,
                        }}
                        lessonNumber={a.lessonNumber}
                        compact
                      />
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}

          {drafts.length > 0 && (
            <div className="space-y-6">
              <h2 className="text-xl font-display font-bold text-foreground text-muted-foreground">
                草稿中（{drafts.length}）
              </h2>
              {drafts.map((a) => (
                <motion.div key={a.id} variants={itemVariants}>
                  <Link href={`/assignments/${a.lessonId}`}>
                    <div className="cursor-pointer opacity-70 hover:opacity-100 transition-opacity border-2 border-dashed border-border rounded-[2rem] p-1">
                      <SummaryCard
                        form={{
                          currentWork: a.currentWork,
                          targetAudience: a.targetAudience,
                          painPoint: a.painPoint,
                          monetization: a.monetization,
                          aiSkillScore: a.aiSkillScore,
                          systemScore: a.systemScore,
                          passiveIncomeScore: a.passiveIncomeScore,
                        }}
                        lessonNumber={a.lessonNumber}
                        compact
                      />
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
