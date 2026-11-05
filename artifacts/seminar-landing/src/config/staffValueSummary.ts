// Display-only content for the AI 超級主理人 checkout value summary.
// Source: user-approved artwork. These are REFERENCE values only — never used for pricing.
// The selected plan's server price always governs what the buyer pays.
export const STAFF_VALUE_IMAGE = {
  src: "/images/ai-staff-value-summary.webp",
  width: 1400,
  height: 788,
  alt: "AI 超級主理人總價值總盤點宣傳圖：一日實戰課程參考價值 NT$30,000、AI 接案合約與報價單範本 NT$6,000、AI 員工 Skill 與自動化工作流程範本包 NT$6,000、課後四週專屬社群問答 NT$1,200，合計參考價值 NT$43,200；圖中另載實體課程推廣價與限額加碼等行銷說明，實際適用內容與價格以本頁所選方案為準。",
};

export const STAFF_VALUE_ITEMS: { title: string; note: string; valueTwd: number }[] = [
  { title: "AI 超級主理人一日實戰課程", note: "一對一教學換算價值", valueTwd: 30000 },
  { title: "AI 接案合約與報價單範本", note: "講師自己接案使用的實戰範本", valueTwd: 6000 },
  { title: "AI 員工 Skill 與自動化工作流程範本包", note: "可直接套用的實作模板", valueTwd: 6000 },
  { title: "課後四週專屬社群問答", note: "課後持續提問與落地", valueTwd: 1200 },
];

export const STAFF_VALUE_TOTAL_TWD = 43200;
