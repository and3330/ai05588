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

interface LineMessage {
  type: string;
  text?: string;
  altText?: string;
  contents?: Record<string, unknown>;
}

function buildFlexMessage(title: string, emoji: string, fields: { label: string; value: string }[]): LineMessage {
  const bodyContents: Record<string, unknown>[] = [
    {
      type: "text",
      text: `${emoji} ${title}`,
      weight: "bold",
      size: "lg",
      color: "#6C5CE7",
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
  const planLabel = opts.plan === "seminar" ? "說明會限定優惠"
    : opts.plan === "admin_confirm" ? "管理員確認開通"
    : "直接購買";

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
    if (adminOk) console.log(`LINE: admin course purchase notification sent for ${opts.customerEmail}`);
    else console.warn(`LINE: admin course purchase notification delivery failed for ${opts.customerEmail}`);
  } catch (err) {
    console.error("LINE admin course purchase notification error:", err);
  }

  if (opts.memberLineUserId) {
    try {
      const memberMsg = buildFlexMessage("購買成功通知", "✅", [
        { label: "課程", value: "AI創業家｜用AI打造你的第一個賺錢系統" },
        { label: "金額", value: amountDisplay },
        { label: "狀態", value: "已完成付款 ✓" },
      ]);
      const textMsg: LineMessage = {
        type: "text",
        text: `${opts.customerName} 您好！感謝您購買課程，您的帳號已開通，可以直接登入學員後台開始學習囉 🚀`,
      };
      const memberOk = await pushMessage(opts.memberLineUserId, [memberMsg, textMsg]);
      if (memberOk) console.log(`LINE: member course purchase notification sent to ${opts.customerEmail}`);
      else console.warn(`LINE: member course purchase notification delivery failed for ${opts.customerEmail}`);
    } catch (err) {
      console.error("LINE member course purchase notification error:", err);
    }
  }
}

export async function lineNotifyConsultationBooking(opts: {
  customerName: string;
  customerEmail: string;
  planType: string;
  amount: number;
  gateway: string;
  memberLineUserId?: string | null;
}) {
  const planLabels: Record<string, string> = {
    free_30min: "免費諮詢 30 分鐘",
    single_hour: "單次諮詢 1 小時",
    package_3h: "小時包 A（3 小時）",
    package_5h: "小時包 B（5 小時）",
    package_10h: "小時包 C（10 小時）",
    monthly_retainer: "月費陪跑顧問",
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
        text: `${opts.customerName} 您好！您的諮詢預約已收到，老師會盡快與您聯繫安排時間 😊`,
      };
      const memberOk = await pushMessage(opts.memberLineUserId, [memberMsg, textMsg]);
      if (memberOk) console.log(`LINE: member consultation notification sent to ${opts.customerEmail}`);
      else console.warn(`LINE: member consultation notification delivery failed for ${opts.customerEmail}`);
    } catch (err) {
      console.error("LINE member consultation notification error:", err);
    }
  }
}

export async function lineNotifyCreditTopup(opts: {
  customerName: string;
  customerEmail: string;
  credits: number;
  amount: number;
  orderNumber: string;
  gateway: string;
  memberLineUserId?: string | null;
}) {
  const amountDisplay = `NT$ ${opts.amount.toLocaleString()}`;

  const fields = [
    { label: "姓名", value: opts.customerName },
    { label: "Email", value: opts.customerEmail },
    { label: "積分", value: `${opts.credits} 點` },
    { label: "金額", value: amountDisplay },
    { label: "訂單編號", value: opts.orderNumber },
    { label: "付款管道", value: opts.gateway },
  ];

  try {
    const adminMsg = buildFlexMessage("積分充值完成", "💰", fields);
    const adminOk = await pushMessage(getAdminUserId(), [adminMsg]);
    if (adminOk) console.log(`LINE: admin credit topup notification sent for ${opts.customerEmail}`);
    else console.warn(`LINE: admin credit topup notification delivery failed for ${opts.customerEmail}`);
  } catch (err) {
    console.error("LINE admin credit topup notification error:", err);
  }

  if (opts.memberLineUserId) {
    try {
      const memberMsg = buildFlexMessage("積分充值成功", "💰", [
        { label: "充值積分", value: `${opts.credits} 點` },
        { label: "金額", value: amountDisplay },
        { label: "狀態", value: "已到帳 ✓" },
      ]);
      const memberOk = await pushMessage(opts.memberLineUserId, [memberMsg]);
      if (memberOk) console.log(`LINE: member credit topup notification sent to ${opts.customerEmail}`);
      else console.warn(`LINE: member credit topup notification delivery failed for ${opts.customerEmail}`);
    } catch (err) {
      console.error("LINE member credit topup notification error:", err);
    }
  }
}

export async function lineNotifyAdminManualPurchase(opts: {
  customerName: string;
  customerEmail: string;
  amount: number;
  paymentChannel: string;
}) {
  const amountDisplay = opts.amount > 0
    ? `NT$ ${opts.amount.toLocaleString()}`
    : "NT$ 0（免費開通）";

  const fields = [
    { label: "姓名", value: opts.customerName },
    { label: "Email", value: opts.customerEmail },
    { label: "金額", value: amountDisplay },
    { label: "付款管道", value: opts.paymentChannel || "手動開通" },
  ];

  try {
    const adminMsg = buildFlexMessage("管理員手動開通課程", "🔧", fields);
    const adminOk = await pushMessage(getAdminUserId(), [adminMsg]);
    if (adminOk) console.log(`LINE: admin manual purchase notification sent for ${opts.customerEmail}`);
    else console.warn(`LINE: admin manual purchase notification delivery failed for ${opts.customerEmail}`);
  } catch (err) {
    console.error("LINE admin manual purchase notification error:", err);
  }
}
