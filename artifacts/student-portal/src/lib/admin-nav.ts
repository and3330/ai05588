/**
 * Single source of truth for admin information architecture.
 * Sidebar groups, shared section sub-navigation, active-state matching and
 * role visibility are all derived from ADMIN_NAV. Navigation only: the API
 * remains the authority for permissions; this never grants access.
 */
export type AdminRole = "admin" | "sub_admin";

export interface AdminNavChild {
  href: string;
  label: string;
  /** Extra path prefixes rendered by this child (e.g. lesson editor). */
  alsoMatches?: string[];
  roles: AdminRole[];
}

export interface AdminNavSection {
  id: string;
  label: string;
  icon: string;
  /** Short orientation text shown above child pages. */
  note?: string;
  /** Allow-listed query keys carried between children of this section. */
  carry?: string[];
  children: AdminNavChild[];
}

export interface AdminNavGroup {
  id: string;
  title: string;
  sections: AdminNavSection[];
}

const A: AdminRole[] = ["admin"];
const AS: AdminRole[] = ["admin", "sub_admin"];

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    id: "teaching",
    title: "課程與教學",
    sections: [
      {
        id: "courses", label: "課程中心", icon: "book",
        carry: ["courseId"],
        children: [
          { href: "/admin/courses", label: "課程中心", roles: AS },
          { href: "/admin/lessons", label: "單元總表（跨課程）", roles: A },
          { href: "/student-new", label: "新建課後台（試用）", roles: A },
        ],
      },
      {
        id: "cohorts", label: "全課程排程", icon: "calendar",
        note: "跨課程檢視：所有課程的梯次與報名。單一課程請從課程中心的「梯次與報名」分頁管理。",
        children: [{ href: "/admin/cohorts", label: "全課程排程（跨課程）", roles: AS }],
      },
      {
        id: "learning", label: "學習管理", icon: "check",
        children: [
          { href: "/admin/assignments", label: "作業審核", roles: A },
          { href: "/admin/progress", label: "學習進度", roles: A },
        ],
      },
    ],
  },
  {
    id: "sales",
    title: "招生與銷售",
    sections: [
      { id: "sales-pages", label: "銷售頁管理", icon: "globe", children: [{ href: "/admin/sales-pages", label: "銷售頁管理", roles: A }] },
      {
        id: "products", label: "方案總覽", icon: "flame",
        children: [
          { href: "/admin/products", label: "方案總覽（跨課程）", roles: A },
          { href: "/admin/crowdfunding", label: "舊版募資活動", roles: A },
        ],
      },
      {
        id: "digital-products", label: "數位商品／電子書", icon: "fileDown",
        note: "賣檔案下載，不是課程：在這裡新增商品不會多出課程。買家付款後到會員後台「我的下載」下載。",
        children: [{ href: "/admin/digital-products", label: "數位商品／電子書", roles: A }],
      },
      { id: "promo", label: "優惠碼管理", icon: "tag", children: [{ href: "/admin/promo-codes", label: "優惠碼管理", roles: A }] },
      {
        id: "marketing", label: "通知與行銷", icon: "mail",
        children: [
          { href: "/admin/email-templates", label: "歡迎信模板", roles: A },
          { href: "/admin/newsletter", label: "電子報總覽", roles: A },
          { href: "/admin/newsletter/subscribers", label: "訂閱者", roles: A },
          { href: "/admin/newsletter/campaigns", label: "郵件活動", roles: A },
          { href: "/admin/newsletter/sequences", label: "自動序列", roles: A },
        ],
      },
    ],
  },
  {
    id: "finance",
    title: "訂單與財務",
    sections: [
      {
        id: "orders", label: "訂單中心", icon: "clipboard",
        note: "以交易為單位：每一列是一筆付款紀錄。要查某位學員的帳號、課程與積分，請到學員中心。",
        children: [
          { href: "/admin/orders", label: "訂單", roles: AS },
          { href: "/admin/invoices", label: "發票", roles: A },
          { href: "/admin/agreements", label: "合約記錄", roles: A },
        ],
      },
      { id: "finance-report", label: "財務報表", icon: "pie", children: [{ href: "/admin/finance", label: "財務報表", roles: AS }] },
      {
        id: "referral", label: "推薦分潤", icon: "gift",
        children: [
          { href: "/admin/referral-commissions", label: "分潤明細", roles: A },
          { href: "/admin/referral-withdrawals", label: "提領申請", roles: A },
        ],
      },
      {
        id: "services", label: "服務案件", icon: "calendarCheck",
        children: [
          { href: "/admin/consultations", label: "諮詢預約", roles: AS },
          { href: "/admin/subsidy", label: "補助申辦", roles: AS },
        ],
      },
    ],
  },
  {
    id: "people",
    title: "學員與內容",
    sections: [
      {
        id: "users", label: "學員中心", icon: "users",
        note: "以人為單位：帳號、課程權益、積分與身分。付款與發票紀錄請到訂單中心查詢。",
        children: [{ href: "/admin/users", label: "學員中心", roles: AS }],
      },
      {
        id: "content", label: "內容中心", icon: "megaphone",
        children: [
          { href: "/admin/announcements", label: "公告", roles: A },
          { href: "/admin/resources", label: "資源下載", roles: A },
          { href: "/admin/download-logs", label: "下載紀錄", roles: A },
        ],
      },
      { id: "showcase", label: "學員作品", icon: "globe", children: [{ href: "/admin/showcase", label: "學員作品", roles: A }] },
    ],
  },
  {
    id: "ai",
    title: "AI 工具管理",
    sections: [
      { id: "all-tools", label: "AI 工具中心", icon: "wrench", children: [{ href: "/admin/all-tools", label: "AI 工具中心", roles: A }] },
      { id: "custom-tools", label: "新增自訂工具", icon: "wrench", children: [{ href: "/admin/ai-tools", label: "新增自訂工具", roles: A }] },
      { id: "shared-tools", label: "助手審核", icon: "sparkles", children: [{ href: "/admin/shared-tools", label: "助手審核", roles: A }] },
      { id: "ai-upgrade", label: "AI 升級計畫紀錄", icon: "sparkles", children: [{ href: "/admin/ai-upgrade", label: "AI 升級計畫紀錄", roles: A }] },
      { id: "generations", label: "全站生成紀錄", icon: "video", children: [{ href: "/admin/generations", label: "全站生成紀錄", roles: A }] },
      { id: "knowledge-base", label: "AI 知識庫", icon: "brain", children: [{ href: "/admin/knowledge-base", label: "AI 知識庫", roles: A }] },
      {
        id: "integrations", label: "已連結應用程式", icon: "wrench",
        note: "管理您授權的外部應用程式。撤銷後該應用程式立即無法再代表您操作。",
        children: [{ href: "/admin/integrations", label: "已連結應用程式", roles: AS }],
      },
    ],
  },
];

function pathMatches(location: string, prefix: string) {
  return location === prefix || location.startsWith(prefix + "/");
}

/** Most specific child owning the path (longest prefix wins, e.g. /admin/newsletter/campaigns). */
export function findAdminChild(location: string): { group: AdminNavGroup; section: AdminNavSection; child: AdminNavChild } | null {
  let best: { group: AdminNavGroup; section: AdminNavSection; child: AdminNavChild; len: number } | null = null;
  for (const group of ADMIN_NAV) for (const section of group.sections) for (const child of section.children) {
    for (const p of [child.href, ...(child.alsoMatches || [])]) {
      if (pathMatches(location, p) && (!best || p.length > best.len)) best = { group, section, child, len: p.length };
    }
  }
  return best && { group: best.group, section: best.section, child: best.child };
}

export function visibleChildren(section: AdminNavSection, role: AdminRole) {
  return section.children.filter((c) => c.roles.includes(role));
}

/** Groups and sections a role may see; sections link to their first permitted child. */
export function adminNavForRole(role: string | null | undefined) {
  if (role !== "admin" && role !== "sub_admin") return [];
  return ADMIN_NAV.map((g) => ({
    ...g,
    sections: g.sections
      .map((s) => ({ section: s, children: visibleChildren(s, role) }))
      .filter((x) => x.children.length > 0)
      .map((x) => ({ ...x.section, href: x.children[0].href, children: x.children })),
  })).filter((g) => g.sections.length > 0);
}

/** Build a child href keeping only the section's allow-listed query keys. */
export function sectionChildHref(section: AdminNavSection, child: AdminNavChild, search: string) {
  const from = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const next = new URLSearchParams();
  for (const k of section.carry || []) { const v = from.get(k); if (v) next.set(k, v); }
  const qs = next.toString();
  return child.href + (qs ? `?${qs}` : "");
}

export function isSectionActive(section: AdminNavSection, location: string) {
  const hit = findAdminChild(location);
  return !!hit && hit.section.id === section.id;
}
