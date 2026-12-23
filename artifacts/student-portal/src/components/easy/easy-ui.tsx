import React from "react";
import { Link } from "wouter";
import { AlertCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "main" | "plain" | "quiet";
const TONES: Record<Tone, string> = {
  main: "border-primary bg-primary text-primary-foreground",
  plain: "border-primary bg-card text-primary",
  quiet: "border-border bg-card text-foreground",
};
const bigClass = (tone: Tone, className?: string) => cn(
  "flex min-h-[3.6rem] w-full items-center justify-center gap-3 rounded-2xl border-[3px] px-4 py-3 text-center text-xl font-black leading-snug transition-transform active:translate-y-0.5 disabled:opacity-60",
  "focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-amber-500",
  TONES[tone], className,
);

export function BigButton({ tone = "plain", className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return <button type="button" className={bigClass(tone, className)} {...props} />;
}

/** `external` leaves the portal (LINE, maps), so it opens in a new tab. */
export function BigLink({ tone = "plain", href, external, className, children, ...props }: {
  tone?: Tone; href: string; external?: boolean; className?: string; children: React.ReactNode; "data-testid"?: string;
}) {
  if (external) return <a href={href} target="_blank" rel="noopener noreferrer" className={bigClass(tone, className)} {...props}>{children}</a>;
  return <Link href={href} className={bigClass(tone, className)} {...props}>{children}</Link>;
}

export function EasyCard({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("overflow-hidden rounded-3xl border-2 border-border bg-card", className)} {...props} />;
}

export function EasyTitle({ children }: { children: React.ReactNode }) {
  return <h1 className="break-words text-2xl font-black leading-snug tracking-normal">{children}</h1>;
}

export function EasyLoading() {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-16 text-lg font-bold">
      <Loader2 className="h-12 w-12 animate-spin text-primary" aria-hidden />請稍等一下…
    </div>
  );
}

export function EasyError({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <EasyCard className="space-y-4 p-5" role="alert">
      <p className="flex items-start gap-3 text-lg font-bold">
        <AlertCircle className="mt-0.5 h-7 w-7 shrink-0 text-red-600" aria-hidden />{message || "現在讀不到資料，請再試一次。"}
      </p>
      {onRetry && <BigButton tone="main" onClick={onRetry}>再試一次</BigButton>}
    </EasyCard>
  );
}
