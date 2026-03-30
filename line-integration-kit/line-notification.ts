/**
 * LINE 推播通知模組
 *
 * 功能：透過 LINE Messaging API 向管理員和會員推送各種通知
 * 支援 Flex Message 格式，提供美觀的訊息卡片
 *
 * 需要設定的環境變數：
 *   LINE_CHANNEL_ACCESS_TOKEN — LINE Messaging API 的 Channel Access Token
 *   LINE_ADMIN_USER_ID        — 管理員的 LINE User ID（用來接收管理通知）
 */

const LINE_API_BASE = "https://api.line.me/v2/bot/message";

function getChannelAccessToken(): string {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token) throw new Error("LINE_CHANNEL_ACCESS_TOKEN is not set");
  return token;
}

function getAdminUserId(): string {
  const uid = process.env.LINE_ADMIN_USER_ID;
  if (!uid) throw new Error("LINE_ADMIN_USER_ID is not set");
  return uid;
}

// ============================================================
// 基礎推播功能
// ============================================================

async function pushMessage(to: string, messages: LineMessage[]): Promise<boolean> {
  try {
    const token = getChannelAccessToken();
    const res = await fetch(`${LINE_API_BASE}/push`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ to, messages }),
    });

    if (!res.ok) {
      const body = await res.text();
      console.error(`LINE push message failed (${res.status}):`, body);
      return false;
    }

    return true;
  } catch (err) {
    console.error("LINE push message error:", err);
    return false;
  }
}

// ============================================================
// 訊息格式
// ============================================================

interface LineMessage {
  type: string;
  text?: string;
  altText?: string;
  contents?: Record<string, unknown>;
}

/**
 * 建立 Flex Message 卡片
 * @param title  — 標題文字
 * @param emoji  — 前綴 emoji（例如 🎉）
 * @param fields — 欄位陣列 [{ label, value }]
 */
function buildFlexMessage(title: string, emoji: string, fields: { label: string; value: string }[]): LineMessage {
  const bodyContents: Record<string, unknown>[] = [
    {
      type: "text",
      text: `${emoji} ${title}`,
      weight: "bold",
      size: "lg",
      color: "#YOUR_BRAND_COLOR",  // 改成你的品牌色，例如 "#6C5CE7"
    },
    {
      type: "separator",
      margin: "md",
    },
  ];

  for (const field of fields) {
    bodyContents.push({
      type: "box",
      layout: "horizontal",
      margin: "md",
      contents: [
        {
          type: "text",
          text: field.label,
          size: "sm",
          color: "#888888",
          flex: 0,
          wrap: true,
        },
        {
          type: "text",
          text: field.value,
          size: "sm",
          color: "#333333",
          align: "end",
          wrap: true,
        },
      ],
    });
  }

  return {
    type: "flex",
    altText: `${emoji} ${title}`,
    contents: {
      type: "bubble",
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: bodyContents,
      },
    },
  };
}

// ============================================================
// 通知函式範例
// ============================================================

/**
 * 課程購買通知（管理員 + 會員）
 * 你可以根據自己的需求修改欄位和內容
 */
export async function lineNotifyCoursePurchase(opts: {
  customerName: string;
  customerEmail: string;
  amount: number;
  currency: string;
  plan: string;
  gateway: string;
  memberLineUserId?: string | null;
}) {
  const cur = opts.currency.toUpperCase();
  const amountDisplay = cur === "TWD"
    ? `NT$ ${(opts.amount / 100).toLocaleString()}`
    : `${cur} ${(opts.amount / 100).toFixed(2)}`;

  // ── 自訂方案名稱對照 ──
  const planLabel = opts.plan === "seminar" ? "YOUR_PLAN_NAME_A"
    : opts.plan === "admin_confirm" ? "YOUR_PLAN_NAME_B"
    : "YOUR_PLAN_NAME_C";

  const fields = [
    { label: "姓名", value: opts.customerName },
    { label: "Email", value: opts.customerEmail },
    { label: "金額", value: amountDisplay },
    { label: "方案", value: planLabel },
    { label: "付款管道", value: opts.gateway },
  ];

  try {
    const adminMsg = buildFlexMessage("新課程購買完成", "🎉", fields);
    const adminOk = await pushMessage(getAdminUserId(), [adminMsg]);
    if (adminOk) console.log(`LINE: admin notification sent for ${opts.customerEmail}`);
    else console.warn(`LINE: admin notification delivery failed for ${opts.customerEmail}`);
  } catch (err) {
    console.error("LINE admin notification error:", err);
  }

  if (opts.memberLineUserId) {
    try {
      const memberMsg = buildFlexMessage("購買成功通知", "✅", [
        { label: "課程", value: "YOUR_COURSE_NAME" },
        { label: "金額", value: amountDisplay },
        { label: "狀態", value: "已完成付款 ✓" },
      ]);
      const textMsg: LineMessage = {
        type: "text",
        text: `${opts.customerName} 您好！YOUR_PURCHASE_SUCCESS_MESSAGE`,
      };
      const memberOk = await pushMessage(opts.memberLineUserId, [memberMsg, textMsg]);
      if (memberOk) console.log(`LINE: member notification sent to ${opts.customerEmail}`);
      else console.warn(`LINE: member notification delivery failed for ${opts.customerEmail}`);
    } catch (err) {
      console.error("LINE member notification error:", err);
    }
  }
}

/**
 * 諮詢預約通知
 */
export async function lineNotifyConsultationBooking(opts: {
  customerName: string;
  customerEmail: string;
  planType: string;
  amount: number;
  gateway: string;
  memberLineUserId?: string | null;
}) {
  // ── 自訂諮詢方案名稱對照 ──
  const planLabels: Record<string, string> = {
    free_30min: "YOUR_PLAN_LABEL_FREE",
    single_hour: "YOUR_PLAN_LABEL_SINGLE",
    // ... 加入你需要的其他方案
  };
  const planLabel = planLabels[opts.planType] || opts.planType;
  const amountDisplay = opts.amount > 0 ? `NT$ ${opts.amount.toLocaleString()}` : "免費";

  const fields = [
    { label: "姓名", value: opts.customerName },
    { label: "Email", value: opts.customerEmail },
    { label: "方案", value: planLabel },
    { label: "金額", value: amountDisplay },
    { label: "付款管道", value: opts.gateway },
  ];

  try {
    const adminMsg = buildFlexMessage("新諮詢預約", "📅", fields);
    const adminOk = await pushMessage(getAdminUserId(), [adminMsg]);
    if (adminOk) console.log(`LINE: admin consultation notification sent for ${opts.customerEmail}`);
    else console.warn(`LINE: admin consultation notification delivery failed for ${opts.customerEmail}`);
  } catch (err) {
    console.error("LINE admin consultation notification error:", err);
  }

  if (opts.memberLineUserId) {
    try {
      const memberMsg = buildFlexMessage("諮詢預約確認", "📅", [
        { label: "方案", value: planLabel },
        { label: "金額", value: amountDisplay },
        { label: "狀態", value: "已送出申請" },
      ]);
      const textMsg: LineMessage = {
        type: "text",
        text: `${opts.customerName} 您好！YOUR_CONSULTATION_SUCCESS_MESSAGE`,
      };
      const memberOk = await pushMessage(opts.memberLineUserId, [memberMsg, textMsg]);
      if (memberOk) console.log(`LINE: member consultation notification sent to ${opts.customerEmail}`);
      else console.warn(`LINE: member consultation notification delivery failed for ${opts.customerEmail}`);
    } catch (err) {
      console.error("LINE member consultation notification error:", err);
    }
  }
}
