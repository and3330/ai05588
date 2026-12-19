import { Download, ExternalLink } from "lucide-react";

export function safeAttachmentUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function LessonAttachments({ contents }: {
  contents: { id: number; type: string; title: string; body: string }[];
}) {
  const attachments = contents.filter(content => content.type === "attachment");
  if (!attachments.length) return null;
  return (
    <section aria-labelledby="lesson-attachments-heading" className="bg-card rounded-2xl border border-border p-5 sm:p-7 space-y-4">
      <h2 id="lesson-attachments-heading" className="text-xl font-bold flex items-center gap-2">
        <Download aria-hidden="true" className="w-5 h-5 text-primary" />教材附件下載
      </h2>
      <ul className="space-y-3">
        {attachments.map(attachment => {
          const href = safeAttachmentUrl(attachment.body);
          return (
            <li key={attachment.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/40 p-4">
              <span className="min-w-0 break-words font-medium">{attachment.title}</span>
              {href ? (
                <a href={href} target="_blank" rel="noopener noreferrer"
                  aria-label={`下載 ${attachment.title}（在新分頁開啟）`}
                  className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                  下載附件<ExternalLink aria-hidden="true" className="h-4 w-4" />
                </a>
              ) : <span className="text-sm text-muted-foreground">連結暫時無法使用，請聯絡老師</span>}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">附件會在新分頁開啟；若顯示檔案預覽，請使用該頁的下載功能。</p>
    </section>
  );
}
