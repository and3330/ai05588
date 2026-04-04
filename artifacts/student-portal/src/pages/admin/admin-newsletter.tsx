import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Mail, Users, Megaphone, BarChart3, Send, Loader2 } from "lucide-react";

interface Stats {
  subscribers: number;
  campaigns: number;
  emailsSent: number;
  sequences: number;
}

export default function AdminNewsletter() {
  const { data: user } = useGetMe();
  const [stats, setStats] = React.useState<Stats | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch("/api/newsletter/stats", { credentials: "include" })
      .then((r) => r.json())
      .then(setStats)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (user?.role !== "admin") {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-8">
        <Link href="/dashboard">
          <button className="p-2 rounded-lg hover:bg-muted transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
        </Link>
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">電子報系統</h1>
          <p className="text-sm text-muted-foreground mt-1">管理訂閱者、建立郵件活動、設定自動序列</p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <div className="bg-white rounded-2xl border border-border p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                  <Users className="w-5 h-5 text-blue-600" />
                </div>
                <span className="text-sm text-muted-foreground">訂閱者</span>
              </div>
              <div className="text-2xl font-bold text-foreground">{stats?.subscribers || 0}</div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center">
                  <Megaphone className="w-5 h-5 text-purple-600" />
                </div>
                <span className="text-sm text-muted-foreground">郵件活動</span>
              </div>
              <div className="text-2xl font-bold text-foreground">{stats?.campaigns || 0}</div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                  <Send className="w-5 h-5 text-green-600" />
                </div>
                <span className="text-sm text-muted-foreground">已發送郵件</span>
              </div>
              <div className="text-2xl font-bold text-foreground">{stats?.emailsSent || 0}</div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center">
                  <BarChart3 className="w-5 h-5 text-orange-600" />
                </div>
                <span className="text-sm text-muted-foreground">自動序列</span>
              </div>
              <div className="text-2xl font-bold text-foreground">{stats?.sequences || 0}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link href="/admin/newsletter/subscribers">
              <div className="bg-white rounded-2xl border border-border p-6 shadow-sm hover:shadow-md hover:border-primary/30 transition-all cursor-pointer group">
                <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center mb-4 group-hover:bg-blue-200 transition-colors">
                  <Users className="w-6 h-6 text-blue-600" />
                </div>
                <h3 className="font-bold text-lg text-foreground mb-2">訂閱者管理</h3>
                <p className="text-sm text-muted-foreground">新增、匯入、編輯訂閱者，支援標籤分類與批量操作</p>
              </div>
            </Link>
            <Link href="/admin/newsletter/campaigns">
              <div className="bg-white rounded-2xl border border-border p-6 shadow-sm hover:shadow-md hover:border-primary/30 transition-all cursor-pointer group">
                <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center mb-4 group-hover:bg-purple-200 transition-colors">
                  <Megaphone className="w-6 h-6 text-purple-600" />
                </div>
                <h3 className="font-bold text-lg text-foreground mb-2">郵件活動</h3>
                <p className="text-sm text-muted-foreground">建立郵件活動、編輯 HTML 內容、排程或立即發送</p>
              </div>
            </Link>
            <Link href="/admin/newsletter/sequences">
              <div className="bg-white rounded-2xl border border-border p-6 shadow-sm hover:shadow-md hover:border-primary/30 transition-all cursor-pointer group">
                <div className="w-12 h-12 rounded-xl bg-orange-100 flex items-center justify-center mb-4 group-hover:bg-orange-200 transition-colors">
                  <BarChart3 className="w-6 h-6 text-orange-600" />
                </div>
                <h3 className="font-bold text-lg text-foreground mb-2">自動序列</h3>
                <p className="text-sm text-muted-foreground">設定多步驟 Drip Sequence，自動依序發送郵件</p>
              </div>
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
