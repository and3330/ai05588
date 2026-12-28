import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Gift = { slug: string; title: string };
type CardId = "starter" | "middle" | "entrepreneur" | "staff" | "bundle";
type SeminarOffer = { enabled: boolean; starterPriceTwd: number; middlePriceTwd: number; entrepreneurPriceTwd: number; staffPriceTwd: number; bundlePriceTwd: number; giftCourseSlugs: string[]; giftChoices: Gift[];
  hiddenCards: CardId[]; starter?: { available?: boolean } | null; middle?: { available?: boolean } | null };
const CARDS: { id: CardId; label: string }[] = [
  { id: "starter", label: "小學班" }, { id: "middle", label: "中學班" }, { id: "entrepreneur", label: "AI 創業家" }, { id: "staff", label: "AI 超級員工" }, { id: "bundle", label: "AI 大學全修班" },
];

const PAGE_PATH = "/seminar-offer";

function parse(data: unknown): SeminarOffer {
  const offer = data as Partial<SeminarOffer> | null;
  const price = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value > 0;
  if (!offer || typeof offer.enabled !== "boolean" || ![offer.starterPriceTwd, offer.middlePriceTwd, offer.entrepreneurPriceTwd, offer.staffPriceTwd, offer.bundlePriceTwd].every(price) ||
    !Array.isArray(offer.giftCourseSlugs) || !Array.isArray(offer.giftChoices) || !Array.isArray(offer.hiddenCards)) throw new Error("說明會方案資料格式無效");
  return offer as SeminarOffer;
}

/** 說明會限定方案：各方案的價格與顯示／隱藏、AI 大學全修班含哪些課、開關。只影響 /seminar-offer 這一頁的訂單。 */
export function SeminarOfferPanel() {
  const [offer, setOffer] = useState<SeminarOffer | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [entrepreneur, setEntrepreneur] = useState("");
  const [staff, setStaff] = useState("");
  const [bundle, setBundle] = useState("");
  const [starter, setStarter] = useState("");
  const [middle, setMiddle] = useState("");
  const [hidden, setHidden] = useState<CardId[]>([]);
  const [gifts, setGifts] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  function show(next: SeminarOffer) {
    setOffer(next); setEnabled(next.enabled); setEntrepreneur(String(next.entrepreneurPriceTwd));
    setStaff(String(next.staffPriceTwd)); setBundle(String(next.bundlePriceTwd)); setGifts(next.giftCourseSlugs);
    setStarter(String(next.starterPriceTwd)); setMiddle(String(next.middlePriceTwd)); setHidden(next.hiddenCards);
  }
  async function load() {
    setLoading(true); setError(""); setOffer(null);
    try {
      const response = await fetch("/api/admin/seminar-offer", { credentials: "include" });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.message || "無法讀取說明會方案");
      show(parse(data));
    } catch (e) { setError(e instanceof Error ? e.message : "無法讀取說明會方案"); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function save() {
    setSaved(false); setError("");
    const prices = [entrepreneur, staff, bundle, starter, middle].map((text) => (text.trim() ? Number(text) : NaN));
    if (prices.some((value) => !Number.isSafeInteger(value) || value <= 0)) { setError("每個價格都要填正整數（TWD 元）"); return; }
    setSaving(true);
    try {
      const response = await fetch("/api/admin/seminar-offer", {
        method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, entrepreneurPriceTwd: prices[0], staffPriceTwd: prices[1], bundlePriceTwd: prices[2], starterPriceTwd: prices[3], middlePriceTwd: prices[4], giftCourseSlugs: gifts, hiddenCards: hidden }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.message || "儲存失敗，設定沒有變更");
      show(parse(data)); setSaved(true);
    } catch (e) { setError(e instanceof Error ? e.message : "儲存失敗，設定沒有變更"); }
    finally { setSaving(false); }
  }
  async function copyLink() {
    try { await navigator.clipboard.writeText(`${window.location.origin}${PAGE_PATH}`); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { setError("無法複製，請手動複製網址"); }
  }

  const field = (id: string, label: string, value: string, set: (text: string) => void, help: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type="number" inputMode="numeric" min={1} step={1} value={value} disabled={saving}
        onChange={(event) => { set(event.target.value); setSaved(false); }} data-testid={`input-${id}`} />
      <p className="text-xs text-muted-foreground">{help}</p>
    </div>
  );

  return (
    <Card data-testid="seminar-offer-section">
      <CardHeader>
        <CardTitle className="text-lg">說明會限定方案（收單頁）</CardTitle>
        <p className="mt-1 text-sm text-muted-foreground">
          說明會結束後給學員的收單頁，可賣小學班、中學班、AI 大學全修班，另外還有單買的 AI 創業家、AI 超級員工，下面可以決定哪幾個要顯示。這裡的價格<b>只在這一頁生效</b>，
          官網售價與原本的結帳頁都不會變。小學班、中學班與 AI 大學全修班不能再用優惠碼；已購課學員買 AI 超級員工時，若原本的學員價更低，會用學員價。
        </p>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded bg-muted px-2 py-1 font-mono text-xs" data-testid="text-seminar-offer-url">{PAGE_PATH}</span>
          <Button type="button" variant="outline" size="sm" onClick={copyLink} data-testid="button-copy-seminar-offer-link">{copied ? "已複製" : "複製網址"}</Button>
          <a href={PAGE_PATH} target="_blank" rel="noreferrer" className="text-sm font-medium text-primary underline">開啟頁面</a>
        </p>
      </CardHeader>
      <CardContent className="space-y-4" aria-busy={loading || saving}>
        {loading && <p role="status" className="text-sm text-muted-foreground">讀取說明會方案中…</p>}
        {error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" data-testid="seminar-offer-error">{error}</p>}
        {!loading && !offer && <Button variant="outline" onClick={load}>重新讀取</Button>}
        {offer && (
          <form noValidate className="space-y-4" onSubmit={(event) => { event.preventDefault(); void save(); }}>
            <div className="flex items-center gap-2">
              <input id="seminar-offer-enabled" type="checkbox" className="h-4 w-4" checked={enabled} disabled={saving}
                onChange={(event) => { setEnabled(event.target.checked); setSaved(false); }} data-testid="checkbox-seminar-offer-enabled" />
              <Label htmlFor="seminar-offer-enabled">開放這一頁收單（關掉後頁面顯示未開放，也無法用這些價格付款）</Label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {field("seminar-offer-starter", "小學班（TWD 元）", starter, setStarter, "開通 AI 小學課程，另含一張選課券，學員付款後到後台選梯次。")}
              {field("seminar-offer-middle", "中學班（TWD 元）", middle, setMiddle, "開通中學班、小學班與 AI 超級員工線上課（一年）。共 2 張券：小學班 1 張、員工班通用券 1 張（實體或直播擇一）。")}
              {field("seminar-offer-entrepreneur", "AI 創業家（TWD 元）", entrepreneur, setEntrepreneur, "單買 AI 創業家的價格。")}
              {field("seminar-offer-staff", "AI 超級員工（TWD 元）", staff, setStaff, "單買 AI 超級員工的價格，實體與直播同價。")}
              {field("seminar-offer-bundle", "AI 大學全修班（TWD 元）", bundle, setBundle, "AI 創業家＋AI 超級員工，加上下面勾選的課程；線上課看一年。AI 超級大禮包由工作人員發送。")}
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">頁面上顯示的方案</legend>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {CARDS.map((entry) => (
                  <label key={entry.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="h-4 w-4" checked={!hidden.includes(entry.id)} disabled={saving} data-testid={`checkbox-seminar-show-${entry.id}`}
                      onChange={(event) => { setHidden((current) => event.target.checked ? current.filter((id) => id !== entry.id) : [...current.filter((id) => id !== entry.id), entry.id]); setSaved(false); }} />
                    {entry.label}
                  </label>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">沒勾的方案不會出現在頁面上，也無法用說明會價格付款。</p>
              {!hidden.includes("starter") && offer.starter?.available !== true && (
                <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="seminar-offer-starter-warning">
                  小學班目前無法在這一頁販售：需要一個上架中、含選課券（實體或直播）的AI 小學方案。請到方案管理確認後再回來看；在那之前頁面上的小學班會顯示「目前未開放」。
                </p>
              )}
              {!hidden.includes("middle") && offer.middle?.available !== true && (
                <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="seminar-offer-middle-warning">
                  中學班目前無法在這一頁販售：需要上架中、含選課券的中學班方案，小學班的選課券方案，以及 AI 超級員工課程與錄播設定。請到方案管理確認。
                </p>
              )}
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">AI 大學全修班另外包含的課程</legend>
              {offer.giftChoices.map((gift) => (
                <label key={gift.slug} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="h-4 w-4" checked={gifts.includes(gift.slug)} disabled={saving} data-testid={`checkbox-seminar-gift-${gift.slug}`}
                    onChange={(event) => { setGifts((current) => event.target.checked ? [...current.filter((slug) => slug !== gift.slug), gift.slug] : current.filter((slug) => slug !== gift.slug)); setSaved(false); }} />
                  {gift.title}
                </label>
              ))}
              <p className="text-xs text-muted-foreground">勾選的課付款後一起開通一年，訂單上各列一筆 0 元。小學班就是「AI 小學」課程。</p>
            </fieldset>
            <Button type="submit" disabled={saving} data-testid="button-save-seminar-offer">{saving ? "儲存中…" : "儲存說明會方案"}</Button>
            {saved && <p role="status" className="text-sm text-muted-foreground" data-testid="seminar-offer-saved">說明會方案已儲存。</p>}
          </form>
        )}
      </CardContent>
    </Card>
  );
}
