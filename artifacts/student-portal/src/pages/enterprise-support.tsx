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
} from "lucide-react";
import { motion } from "framer-motion";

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
    } catch {
      setError("無法連線到查詢服務，請稍後再試");
    } finally {
      setLoading(false);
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
            <div className="px-5 py-4 border-t border-border">
              <a
                href="https://lin.ee/xTi1XBz"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-90 transition-opacity"
              >
                立即聯繫 LINE 小幫手協助申辦
                <MessageCircle className="w-4 h-4" />
              </a>
              <p className="text-xs text-muted-foreground mt-2">
                申辦資格由系統依登記營業項目自動研判，僅供參考，實際資格以官方審核為準。
              </p>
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
