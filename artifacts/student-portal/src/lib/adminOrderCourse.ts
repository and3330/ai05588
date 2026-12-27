export type ResolvedCourse = "vibecoding" | "ai-video" | "ai-staff-gorkbot" | "ai-starter" | "ai-middle" | null;

export function inferCourse(productName?: string | null, planCode?: string | null): ResolvedCourse {
  if (planCode?.startsWith("ai-staff")) return "ai-staff-gorkbot";
  if (planCode?.startsWith("ai-video")) return "ai-video";
  if (planCode?.startsWith("ai-middle")) return "ai-middle";
  if (planCode?.startsWith("ai-starter")) return "ai-starter";
  if (planCode === "vibecoding" || planCode === "seminar") return "vibecoding";
  const n = (productName || "").toLowerCase();
  if (["ai-staff", "超級員工", "超級主理人", "ai 主理人", "ai主理人"].some(s => n.includes(s))) return "ai-staff-gorkbot";
  if (["ai-video", "ai 影音", "商業影片", "影音實戰"].some(s => n.includes(s))) return "ai-video";
  if (["ai-middle", "中學班"].some(s => n.includes(s))) return "ai-middle";
  if (["ai-starter", "幼幼班", "ai 小學", "ai小學"].some(s => n.includes(s))) return "ai-starter";
  if (["vibecoding", "nocoding", "ai創業家", "ai 創業家", "賺錢系統", "創業套餐"].some(s => n.includes(s))) return "vibecoding";
  return null;
}

// Display classification must NOT change the storage source used by mutations.
export function isCourseOrder(order: { source?: string; orderNumber?: string; productName?: string | null; planCode?: string | null }) {
  return order.source === "purchase" || !!inferCourse(order.productName, order.planCode) || !!order.orderNumber?.startsWith("COH");
}
