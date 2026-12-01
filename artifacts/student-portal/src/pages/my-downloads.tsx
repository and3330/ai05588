import React from "react";
import { Download, FileDown, Loader2 } from "lucide-react";

/**
 * Lists paid digital editions and current course gifts. Each file request rechecks access.
 */
type Lang = "zh" | "en";
interface Item {
  orderNo: string; lang: Lang; productName: string; paidAt: string | null;
  source?: "purchase" | "course_bonus"; grantedAt?: string | null; courseTitle?: string | null;
  files: Array<{ id: number; displayName: string; fileName: string; sizeBytes: number }>;
}

const SUPPORT_EMAIL = "service@cms-edu.com";
const TEXT: Record<Lang, { edition: string; bought: string; order: string; download: string; none: string; refund: string; license: string; help: string }> = {
  zh: {
    edition: "中文版", bought: "購買日期", order: "訂單編號", download: "下載", none: "檔案準備中，請稍後再回來，或來信詢問。",
    refund: "數位商品一經售出，恕不退款。", license: "本技能包僅授權購買者本人或其公司內部使用，不得轉售。", help: "客服信箱",
  },
  en: {
    edition: "English edition", bought: "Purchased", order: "Order no.", download: "Download", none: "Files are being prepared. Please check back later or email us.",
    refund: "Digital product. All sales are final; no refunds.",
    license: "Licensed for the buyer's personal use or internal use within the buyer's own company only. Resale is not permitted.", help: "Support",
  },
};

const fileSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export default function MyDownloads() {
  const [items, setItems] = React.useState<Item[] | null>(null);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    let controller: AbortController | undefined;
    const refresh = () => {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      fetch("/api/digital-downloads", { credentials: "include", signal: current.signal })
        .then(async (res) => {
          if (!res.ok) throw new Error(res.status === 401 ? "請重新登入後再試。" : "讀取失敗，請重新整理頁面。");
          return res.json() as Promise<{ items: Item[] }>;
        })
        .then((data) => { if (!current.signal.aborted) { setItems(data.items || []); setError(""); } })
        .catch((e: Error) => { if (!current.signal.aborted) { setError(e.message); setItems([]); } });
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => { controller?.abort(); window.removeEventListener("focus", refresh); };
  }, []);

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-display font-bold text-foreground flex items-center gap-2">
          <FileDown className="w-6 h-6 text-primary" />我的下載
        </h1>
        <p className="text-sm text-muted-foreground mt-1">您購買的數位商品與課程附贈檔案都在這裡，可以隨時回來重新下載。</p>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-700 px-4 py-3 text-sm">{error}</div>}

      {items === null ? (
        <div role="status" aria-label="正在載入下載項目" className="flex items-center justify-center py-24"><Loader2 aria-hidden="true" className="w-8 h-8 text-primary animate-spin" /></div>
      ) : items.length === 0 && !error ? (
        <div className="bg-white border border-border rounded-2xl p-10 text-center text-muted-foreground">
          目前沒有可下載的數位商品。如果您剛完成購課或付款，請稍等一分鐘後重新整理；仍然沒有出現請來信 <a className="text-primary hover:underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>。
        </div>
      ) : (
        items.map((item) => {
          const t = TEXT[item.lang] ?? TEXT.zh;
          const isGift = item.source === "course_bonus";
          return (
            <section key={item.orderNo} className="bg-white border border-border rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-foreground">{item.productName}</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {t.edition} · {isGift ? (item.lang === "en" ? "Included with your AI Super Operator course" : `${item.courseTitle || "AI 超級主理人"}課程附贈`) : (
                    <>{t.bought} {item.paidAt ? new Date(item.paidAt).toLocaleDateString(item.lang === "en" ? "en-US" : "zh-TW", { timeZone: "Asia/Taipei" }) : "—"}
                      {" · "}{t.order} <span className="font-mono">{item.orderNo}</span></>
                  )}
                </p>
              </div>
              {item.files.length === 0 ? <p className="text-sm text-amber-700">{t.none}</p> : (
                <ul className="space-y-2">
                  {item.files.map((file) => (
                    <li key={file.id} className="flex items-center gap-3 border border-border rounded-xl px-4 py-3">
                      <span className="flex-1 min-w-0">
                        <span className="block truncate font-medium text-foreground">{file.displayName}</span>
                        <span className="block text-xs text-muted-foreground">{fileSize(file.sizeBytes)}</span>
                      </span>
                      <a href={`/api/digital-downloads/files/${file.id}`}
                        aria-label={`${t.download} ${file.displayName}`}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors shrink-0">
                        <Download className="w-4 h-4" />{t.download}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              <div className="text-xs text-muted-foreground space-y-1 border-t border-border pt-3">
                {!isGift && <p>{t.refund}</p>}
                <p>{t.license}</p>
                <p>{t.help}：<a className="text-primary hover:underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
