import React from "react";
import { useGetMe } from "@workspace/api-client-react";
import { Coins, Loader2, AlertCircle, ArrowUpRight, ArrowDownRight, Clock } from "lucide-react";

interface Transaction {
  id: number;
  amount: number;
  type: string;
  description: string;
  createdAt: string;
}

const typeLabels: Record<string, string> = {
  topup: "充值",
  deduction: "扣除",
  refund: "退款",
  earning: "獲得",
};

const typeStyles: Record<string, { bg: string; text: string; icon: typeof ArrowUpRight }> = {
  topup: { bg: "bg-green-50", text: "text-green-700", icon: ArrowUpRight },
  earning: { bg: "bg-green-50", text: "text-green-700", icon: ArrowUpRight },
  refund: { bg: "bg-blue-50", text: "text-blue-700", icon: ArrowUpRight },
  deduction: { bg: "bg-red-50", text: "text-red-700", icon: ArrowDownRight },
};

export default function CreditHistory() {
  const { data: user } = useGetMe();
  const [transactions, setTransactions] = React.useState<Transaction[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/credits/transactions", { credentials: "include" });
        if (!res.ok) throw new Error("載入失敗");
        const data = await res.json();
        setTransactions(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "載入紀錄失敗");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">積分紀錄</h1>
        <p className="text-muted-foreground mt-1">查看您的積分使用與充值歷史</p>
      </div>

      <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center">
            <Coins className="w-6 h-6 text-amber-600" />
          </div>
          <div>
            <p className="text-sm text-amber-700/80">目前餘額</p>
            <p className="text-2xl font-bold text-amber-800">{user?.credits ?? 0} <span className="text-base font-normal">點</span></p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
      ) : error ? (
        <div className="text-center py-20">
          <AlertCircle className="w-12 h-12 text-destructive/50 mx-auto mb-4" />
          <p className="text-destructive font-medium">{error}</p>
        </div>
      ) : transactions.length === 0 ? (
        <div className="text-center py-20">
          <Clock className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
          <p className="text-muted-foreground">尚無積分紀錄</p>
        </div>
      ) : (
        <div className="space-y-3">
          {transactions.map((t) => {
            const style = typeStyles[t.type] ?? typeStyles.deduction;
            const IconComp = style.icon;
            const isPositive = t.amount > 0;
            return (
              <div
                key={t.id}
                className="flex items-center gap-4 p-4 rounded-xl border border-border bg-white hover:bg-muted/20 transition-colors"
              >
                <div className={`w-10 h-10 rounded-xl ${style.bg} flex items-center justify-center flex-shrink-0`}>
                  <IconComp className={`w-5 h-5 ${style.text}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{t.description}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>
                      {typeLabels[t.type] ?? t.type}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(t.createdAt).toLocaleString("zh-TW", {
                        year: "numeric",
                        month: "2-digit",
                        day: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>
                <div className={`text-right font-bold text-base ${isPositive ? "text-green-600" : "text-red-600"}`}>
                  {isPositive ? "+" : ""}{t.amount}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
