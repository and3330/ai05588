import React from "react";
import { Link } from "wouter";
import { ChevronDown, ChevronUp, PlayCircle, CheckCircle2, Circle } from "lucide-react";
import { cn } from "@/lib/utils";

interface CourseData {
  id: string;
  slug: string;
  title: string;
  enrolled: boolean;
  totalLessons: number;
  completedLessons: number;
  accessLevel?: {
    id: number | null;
    code: string;
    title: string;
  } | null;
  accessibleLessons?: number | null;
}

interface LearningStatsProps {
  courses: CourseData[];
}

export function LearningStats({ courses }: LearningStatsProps) {
  const [expanded, setExpanded] = React.useState(false);

  // Calculate stats
  const activeCourses = courses.filter(c => c.enrolled);
  const totalUnits = activeCourses.reduce((sum, c) => sum + getAvailableLessons(c), 0);
  const completedUnits = activeCourses.reduce((sum, c) => sum + getCompletedAvailableLessons(c), 0);
  
  const overallPercentage = totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0;

  if (activeCourses.length === 0) {
    return (
      <div className="mb-8 space-y-4">
        <div className="bg-card rounded-[1.5rem] p-5 shadow-sm border border-border/60 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-muted text-muted-foreground flex items-center justify-center shrink-0">
            <Circle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-foreground mb-1 text-sm sm:text-base">
              尚未有學習紀錄
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground">
              立即前往學習中心開始您的第一堂課程！
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-8 space-y-4">
      <div 
        className="bg-card rounded-[1.5rem] p-5 shadow-sm border border-border/60 cursor-pointer hover:bg-muted/30 transition-colors flex items-center justify-between"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          </div>
          <div>
            <h3 className="font-bold text-foreground mb-1 text-sm sm:text-base">
              整體學習進度 {overallPercentage}%
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground">
              已完成 {completedUnits} / {totalUnits} 堂課程單元
            </p>
          </div>
        </div>
        <div className="text-muted-foreground shrink-0 bg-muted w-8 h-8 rounded-full flex items-center justify-center">
          {expanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </div>
      </div>

      {expanded && (
        <div className="bg-card rounded-[1.5rem] p-2 shadow-sm border border-border/60 overflow-hidden animate-in slide-in-from-top-2 fade-in duration-200">
          <div className="space-y-1">
            {activeCourses.map((course, idx) => {
              const availableLessons = getAvailableLessons(course);
              const completedLessons = getCompletedAvailableLessons(course);
              const progress = availableLessons > 0
                ? Math.round((completedLessons / availableLessons) * 100)
                : 0;
              const isCompleted = progress === 100;
              const inProgress = progress > 0 && progress < 100;

              return (
                <div key={course.id || idx} className="p-3 sm:p-4 hover:bg-muted/50 rounded-xl transition-colors">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-sm sm:text-base text-foreground truncate mb-1">
                        {course.title}
                      </h4>
                      <div className="flex items-center gap-2 text-xs font-medium">
                        {isCompleted ? (
                          <span className="text-green-600 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> 已完課
                          </span>
                        ) : inProgress ? (
                          <span className="text-blue-600 flex items-center gap-1">
                            <PlayCircle className="w-3.5 h-3.5" /> 學習中
                          </span>
                        ) : (
                          <span className="text-muted-foreground flex items-center gap-1">
                            <Circle className="w-3.5 h-3.5" /> 未開始
                          </span>
                        )}
                        <span className="text-muted-foreground/40">•</span>
                        <span className="text-muted-foreground">
                          {completedLessons} / {availableLessons} 單元
                        </span>
                      </div>
                    </div>
                    <Link href={`/courses/${course.slug}`}>
                      <span className="shrink-0 px-3 py-1.5 bg-primary/10 text-primary hover:bg-primary/20 transition-colors rounded-lg text-xs font-bold cursor-pointer">
                        {isCompleted ? "複習" : "上課"}
                      </span>
                    </Link>
                  </div>
                  
                  {/* Progress bar */}
                  <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                    <div 
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        isCompleted ? "bg-green-500" : "bg-blue-500"
                      )}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function getAvailableLessons(course: CourseData) {
  return typeof course.accessibleLessons === "number"
    ? course.accessibleLessons
    : course.totalLessons;
}

function getCompletedAvailableLessons(course: CourseData) {
  const availableLessons = getAvailableLessons(course);
  return course.accessLevel
    ? Math.min(course.completedLessons, availableLessons)
    : course.completedLessons;
}
