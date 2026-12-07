import React from "react";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowDown, ArrowLeft, ArrowUp, CloudDownload, Download, FileDown, Loader2, Mail, Pencil, Plus, Send, Trash2, Upload } from "lucide-react";
import { BeautifulButton } from "@/components/ui/beautiful-button";

/**
 * 後台：數位商品／電子書。
 * 賣的是「下載權」，不是課程：在這裡新增商品不會多出課程，買家也不會被開通任何課程。
 * 檔案放在私有儲存，買家只能登入會員後台的「我的下載」下載。
 */
type Lang = "zh" | "en";
type Status = "draft" | "active" | "archived";

interface ProductRow {
  id: number; slug: string; name: string; nameEn: string | null; priceUsdCents: number; priceTwd?: number | null; status: Status;
  langZhEnabled: boolean; langEnEnabled: boolean; sortOrder: number; soldCount: number; fileCounts: Record<Lang, number>;
}
interface FileRow { id: number; lang: Lang; displayName: string; fileName: string; sizeBytes: number }
interface Detail {
  product: Omit<ProductRow, "soldCount" | "fileCounts">;
  files: FileRow[];
  templates: Array<{ lang: Lang; subject: string; body: string }>;
  emailVariables: Array<{ key: string; desc: string }>;
  defaultEmails: Record<Lang, { subject: string; body: string }>;
  downloadUrl: string;
  checkoutUrls: Partial<Record<Lang, string>>;
  importHost?: string;
}
interface GatewayMode { stripe: "test" | "live" | "missing"; airwallex: "demo" | "prod" | "missing"; environment: "development" | "production" }
interface PurchaseRow {
  id: number; orderNo: string; lang: Lang; status: "paid" | "refunded" | "duplicate"; priceUsdCents: number; priceTwd?: number | null; currency?: string;
  buyerName: string; buyerEmail: string; accountExisting: boolean | null; paidAt: string | null; gateway?: "airwallex" | "stripe" | "ecpay" | "newebpay";
  emailStatus: string | null; emailSentAt: string | null;
}

const LANG_LABEL: Record<Lang, string> = { zh: "中文版", en: "英文版" };
const STATUS_LABEL: Record<Status, string> = { draft: "草稿（未上架）", active: "上架中", archived: "已下架" };
const STATUS_CLASS: Record<Status, string> = {
  draft: "bg-amber-100 text-amber-800", active: "bg-emerald-100 text-emerald-700", archived: "bg-muted text-muted-foreground",
};
const PURCHASE_LABEL: Record<PurchaseRow["status"], string> = { paid: "已付款", refunded: "已退款", duplicate: "重複付款（待退款）" };
const MAIL_LABEL: Record<string, string> = {
  pending: "排隊中", processing: "寄送中", retry: "等待重試", sent: "已寄出", failed: "寄送失敗", needs_review: "需人工確認",
};
const INPUT = "w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground";

const usd = (cents: number) => `US$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
const fileSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const dateTime = (value: string | null) => (value ? new Date(value).toLocaleString("zh-TW", { timeZone: "Asia/Taipei" }) : "—");

/** Every non-OK answer becomes a visible message, including an expired login. */
async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method, credentials: "include",
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { message?: string }).message || (res.status === 401 ? "登入已過期，請重新登入後再試" : `操作失敗（${res.status}）`));
  }
  return data as T;
}

const emptyForm = { name: "", nameEn: "", slug: "", priceUsd: "", priceTwd: "", langZhEnabled: true, langEnEnabled: false };

const STRIPE_MODE: Record<GatewayMode["stripe"], string> = { test: "測試金鑰", live: "正式金鑰（會扣真錢）", missing: "未設定" };
const AIRWALLEX_MODE: Record<GatewayMode["airwallex"], string> = { demo: "測試環境（demo）", prod: "正式環境（會扣真錢）", missing: "未設定" };

/**
 * 頁面最上方：目前兩個金流是測試還是正式。伺服器只回「test／live／demo／prod／missing」
 * 這幾個字，不含任何金鑰內容。開發環境接到正式金流時，數位商品結帳會被擋下，這裡說明要改什麼。
 */
function GatewayModeBanner() {
  const [mode, setMode] = React.useState<GatewayMode | null>(null);
  React.useEffect(() => {
    api<GatewayMode>("/api/admin/digital-products/gateway-mode").then(setMode).catch(() => setMode(null));
  }, []);
  if (!mode) return null;
  const dev = mode.environment === "development";
  const stripeBlocked = dev && mode.stripe === "live";
  const airwallexBlocked = dev && mode.airwallex === "prod";
  const warn = stripeBlocked || airwallexBlocked;
  return (
    <div role="status" className={`rounded-xl border px-4 py-3 text-sm ${warn ? "border-amber-300 bg-amber-50 text-amber-900" : "border-border bg-muted/30 text-foreground"}`}>
      <div className="flex flex-wrap gap-x-6 gap-y-1">
        <span>這個環境：<strong>{dev ? "開發（測試用）" : "正式站"}</strong></span>
        <span>Stripe：<strong>{STRIPE_MODE[mode.stripe]}</strong></span>
        <span>Airwallex：<strong>{AIRWALLEX_MODE[mode.airwallex]}</strong></span>
      </div>
      {warn && (
        <div className="mt-2 space-y-1">
          <p>開發環境接的是正式金流，測試付款會扣到真錢，所以數位商品的結帳已先擋下（買家會看到無法付款的說明）。要測試請先在 Replit 的 Secrets（開發環境）改成測試設定，改完重新啟動：</p>
          {stripeBlocked && <p>・Stripe：把 <code>STRIPE_SECRET_KEY</code> 換成 <code>sk_test_</code> 開頭的測試金鑰，<code>STRIPE_PUBLISHABLE_KEY</code> 換成 <code>pk_test_</code> 開頭，<code>STRIPE_WEBHOOK_SECRET</code> 換成測試模式的 webhook 密鑰。</p>}
          {airwallexBlocked && <p>・Airwallex：把 <code>AIRWALLEX_ENV</code> 改成 <code>demo</code>，<code>AIRWALLEX_CLIENT_ID</code>、<code>AIRWALLEX_API_KEY</code>、<code>AIRWALLEX_WEBHOOK_SECRET</code> 換成 demo 帳號的那一組。</p>}
          <p>改好後這一列會顯示「測試金鑰」「測試環境」。正式站不受這個保護影響。</p>
        </div>
      )}
    </div>
  );
}

export default function AdminDigitalProducts() {
  const { data: user } = useGetMe();
  const [products, setProducts] = React.useState<ProductRow[] | null>(null);
  const [maxFileBytes, setMaxFileBytes] = React.useState(200 * 1024 * 1024);
  const [listError, setListError] = React.useState("");
  const [editingId, setEditingId] = React.useState<number | "new" | null>(null);

  const loadList = React.useCallback(async () => {
    try {
      const data = await api<{ products: ProductRow[]; maxFileBytes: number }>("/api/admin/digital-products");
      setProducts(data.products); setMaxFileBytes(data.maxFileBytes); setListError("");
    } catch (e) { setListError((e as Error).message); setProducts([]); }
  }, []);
  React.useEffect(() => { loadList(); }, [loadList]);

  if (!user || user.role !== "admin") return null;

  if (editingId !== null) {
    return <Editor id={editingId} maxFileBytes={maxFileBytes}
      onCreated={(id) => { setEditingId(id); loadList(); }}
      onBack={() => { setEditingId(null); loadList(); }} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground flex items-center gap-2">
            <FileDown className="w-6 h-6 text-primary" />數位商品／電子書
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            賣的是檔案下載，不是課程：在這裡新增商品不會多出課程。買家付款後到會員後台「我的下載」下載，並收到一封您設定的信。
          </p>
        </div>
        <BeautifulButton variant="primary" size="sm" className="gap-2" onClick={() => setEditingId("new")}>
          <Plus className="w-4 h-4" />新增數位商品
        </BeautifulButton>
      </div>

      <GatewayModeBanner />

      {listError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-700 px-4 py-3 text-sm">{listError}</div>}

      {products === null ? (
        <div className="flex items-center justify-center py-24"><Loader2 className="w-8 h-8 text-primary animate-spin" /></div>
      ) : products.length === 0 ? (
        <div className="bg-white border border-border rounded-2xl p-10 text-center text-muted-foreground">還沒有數位商品。按右上角「新增數位商品」開始。</div>
      ) : (
        <div className="bg-white border border-border rounded-2xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">名稱</th>
                <th className="px-4 py-3 font-medium">價格</th>
                <th className="px-4 py-3 font-medium">語言（檔案數）</th>
                <th className="px-4 py-3 font-medium">狀態</th>
                <th className="px-4 py-3 font-medium">已售數量</th>
                <th className="px-4 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-t border-border">
                  <td className="px-4 py-3">
                    <div className="font-medium text-foreground">{p.name}</div>
                    <div className="text-xs text-muted-foreground">{p.slug}</div>
                  </td>
                  <td className="px-4 py-3">{usd(p.priceUsdCents)}{p.priceTwd && <div className="text-xs text-muted-foreground">NT${p.priceTwd.toLocaleString()}</div>}</td>
                  <td className="px-4 py-3">
                    {([["zh", p.langZhEnabled], ["en", p.langEnEnabled]] as Array<[Lang, boolean]>).filter(([, on]) => on)
                      .map(([lang]) => `${LANG_LABEL[lang]}（${p.fileCounts[lang]}）`).join("、")}
                  </td>
                  <td className="px-4 py-3"><span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_CLASS[p.status]}`}>{STATUS_LABEL[p.status]}</span></td>
                  <td className="px-4 py-3">{p.soldCount}</td>
                  <td className="px-4 py-3 text-right">
                    <BeautifulButton variant="outline" size="sm" className="gap-1" onClick={() => setEditingId(p.id)}>
                      <Pencil className="w-3.5 h-3.5" />編輯
                    </BeautifulButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Editor({ id, maxFileBytes, onCreated, onBack }: {
  id: number | "new"; maxFileBytes: number; onCreated: (id: number) => void; onBack: () => void;
}) {
  const [detail, setDetail] = React.useState<Detail | null>(null);
  const [purchases, setPurchases] = React.useState<PurchaseRow[]>([]);
  const [form, setForm] = React.useState(emptyForm);
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);

  const say = (ok: boolean, text: string) => setMessage({ ok, text });
  const load = React.useCallback(async () => {
    if (id === "new") return;
    try {
      const data = await api<Detail>(`/api/admin/digital-products/${id}`);
      setDetail(data);
      setForm({
        name: data.product.name, nameEn: data.product.nameEn || "", slug: data.product.slug,
        priceUsd: (data.product.priceUsdCents / 100).toString(),
        priceTwd: data.product.priceTwd?.toString() ?? "",
        langZhEnabled: data.product.langZhEnabled, langEnEnabled: data.product.langEnEnabled,
      });
      const sales = await api<{ purchases: PurchaseRow[] }>(`/api/admin/digital-products/${id}/purchases`);
      setPurchases(sales.purchases);
    } catch (e) { say(false, (e as Error).message); }
  }, [id]);
  React.useEffect(() => { load(); }, [load]);

  /** Runs one action, shows its result, and reloads. */
  const run = async (action: () => Promise<string | void>) => {
    setBusy(true); setMessage(null);
    try { const text = await action(); if (text) say(true, text); await load(); }
    catch (e) { say(false, (e as Error).message); }
    finally { setBusy(false); }
  };

  const saveBasics = () => run(async () => {
    const body = { ...form, sortOrder: detail?.product.sortOrder ?? 0 };
    if (id === "new") {
      const created = await api<{ id: number }>("/api/admin/digital-products", "POST", body);
      onCreated(created.id);
      return;
    }
    await api(`/api/admin/digital-products/${id}`, "PUT", body);
    return "已儲存商品資料";
  });

  const setStatus = (status: Status) => run(async () => {
    await api(`/api/admin/digital-products/${id}/status`, "POST", { status });
    return status === "active" ? "已上架，買家現在可以購買" : "已下架，買過的人仍可下載";
  });

  const status = detail?.product.status;
  const langs = (["zh", "en"] as Lang[]).filter((lang) => (lang === "zh" ? detail?.product.langZhEnabled : detail?.product.langEnEnabled));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <button className="p-2 rounded-xl hover:bg-muted transition-colors" onClick={onBack} aria-label="回到列表"><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="text-2xl font-display font-bold text-foreground">{id === "new" ? "新增數位商品" : detail?.product.name || "數位商品"}</h1>
        {status && <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_CLASS[status]}`}>{STATUS_LABEL[status]}</span>}
        <div className="ml-auto flex gap-2">
          {status && status !== "active" && <BeautifulButton variant="primary" size="sm" disabled={busy} onClick={() => setStatus("active")}>上架</BeautifulButton>}
          {status === "active" && <BeautifulButton variant="outline" size="sm" disabled={busy} onClick={() => setStatus("archived")}>下架</BeautifulButton>}
        </div>
      </div>

      {message && (
        <div role={message.ok ? "status" : "alert"}
          className={`rounded-xl border px-4 py-3 text-sm ${message.ok ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"}`}>
          {message.text}
        </div>
      )}

      <section className="bg-white border border-border rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-foreground">基本資料</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block text-sm font-medium text-foreground">商品名稱
            <input className={`${INPUT} mt-1`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="例如：AI Agent 員工包｜初階版" />
          </label>
          <label className="block text-sm font-medium text-foreground">英文名稱（選填，英文版的信和頁面會用）
            <input className={`${INPUT} mt-1`} value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
          </label>
          <label className="block text-sm font-medium text-foreground">代碼（用在結帳網址，小寫英文、數字、連字號）
            <input className={`${INPUT} mt-1 font-mono text-sm`} value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })} placeholder="ai-employee-pack-basic" />
          </label>
          <label className="block text-sm font-medium text-foreground">價格（美金 USD）
            <input className={`${INPUT} mt-1`} inputMode="decimal" value={form.priceUsd} onChange={(e) => setForm({ ...form, priceUsd: e.target.value })} placeholder="29" />
          </label>
          <label className="block text-sm font-medium">台幣售價（綠界／藍新一次付清）
            <input className={`${INPUT} mt-1`} inputMode="numeric" value={form.priceTwd} onChange={(e) => setForm({ ...form, priceTwd: e.target.value })} placeholder="留空停用台幣付款" />
          </label>
        </div>
        <div>
          <div className="text-sm font-medium text-foreground mb-2">語言版本</div>
          <div className="flex gap-6">
            <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.langZhEnabled} onChange={(e) => setForm({ ...form, langZhEnabled: e.target.checked })} />中文版</label>
            <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.langEnEnabled} onChange={(e) => setForm({ ...form, langEnEnabled: e.target.checked })} />英文版</label>
          </div>
          <p className="text-xs text-muted-foreground mt-2">每個語言版本有自己的下載檔和購買後的信。買中文版收中文信，買英文版收英文信。</p>
        </div>
        <BeautifulButton variant="primary" size="sm" disabled={busy} onClick={saveBasics}>
          {id === "new" ? "建立商品（先存成草稿）" : "儲存基本資料"}
        </BeautifulButton>
        {id === "new" && <p className="text-xs text-muted-foreground">建立後就能上傳檔案和設定信件。新商品一律是草稿，上架前買家買不到。</p>}
      </section>

      {detail && langs.map((lang) => (
        <LangBlock key={lang} lang={lang} detail={detail} maxFileBytes={maxFileBytes} busy={busy} run={run} />
      ))}

      {detail && (
        <section className="bg-white border border-border rounded-2xl p-6 space-y-3">
          <h2 className="text-lg font-bold text-foreground">銷售紀錄（{purchases.filter((p) => p.status === "paid").length} 筆已付款）</h2>
          {purchases.length === 0 ? <p className="text-sm text-muted-foreground">還沒有人購買。</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-muted-foreground">
                  <tr><th className="py-2 pr-4 font-medium">付款時間</th><th className="py-2 pr-4 font-medium">買家</th><th className="py-2 pr-4 font-medium">版本</th>
                    <th className="py-2 pr-4 font-medium">金額</th><th className="py-2 pr-4 font-medium">狀態</th><th className="py-2 pr-4 font-medium">購買信</th><th></th></tr>
                </thead>
                <tbody>
                  {purchases.map((p) => (
                    <tr key={p.id} className="border-t border-border align-top">
                      <td className="py-2 pr-4 whitespace-nowrap">{dateTime(p.paidAt)}</td>
                      <td className="py-2 pr-4"><div>{p.buyerName}</div><div className="text-xs text-muted-foreground">{p.buyerEmail}</div><div className="text-xs text-muted-foreground font-mono">{p.orderNo}</div></td>
                      <td className="py-2 pr-4">{LANG_LABEL[p.lang]}</td>
                      <td className="py-2 pr-4">{p.currency === "TWD" && p.priceTwd != null ? `NT$${p.priceTwd.toLocaleString()}` : usd(p.priceUsdCents)}</td>
                      <td className="py-2 pr-4">{PURCHASE_LABEL[p.status]}{p.gateway && <div className="text-xs text-muted-foreground">{{ stripe: "Stripe", airwallex: "Airwallex", ecpay: "綠界", newebpay: "藍新" }[p.gateway]}</div>}</td>
                      <td className="py-2 pr-4">{p.emailStatus ? `${MAIL_LABEL[p.emailStatus] || p.emailStatus}${p.emailSentAt ? `（${dateTime(p.emailSentAt)}）` : ""}` : "—"}</td>
                      <td className="py-2 text-right">
                        {p.status !== "refunded" && (
                          <button className="text-xs text-red-600 hover:underline" disabled={busy} onClick={() => {
                            if (!confirm("標記為已退款後，這位買家就不能再下載。\n這裡只是做記錄，退款本身要到金流後台另外處理。確定嗎？")) return;
                            run(async () => { const done = await api<{ notice?: string | null }>(`/api/admin/digital-purchases/${p.id}/mark-refunded`, "POST", {}); return done?.notice ? `已標記為已退款。${done.notice}` : "已標記為已退款"; });
                          }}>標記已退款</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-muted-foreground">「重複付款」表示買家已經有這個版本卻又付了一次，需要到金流後台退款，再回來按「標記已退款」。</p>
          <p className="text-xs text-muted-foreground">已付款的訂單會同時出現在訂單中心和財務報表（分類「數位商品／電子書」，美金）；按「標記已退款」後，那一筆也會改成已退款。退款本身要到 Stripe 或 Airwallex 後台處理。</p>
        </section>
      )}
    </div>
  );
}

function LangBlock({ lang, detail, maxFileBytes, busy, run }: {
  lang: Lang; detail: Detail; maxFileBytes: number; busy: boolean; run: (action: () => Promise<string | void>) => Promise<void>;
}) {
  const productId = detail.product.id;
  const files = detail.files.filter((f) => f.lang === lang);
  const saved = detail.templates.find((t) => t.lang === lang);
  const [subject, setSubject] = React.useState(saved?.subject ?? "");
  const [body, setBody] = React.useState(saved?.body ?? "");
  const [preview, setPreview] = React.useState<{ subject: string; html: string; usedDefault: boolean } | null>(null);
  const [uploading, setUploading] = React.useState("");
  const [importUrl, setImportUrl] = React.useState("");
  const [importName, setImportName] = React.useState("");
  const importHost = detail.importHost || "gork.b-cdn.net";
  const templateBase = `/api/admin/digital-products/${productId}/email-templates/${lang}`;

  const upload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    run(async () => {
      if (!/\.(pdf|zip)$/i.test(file.name)) throw new Error("只能上傳 PDF 或 ZIP 檔");
      if (file.size > maxFileBytes) throw new Error(`檔案大小不可超過 ${Math.round(maxFileBytes / 1024 / 1024)}MB`);
      setUploading(`上傳中：${file.name}`);
      try {
        const ticket = await api<{ uploadUrl: string; storagePath: string; contentType: string }>(
          `/api/admin/digital-products/${productId}/files/upload-url`, "POST", { lang, fileName: file.name, sizeBytes: file.size });
        // The file goes straight to private storage; it never gets a public address.
        const put = await fetch(ticket.uploadUrl, { method: "PUT", headers: { "Content-Type": ticket.contentType }, body: file });
        if (!put.ok) throw new Error(`上傳失敗（${put.status}），請再試一次`);
        await api(`/api/admin/digital-products/${productId}/files`, "POST", { lang, storagePath: ticket.storagePath, fileName: file.name, displayName: file.name });
        return `已上傳 ${file.name}`;
      } finally { setUploading(""); }
    });
  };

  const move = (index: number, delta: number) => {
    const ids = files.map((f) => f.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    run(async () => { await api(`/api/admin/digital-products/${productId}/files/reorder`, "POST", { lang, ids }); });
  };

  return (
    <section className="bg-white border border-border rounded-2xl p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-bold text-foreground">{LANG_LABEL[lang]}</h2>
        {detail.checkoutUrls[lang] && (
          <div className="text-xs text-muted-foreground">結帳網址：<span className="font-mono select-all">{detail.checkoutUrls[lang]}</span></div>
        )}
      </div>

      <div className="space-y-3">
        <h3 className="font-semibold text-foreground flex items-center gap-2"><Download className="w-4 h-4" />下載檔（PDF、ZIP，每個最大 {Math.round(maxFileBytes / 1024 / 1024)}MB）</h3>
        {files.length === 0 ? <p className="text-sm text-amber-700">還沒有檔案。這個語言版本要先有檔案，商品才能上架。</p> : (
          <ul className="divide-y divide-border border border-border rounded-xl">
            {files.map((f, index) => (
              <li key={f.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="flex-1 min-w-0 truncate">{f.displayName}<span className="text-muted-foreground"> · {fileSize(f.sizeBytes)}</span></span>
                <button className="p-1 rounded hover:bg-muted disabled:opacity-30" disabled={busy || index === 0} onClick={() => move(index, -1)} aria-label="往上移"><ArrowUp className="w-4 h-4" /></button>
                <button className="p-1 rounded hover:bg-muted disabled:opacity-30" disabled={busy || index === files.length - 1} onClick={() => move(index, 1)} aria-label="往下移"><ArrowDown className="w-4 h-4" /></button>
                <a className="text-xs text-primary hover:underline" href={`/api/admin/digital-products/files/${f.id}/download`}>下載檢查</a>
                <button className="p-1 rounded hover:bg-red-50 text-red-600" disabled={busy} aria-label="刪除" onClick={() => {
                  if (!confirm(`確定要刪除「${f.displayName}」嗎？買過的人也會無法再下載這個檔案。`)) return;
                  run(async () => { await api(`/api/admin/digital-products/files/${f.id}`, "DELETE"); return "已刪除檔案"; });
                }}><Trash2 className="w-4 h-4" /></button>
              </li>
            ))}
          </ul>
        )}
        <label className={`cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-border bg-muted/30 hover:bg-muted transition-colors text-sm ${busy ? "opacity-50 pointer-events-none" : ""}`}>
          <Upload className="w-4 h-4" />{uploading || "上傳檔案"}
          <input type="file" className="hidden" accept=".pdf,.zip,application/pdf,application/zip" onChange={upload} disabled={busy} />
        </label>

        <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-2">
          <div className="text-sm font-medium text-foreground flex items-center gap-2"><CloudDownload className="w-4 h-4" />從公司 CDN 匯入（檔案已經放在 Bunny 時用）</div>
          <p className="text-xs text-muted-foreground">貼上 https://{importHost}/ 開頭、結尾是 .pdf 或 .zip 的網址。伺服器會把檔案複製一份到私有儲存，之後買家下載的是這一份；原本的網址不會被儲存，也不會出現在任何頁面或信件裡。CDN 上的原檔不會被動到。</p>
          <input className={`${INPUT} text-sm font-mono`} value={importUrl} onChange={(e) => setImportUrl(e.target.value)} placeholder={`https://${importHost}/…/檔名.pdf`} autoComplete="off" />
          <input className={`${INPUT} text-sm`} value={importName} onChange={(e) => setImportName(e.target.value)} placeholder="顯示名稱（買家看到的檔名，可留空用原檔名）" />
          <BeautifulButton variant="outline" size="sm" disabled={busy || !importUrl.trim()} onClick={() => run(async () => {
            setUploading("匯入中，大檔案需要一點時間…");
            try {
              const file = await api<{ displayName: string; sizeBytes: number }>("/api/admin/digital-products/import-from-cdn", "POST",
                { url: importUrl.trim(), slug: detail.product.slug, lang, displayName: importName.trim() });
              setImportUrl(""); setImportName("");
              return `已匯入 ${file.displayName}（${fileSize(file.sizeBytes)}）`;
            } finally { setUploading(""); }
          })}>匯入到{LANG_LABEL[lang]}</BeautifulButton>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="font-semibold text-foreground flex items-center gap-2"><Mail className="w-4 h-4" />購買後寄給買家的信（{LANG_LABEL[lang]}）</h3>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-3">
            <label className="block text-sm font-medium text-foreground">主旨
              <input className={`${INPUT} mt-1`} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={detail.defaultEmails[lang].subject} />
            </label>
            <label className="block text-sm font-medium text-foreground">內文（純文字，換行會保留）
              <textarea className={`${INPUT} mt-1 resize-y text-sm`} rows={10} value={body} onChange={(e) => setBody(e.target.value)} placeholder={detail.defaultEmails[lang].body} />
            </label>
            <p className="text-xs text-muted-foreground">主旨或內文留空時，會用系統內建的預設信（上面灰色字）。信的最下方會自動加上「前往我的下載」按鈕、不退款與授權說明、客服信箱。</p>
          </div>
          <div className="text-sm bg-muted/30 rounded-xl p-4 space-y-2 h-fit">
            <div className="font-medium text-foreground">可以用的變數</div>
            {detail.emailVariables.map((v) => (
              <div key={v.key}><code className="text-xs bg-white border border-border rounded px-1.5 py-0.5 select-all">{`{{${v.key}}}`}</code><div className="text-xs text-muted-foreground mt-0.5">{v.desc}</div></div>
            ))}
            <p className="text-xs text-muted-foreground pt-2">信裡只會放會員後台的連結（{detail.downloadUrl}），不會放檔案本身的連結。</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <BeautifulButton variant="primary" size="sm" disabled={busy} onClick={() => run(async () => {
            await api(templateBase, "PUT", { subject, body }); return `已儲存${LANG_LABEL[lang]}的信`;
          })}>儲存這封信</BeautifulButton>
          <BeautifulButton variant="outline" size="sm" disabled={busy} onClick={() => run(async () => {
            setPreview(await api(`${templateBase}/preview`, "POST", { subject, body }));
          })}>預覽</BeautifulButton>
          <BeautifulButton variant="outline" size="sm" className="gap-1" disabled={busy} onClick={() => run(async () => {
            const sent = await api<{ to: string }>(`${templateBase}/test`, "POST", { subject, body });
            return `測試信已寄到您自己的信箱：${sent.to}`;
          })}><Send className="w-3.5 h-3.5" />寄測試信給我自己</BeautifulButton>
        </div>
        {preview && (
          <div className="border border-border rounded-xl overflow-hidden">
            <div className="px-4 py-2 bg-muted/40 text-sm"><span className="text-muted-foreground">主旨：</span>{preview.subject}
              {preview.usedDefault && <span className="ml-2 text-xs text-amber-700">（有欄位留空，使用了預設內容）</span>}</div>
            <iframe title={`${LANG_LABEL[lang]}信件預覽`} sandbox="" srcDoc={preview.html} className="w-full h-[480px] bg-white" />
          </div>
        )}
      </div>
    </section>
  );
}
