import React from "react";
import { useGetMe } from "@workspace/api-client-react";
import { Loader2, Copy, Check, Users, Wallet, Clock, Gift, ChevronRight, ArrowDownCircle } from "lucide-react";

interface ReferralInfo {
  referralCode: string;
  referralLink: string;
  balance: number;
  unpaidBonus: number;
  totalCommission: number;
  directFriends: number;
}

interface Friend {
  id: number;
  name: string;
  email: string;
  joinDate: string;
}

interface Commission {
  id: number;
  referee_name: string;
  order_type: string;
  order_amount: number;
  commission_amount: number;
  status: string;
  created_at: string;
  confirmed_at: string | null;
}

interface Withdrawal {
  id: number;
  amount: number;
  fee: number;
  bank_name: string;
  bank_account: string;
  status: string;
  created_at: string;
  processed_at: string | null;
  admin_note: string | null;
}

type TabType = "overview" | "friends" | "commissions" | "withdrawals";

const statusLabels: Record<string, string> = {
  pending: "待確認",
  confirmed: "已確認",
  paid: "已撥款",
  cancelled: "已取消",
  approved: "已通過",
  rejected: "已拒絕",
};

const statusColors: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-700",
  confirmed: "bg-green-100 text-green-700",
  paid: "bg-blue-100 text-blue-700",
  cancelled: "bg-red-100 text-red-700",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};

export default function ReferralPage() {
  const { data: user } = useGetMe();
  const [info, setInfo] = React.useState<ReferralInfo | null>(null);
  const [friends, setFriends] = React.useState<Friend[]>([]);
  const [commissions, setCommissions] = React.useState<Commission[]>([]);
  const [withdrawals, setWithdrawals] = React.useState<Withdrawal[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [tab, setTab] = React.useState<TabType>("overview");
  const [copied, setCopied] = React.useState<"link" | "code" | null>(null);
  const [showWithdrawForm, setShowWithdrawForm] = React.useState(false);
  const [withdrawAmount, setWithdrawAmount] = React.useState("");
  const [bankName, setBankName] = React.useState("");
  const [bankAccount, setBankAccount] = React.useState("");
  const [withdrawLoading, setWithdrawLoading] = React.useState(false);
  const [withdrawError, setWithdrawError] = React.useState("");

  React.useEffect(() => {
    fetchInfo();
  }, []);

  React.useEffect(() => {
    if (tab === "friends") fetchFriends();
    if (tab === "commissions") fetchCommissions();
    if (tab === "withdrawals") fetchWithdrawals();
  }, [tab]);

  async function fetchInfo() {
    try {
      const res = await fetch("/api/referral/my", { credentials: "include" });
      if (res.ok) setInfo(await res.json());
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function fetchFriends() {
    try {
      const res = await fetch("/api/referral/friends", { credentials: "include" });
      if (res.ok) setFriends(await res.json());
    } catch (e) {
      console.error(e);
    }
  }

  async function fetchCommissions() {
    try {
      const res = await fetch("/api/referral/commissions?limit=50", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setCommissions(data.commissions || []);
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function fetchWithdrawals() {
    try {
      const res = await fetch("/api/referral/withdrawals", { credentials: "include" });
      if (res.ok) setWithdrawals(await res.json());
    } catch (e) {
      console.error(e);
    }
  }

  async function handleCopy(type: "link" | "code") {
    if (!info) return;
    const text = type === "link" ? info.referralLink : info.referralCode;
    await navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  }

  async function handleWithdraw(e: React.FormEvent) {
    e.preventDefault();
    setWithdrawError("");
    setWithdrawLoading(true);
    try {
      const res = await fetch("/api/referral/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          amount: parseInt(withdrawAmount),
          bankName,
          bankAccount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWithdrawError(data.error || "提現失敗");
        return;
      }
      setShowWithdrawForm(false);
      setWithdrawAmount("");
      setBankName("");
      setBankAccount("");
      fetchInfo();
      fetchWithdrawals();
      setTab("withdrawals");
    } catch (e) {
      setWithdrawError("提現請求失敗，請稍後再試");
    } finally {
      setWithdrawLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!info) {
    return (
      <div className="text-center py-20 text-muted-foreground">無法載入推薦資訊</div>
    );
  }

  const tabs: { key: TabType; label: string }[] = [
    { key: "overview", label: "總覽" },
    { key: "friends", label: "推薦好友" },
    { key: "commissions", label: "佣金記錄" },
    { key: "withdrawals", label: "提現記錄" },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">推薦分潤</h1>
        <p className="text-muted-foreground mt-1">
          邀請好友加入課程，每筆消費可獲得 10% 佣金獎勵
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={Users} label="推薦好友" value={`${info.directFriends} 人`} color="bg-blue-50 text-blue-600" />
        <StatCard icon={Wallet} label="可提現餘額" value={`NT$${info.balance}`} color="bg-green-50 text-green-600" />
        <StatCard icon={Clock} label="待確認佣金" value={`NT$${info.unpaidBonus}`} color="bg-yellow-50 text-yellow-600" />
        <StatCard icon={Gift} label="累計佣金" value={`NT$${info.totalCommission}`} color="bg-purple-50 text-purple-600" />
      </div>

      <div className="bg-gradient-to-r from-primary/5 to-primary/10 border border-primary/20 rounded-xl p-5 space-y-4">
        <h2 className="font-semibold text-foreground">我的推薦連結</h2>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 flex items-center gap-2 bg-white rounded-lg border px-3 py-2">
            <span className="text-sm text-muted-foreground truncate flex-1">{info.referralLink}</span>
            <button
              onClick={() => handleCopy("link")}
              className="shrink-0 text-primary hover:text-primary/80 transition-colors"
            >
              {copied === "link" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
          <div className="flex items-center gap-2 bg-white rounded-lg border px-3 py-2">
            <span className="text-sm font-mono font-semibold tracking-wider">{info.referralCode}</span>
            <button
              onClick={() => handleCopy("code")}
              className="shrink-0 text-primary hover:text-primary/80 transition-colors"
            >
              {copied === "code" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          分享連結或推薦碼給好友。好友透過連結註冊或填入推薦碼後，其消費金額的 10% 將成為您的佣金（7 天冷卻期後確認）。
        </p>
      </div>

      <div className="border-b">
        <nav className="flex gap-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                tab === t.key
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {tab === "overview" && (
        <div className="space-y-4">
          <div className="bg-card border rounded-xl p-5 space-y-3">
            <h3 className="font-semibold">推薦規則</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-start gap-2">
                <ChevronRight className="w-4 h-4 mt-0.5 text-primary shrink-0" />
                <span>好友使用推薦連結或推薦碼下單後，雙方各獲得 200 積分獎勵</span>
              </li>
              <li className="flex items-start gap-2">
                <ChevronRight className="w-4 h-4 mt-0.5 text-primary shrink-0" />
                <span>好友未來每筆消費（購買課程、儲值積分），您可獲得 10% 佣金</span>
              </li>
              <li className="flex items-start gap-2">
                <ChevronRight className="w-4 h-4 mt-0.5 text-primary shrink-0" />
                <span>佣金設有 7 天冷卻期，確認後方可提現</span>
              </li>
              <li className="flex items-start gap-2">
                <ChevronRight className="w-4 h-4 mt-0.5 text-primary shrink-0" />
                <span>最低提現金額 NT$500，每筆提現手續費 NT$30</span>
              </li>
              <li className="flex items-start gap-2">
                <ChevronRight className="w-4 h-4 mt-0.5 text-primary shrink-0" />
                <span>提現方式為銀行轉帳，由管理員審核後撥款</span>
              </li>
            </ul>
          </div>

          {info.balance >= 500 && (
            <div className="bg-card border rounded-xl p-5">
              {!showWithdrawForm ? (
                <button
                  onClick={() => setShowWithdrawForm(true)}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white hover:bg-primary/90 transition-colors"
                >
                  <ArrowDownCircle className="w-4 h-4" />
                  申請提現
                </button>
              ) : (
                <form onSubmit={handleWithdraw} className="space-y-4">
                  <h3 className="font-semibold">申請提現</h3>
                  {withdrawError && (
                    <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">{withdrawError}</p>
                  )}
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-sm text-muted-foreground mb-1 block">提現金額 (NT$)</label>
                      <input
                        type="number"
                        min={500}
                        max={info.balance}
                        value={withdrawAmount}
                        onChange={(e) => setWithdrawAmount(e.target.value)}
                        className="w-full border rounded-lg px-3 py-2 text-sm"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-sm text-muted-foreground mb-1 block">銀行名稱</label>
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="例：玉山銀行"
                        className="w-full border rounded-lg px-3 py-2 text-sm"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-sm text-muted-foreground mb-1 block">銀行帳號</label>
                      <input
                        type="text"
                        value={bankAccount}
                        onChange={(e) => setBankAccount(e.target.value)}
                        className="w-full border rounded-lg px-3 py-2 text-sm"
                        required
                      />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    手續費 NT$30，實際入帳金額為 NT${parseInt(withdrawAmount || "0") - 30 > 0 ? parseInt(withdrawAmount || "0") - 30 : 0}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={withdrawLoading}
                      className="px-4 py-2 rounded-lg bg-primary text-white hover:bg-primary/90 transition-colors text-sm disabled:opacity-50"
                    >
                      {withdrawLoading ? "處理中..." : "確認提現"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowWithdrawForm(false)}
                      className="px-4 py-2 rounded-lg border text-sm hover:bg-muted/50 transition-colors"
                    >
                      取消
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      )}

      {tab === "friends" && (
        <div className="bg-card border rounded-xl overflow-hidden">
          {friends.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Users className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p>還沒有推薦好友</p>
              <p className="text-sm mt-1">分享你的推薦連結開始邀請吧！</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">姓名</th>
                    <th className="px-4 py-3 text-left font-medium">Email</th>
                    <th className="px-4 py-3 text-left font-medium">加入日期</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {friends.map((f) => (
                    <tr key={f.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">{f.name}</td>
                      <td className="px-4 py-3 text-muted-foreground">{f.email}</td>
                      <td className="px-4 py-3 text-muted-foreground">{f.joinDate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "commissions" && (
        <div className="bg-card border rounded-xl overflow-hidden">
          {commissions.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Wallet className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p>還沒有佣金記錄</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">好友</th>
                    <th className="px-4 py-3 text-left font-medium">類型</th>
                    <th className="px-4 py-3 text-right font-medium">訂單金額</th>
                    <th className="px-4 py-3 text-right font-medium">佣金</th>
                    <th className="px-4 py-3 text-center font-medium">狀態</th>
                    <th className="px-4 py-3 text-left font-medium">日期</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {commissions.map((c) => (
                    <tr key={c.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">{c.referee_name || "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {c.order_type === "course_purchase" ? "購買課程" : c.order_type === "digital_product" ? "購買數位商品" : "儲值積分"}
                      </td>
                      <td className="px-4 py-3 text-right">NT${c.order_amount}</td>
                      <td className="px-4 py-3 text-right font-medium text-green-600">NT${c.commission_amount}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[c.status] || "bg-gray-100 text-gray-600"}`}>
                          {statusLabels[c.status] || c.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {c.created_at ? new Date(c.created_at).toLocaleDateString("zh-TW") : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "withdrawals" && (
        <div className="bg-card border rounded-xl overflow-hidden">
          {withdrawals.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <ArrowDownCircle className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p>還沒有提現記錄</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-right font-medium">金額</th>
                    <th className="px-4 py-3 text-right font-medium">手續費</th>
                    <th className="px-4 py-3 text-left font-medium">銀行</th>
                    <th className="px-4 py-3 text-center font-medium">狀態</th>
                    <th className="px-4 py-3 text-left font-medium">申請日期</th>
                    <th className="px-4 py-3 text-left font-medium">備註</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {withdrawals.map((w) => (
                    <tr key={w.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 text-right font-medium">NT${w.amount}</td>
                      <td className="px-4 py-3 text-right text-muted-foreground">NT${w.fee}</td>
                      <td className="px-4 py-3">{w.bank_name}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[w.status] || "bg-gray-100 text-gray-600"}`}>
                          {statusLabels[w.status] || w.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {w.created_at ? new Date(w.created_at).toLocaleDateString("zh-TW") : "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">{w.admin_note || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }: { icon: React.ElementType; label: string; value: string; color: string }) {
  return (
    <div className="bg-card border rounded-xl p-4">
      <div className={`w-9 h-9 rounded-lg ${color} flex items-center justify-center mb-3`}>
        <Icon className="w-4 h-4" />
      </div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-bold mt-0.5">{value}</p>
    </div>
  );
}
