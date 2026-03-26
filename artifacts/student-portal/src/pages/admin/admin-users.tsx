import React from "react";
import { useGetMe } from "@workspace/api-client-react";
import { Loader2, Search, Users, Filter, AlertCircle } from "lucide-react";

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  credits: number;
  createdAt: string;
}

const roleLabels: Record<string, string> = {
  admin: "管理員",
  student: "學員",
};

const roleColors: Record<string, string> = {
  admin: "bg-purple-100 text-purple-700",
  student: "bg-blue-100 text-blue-700",
};

export default function AdminUsers() {
  const { data: currentUser, isLoading: authLoading } = useGetMe();
  const [users, setUsers] = React.useState<User[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("all");

  const isAdmin = currentUser?.role === "admin";

  React.useEffect(() => {
    if (authLoading || !isAdmin) return;

    async function fetchUsers() {
      try {
        setError(null);
        const res = await fetch(`/api/admin/users`, { credentials: "include" });
        if (!res.ok) {
          throw new Error(`伺服器回應錯誤 (${res.status})`);
        }
        const data = await res.json();
        setUsers(data);
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "載入用戶資料失敗");
      } finally {
        setLoading(false);
      }
    }
    fetchUsers();
  }, [authLoading, isAdmin]);

  if (authLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!isAdmin) {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  const filteredUsers = users.filter((u) => {
    const matchSearch =
      !search ||
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase());
    const matchRole = roleFilter === "all" || u.role === roleFilter;
    return matchSearch && matchRole;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-foreground">學員用戶管理</h1>
        <p className="text-muted-foreground mt-1">查看和管理所有註冊學員</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="搜尋姓名或 Email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="pl-10 pr-8 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all appearance-none cursor-pointer"
          >
            <option value="all">全部角色</option>
            <option value="student">學員</option>
            <option value="admin">管理員</option>
          </select>
        </div>
      </div>

      <div className="text-sm text-muted-foreground">
        共 {filteredUsers.length} 位用戶
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
      ) : error ? (
        <div className="text-center py-20">
          <AlertCircle className="w-12 h-12 text-destructive/50 mx-auto mb-4" />
          <p className="text-destructive font-medium mb-2">載入失敗</p>
          <p className="text-sm text-muted-foreground">{error}</p>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="text-center py-20">
          <Users className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
          <p className="text-muted-foreground">沒有找到符合條件的用戶</p>
        </div>
      ) : (
        <>
          <div className="hidden sm:block overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/50 border-b border-border">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">姓名</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Email</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">角色</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">積分</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">註冊時間</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 font-medium text-foreground">{u.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{u.email}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${roleColors[u.role] ?? "bg-gray-100 text-gray-600"}`}>
                        {roleLabels[u.role] ?? u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-medium">{u.credits}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Date(u.createdAt).toLocaleDateString("zh-TW")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="sm:hidden space-y-3">
            {filteredUsers.map((u) => (
              <div key={u.id} className="p-4 rounded-xl border border-border bg-white space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-foreground">{u.name}</span>
                  <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${roleColors[u.role] ?? "bg-gray-100 text-gray-600"}`}>
                    {roleLabels[u.role] ?? u.role}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">{u.email}</p>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">積分: <span className="font-medium text-foreground">{u.credits}</span></span>
                  <span className="text-muted-foreground">{new Date(u.createdAt).toLocaleDateString("zh-TW")}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
