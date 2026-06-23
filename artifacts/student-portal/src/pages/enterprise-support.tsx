import React from "react";
import { useLocation } from "wouter";
import {
  Building2,
  Search,
  Loader2,
  AlertCircle,
  ExternalLink,
  CheckCircle2,
  Info,
  MessageCircle,
  KeyRound,
  Send,
  PartyPopper,
  Store,
  FileText,
} from "lucide-react";
import { motion } from "framer-motion";

const WEB66_SERVICE_URL =
  "https://www.web66.com.tw/web/MT?command=aetomember&aid=1493&p2627type=1&wmid=131385";
const WEB66_MANUFACTURE_URL =
  "https://www.web66.com.tw/web/MT?command=aetomember&aid=1493&p2627type=2&wmid=122100";
const SMEBIZ_URL = "https://www.smebiz.org.tw/project-tenacity.php";
const LINE_HELPER_URL = "https://line.me/ti/p/h54X8CtRdz";

interface MatchedItem {
  code: string;
  desc: string | null;
  category: "製造業" | "服務業";
}

interface Eligibility {
  determinable: boolean;
  eligible: boolean;
  categories: ("製造業" | "服務業")[];
  matchedItems: MatchedItem[];
}

interface CompanyResult {
  taxId: string;
  companyName: string | null;
  status: string | null;
  responsibleName: string | null;
  location: string | null;
  registerOrganization: string | null;
  capitalStock: string | null;
  paidInCapital: string | null;
  setupDate: string | null;
  lastChangeDate: string | null;
  eligibility?: Eligibility;
  applyUrl?: string;
  source: string;
}

const FIELD_LABELS: { key: keyof CompanyResult; label: string }[] = [
  { key: "companyName", label: "公司名稱" },
  { key: "status", label: "公司狀態" },
  { key: "responsibleName", label: "負責人" },
  { key: "location", label: "公司所在地" },
  { key: "capitalStock", label: "資本總額" },
  { key: "paidInCapital", label: "實收資本額" },
  { key: "setupDate", label: "核准設立日期" },
  { key: "lastChangeDate", label: "最後核准變更" },
  { key: "registerOrganization", label: "登記機關" },
];

export default function EnterpriseSupport() {
  const [, setLocation] = useLocation();
  const [allowed, setAllowed] = React.useState<boolean | null>(null);
  const [taxId, setTaxId] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [result, setResult] = React.useState<CompanyResult | null>(null);
  const [appTaxId, setAppTaxId] = React.useState("");
  const [smebizPassword, setSmebizPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState("");
  const [submitted, setSubmitted] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/tax-lookup/availability", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { available: false }))
      .then((d) => setAllowed(Boolean(d.available)))
      .catch(() => setAllowed(false));
  }, []);

  React.useEffect(() => {
    if (allowed !== false) return;
    const t = setTimeout(() => setLocation("/my-courses"), 2500);
    return () => clearTimeout(t);
  }, [allowed, setLocation]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = taxId.trim();
    setError("");
    setResult(null);
    setSubmitted(false);
    setSubmitError("");
    setSmebizPassword("");
    if (!/^\d{8}$/.test(id)) {
      setError("請輸入 8 位數字的統一編號");
      return;
    }
    setLoading(true);
    try {
      const r = await fetch(`/api/tax-lookup?taxId=${encodeURIComponent(id)}`, {
        credentials: "include",
      });
      const data = await r.json();
      if (!r.ok) {
        setError(data?.message ?? "查詢失敗，請稍後再試");
        return;
      }
      setResult(data as CompanyResult);
      setAppTaxId(((data as CompanyResult)?.taxId ?? id).trim());
    } catch {
      setError("無法連線到查詢服務，請稍後再試");
    } finally {
      setLoading(false);
    }
  };

  const categories = result?.eligibility?.categories ?? [];
  const web66Links = [
    categories.includes("服務業")
      ? { key: "service", label: "服務業", url: WEB66_SERVICE_URL }
      : null,
    categories.includes("製造業")
      ? { key: "manufacture", label: "製造業", url: WEB66_MANUFACTURE_URL }
      : null,
  ].filter((x): x is { key: string; label: string; url: string } => x !== null);

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!result) return;
    setSubmitError("");
    const id = appTaxId.trim();
    if (!/^\d{8}$/.test(id)) {
      setSubmitError("統一編號格式不正確");
      return;
    }
    if (!smebizPassword.trim()) {
      setSubmitError("請輸入 smebiz 註冊密碼");
      return;
    }
    setSubmitting(true);
    try {
      const r = await fetch("/api/subsidy/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          taxId: id,
          companyName: result.companyName,
          category: categories.join("、"),
          smebizPassword,
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        setSubmitError(data?.message ?? "送出失敗，請稍後再試");
        return;
      }
      setSubmitted(true);
    } catch {
      setSubmitError("無法連線，請稍後再試");
    } finally {
      setSubmitting(false);
    }
  };

  if (allowed === null) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (allowed === false) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
        <AlertCircle className="w-12 h-12 text-muted-foreground mb-4" />
        <h2 className="text-xl font-bold text-foreground mb-2">此功能僅開放台灣地區使用</h2>
        <p className="text-muted-foreground">即將返回我的課程…</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center">
          <Building2 className="w-6 h-6 text-primary" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">台灣企業轉型輔助</h1>
      </div>
      <p className="text-muted-foreground mb-8">
        輸入公司統一編號，查詢經濟部商工登記公示資料，並依登記營業項目自動研判是否符合 AI
        產業競爭力輔導（服務業／製造業）申辦資格，作為企業轉型輔導的第一步。
      </p>

      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3 mb-6">
        <input
          type="text"
          inputMode="numeric"
          maxLength={8}
          value={taxId}
          onChange={(e) => setTaxId(e.target.value.replace(/\D/g, ""))}
          placeholder="請輸入 8 位數統一編號，例如 22099131"
          className="flex-1 px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-90 transition-opacity disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
          查詢
        </button>
      </form>

      {error && (
        <div className="flex items-center gap-2 p-4 rounded-xl bg-red-500/10 text-red-600 text-sm mb-6">
          <AlertCircle className="w-5 h-5 shrink-0" />
          {error}
        </div>
      )}

      {result && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-border bg-card overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-border bg-muted/40">
            <p className="text-xs text-muted-foreground">統一編號</p>
            <p className="text-lg font-bold text-foreground tracking-wide">{result.taxId}</p>
          </div>

          {result.eligibility && (
            <div className="px-5 py-4 border-b border-border">
              {!result.eligibility.determinable ? (
                <div className="flex items-start gap-2 text-sm text-muted-foreground">
                  <Info className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>暫時無法取得登記營業項目，無法研判申辦資格，請稍後再試或逕至 web66 查詢。</span>
                </div>
              ) : result.eligibility.eligible ? (
                <div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-green-600" />
                    <div>
                      <p className="text-sm font-semibold text-green-700 dark:text-green-500">
                        符合 {result.eligibility.categories.join("、")} 申辦資格
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        依下列登記營業項目研判，符合 AI 產業競爭力輔導申辦條件。
                      </p>
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1.5">
                    {result.eligibility.matchedItems.map((item) => (
                      <li
                        key={item.code}
                        className="flex items-center gap-2 text-sm text-foreground"
                      >
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-green-500/10 text-green-700 dark:text-green-500 text-xs font-mono font-semibold shrink-0">
                          {item.code}
                        </span>
                        <span className="text-muted-foreground">{item.desc}</span>
                        <span className="ml-auto text-xs text-muted-foreground shrink-0">
                          {item.category}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="flex items-start gap-2 text-sm">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-amber-500" />
                  <span className="text-muted-foreground">
                    目前登記營業項目未涵蓋服務業／製造業，研判暫不符合申辦資格。實際資格仍以官方審核為準。
                  </span>
                </div>
              )}
            </div>
          )}

          <dl className="divide-y divide-border">
            {FIELD_LABELS.map(({ key, label }) => {
              const value = result[key] as string | null;
              if (!value) return null;
              return (
                <div key={key} className="px-5 py-3 grid grid-cols-3 gap-3">
                  <dt className="text-sm text-muted-foreground col-span-1">{label}</dt>
                  <dd className="text-sm text-foreground col-span-2 break-words">{value}</dd>
                </div>
              );
            })}
          </dl>
          {result.eligibility?.eligible && (
            <div className="border-t border-border bg-muted/20">
              <div className="px-5 pt-5 pb-1">
                <h3 className="text-base font-bold text-foreground">補助申辦三步驟</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  依下列步驟完成申辦，並把關鍵資料回傳給小幫手後續協助。
                </p>
              </div>

              {/* 步驟一：web66 申辦連結 */}
              <div className="px-5 py-5">
                <div className="flex items-center gap-2 mb-2">
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary text-primary-foreground text-sm font-bold shrink-0">
                    1
                  </span>
                  <h4 className="font-semibold text-foreground">前往 web66 完成商家登錄</h4>
                </div>
                <p className="text-sm text-muted-foreground mb-3 pl-9">
                  依您登記的行業別點選對應的 web66 申辦連結（以服務業為主），依網頁指示完成登錄。
                </p>
                <div className="flex flex-col gap-2 pl-9">
                  {web66Links.map((link) => (
                    <a
                      key={link.key}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-between gap-2 px-4 py-3 rounded-xl border border-border bg-card hover:bg-muted/60 transition-colors"
                    >
                      <span className="text-sm font-medium text-foreground">
                        {link.label} web66 申辦連結
                      </span>
                      <ExternalLink className="w-4 h-4 text-primary shrink-0" />
                    </a>
                  ))}
                </div>
              </div>

              {/* 步驟二：smebiz 計畫 + 表單 */}
              <div className="px-5 py-5 border-t border-border">
                <div className="flex items-center gap-2 mb-2">
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary text-primary-foreground text-sm font-bold shrink-0">
                    2
                  </span>
                  <h4 className="font-semibold text-foreground">
                    登錄經濟部「提升商業服務業營運效能強化韌性計畫」
                  </h4>
                </div>
                <div className="pl-9">
                  <p className="text-sm text-muted-foreground mb-3">
                    前往 smebiz 計畫網站後，請點擊頁面上大大的「商家輔助申請」按鈕，註冊帳號（會請您設定一組登入密碼）並依指示填寫計畫資料。完成 smebiz 註冊後，請於下方填入您的統一編號與
                    smebiz 註冊密碼送出，方便小幫手協助後續申辦與核銷。
                  </p>
                  <a
                    href={SMEBIZ_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full px-6 py-4 rounded-xl bg-primary text-primary-foreground text-base font-bold shadow-lg shadow-primary/20 hover:opacity-90 transition-opacity mb-2"
                  >
                    <Store className="w-5 h-5 shrink-0" />
                    商家輔助申請
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                  <p className="text-xs text-muted-foreground mb-3">
                    進入網站後，請務必點擊「商家輔助申請」開始登錄。
                  </p>
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 text-sm text-amber-700 dark:text-amber-500 mb-4">
                    <FileText className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      依申請流程，需準備並提供<strong>負責人身份證</strong>與<strong>公司大小章</strong>，請事先備妥以加速申辦。
                    </span>
                  </div>

                  {submitted ? (
                    <div className="flex items-start gap-2 p-4 rounded-xl bg-green-500/10 text-sm text-green-700 dark:text-green-500">
                      <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                      <span>資料已送出，小幫手會盡快與您聯繫。如需修改，可重新填寫後再次送出。</span>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitApplication} className="flex flex-col gap-3">
                      <div>
                        <label className="block text-xs font-medium text-muted-foreground mb-1">
                          統一編號
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={8}
                          value={appTaxId}
                          onChange={(e) => setAppTaxId(e.target.value.replace(/\D/g, ""))}
                          className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-muted-foreground mb-1">
                          smebiz 註冊密碼
                        </label>
                        <div className="relative">
                          <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <input
                            type="text"
                            value={smebizPassword}
                            onChange={(e) => setSmebizPassword(e.target.value)}
                            placeholder="您在 smebiz 設定的登入密碼"
                            autoComplete="off"
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                          />
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          此密碼將加密保存，僅小幫手用於協助您完成申辦。
                        </p>
                      </div>
                      {submitError && (
                        <div className="flex items-center gap-2 text-sm text-red-600">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          {submitError}
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-90 transition-opacity disabled:opacity-60"
                      >
                        {submitting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        送出申辦資料
                      </button>
                    </form>
                  )}
                </div>
              </div>

              {/* 步驟三：加入 LINE 小幫手 */}
              <div className="px-5 py-5 border-t border-border">
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-sm font-bold shrink-0 ${
                      submitted
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    3
                  </span>
                  <h4 className="font-semibold text-foreground">加入小幫手 LINE 完成申請</h4>
                </div>
                {submitted ? (
                  <div className="pl-9">
                    <div className="flex items-center gap-2 text-sm font-medium text-green-700 dark:text-green-500 mb-3">
                      <PartyPopper className="w-5 h-5 shrink-0" />
                      申請完成！最後一步，加入小幫手 LINE。
                    </div>
                    <a
                      href={LINE_HELPER_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-90 transition-opacity"
                    >
                      加入 LINE 小幫手
                      <MessageCircle className="w-4 h-4" />
                    </a>
                    <p className="text-xs text-muted-foreground mt-2">
                      加 LINE 時請提供統編，並告知是申請企業方案，小幫手會協助您完成後續申辦。
                    </p>
                  </div>
                ) : (
                  <p className="pl-9 text-sm text-muted-foreground">
                    完成步驟二送出資料後，將顯示加入小幫手 LINE 的引導。
                  </p>
                )}
                <p className="pl-9 text-xs text-muted-foreground mt-3">
                  申辦資格由系統依登記營業項目自動研判，僅供參考，實際資格以官方審核為準。
                </p>
              </div>
            </div>
          )}
          <div className="px-5 py-3 border-t border-border flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs text-muted-foreground">資料來源：{result.source}</span>
            <a
              href={`https://findbiz.nat.gov.tw/fts/query/QueryBar/queryInit.do`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary"
            >
              前往商業司查詢平台
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </motion.div>
      )}
    </div>
  );
}
