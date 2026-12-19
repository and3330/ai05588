import { WebClient } from '@slack/web-api';
import type { DigitalPurchaseNotice } from "./digitalProductCore";

let connectionSettings: any;
async function getAccessToken() {
  if (connectionSettings && connectionSettings.settings.expires_at && new Date(connectionSettings.settings.expires_at).getTime() > Date.now()) {
    return connectionSettings.settings.access_token || connectionSettings.settings.oauth?.credentials?.access_token;
  }

  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY
    ? 'repl ' + process.env.REPL_IDENTITY
    : process.env.WEB_REPL_RENEWAL
    ? 'depl ' + process.env.WEB_REPL_RENEWAL
    : null;

  if (!xReplitToken) {
    throw new Error('X-Replit-Token not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=slack',
    {
      headers: {
        'Accept': 'application/json',
        'X-Replit-Token': xReplitToken
      },
      signal: AbortSignal.timeout(8000),
    }
  ).then(res => res.json()).then((data: any) => data.items?.[0]);

  const accessToken = connectionSettings?.settings?.access_token || connectionSettings?.settings?.oauth?.credentials?.access_token;

  if (!connectionSettings || !accessToken) {
    throw new Error('Slack not connected');
  }
  return accessToken;
}

async function getUncachableSlackClient() {
  const token = await getAccessToken();
  return new WebClient(token, { timeout: 10000, retryConfig: { retries: 0 } });
}

const SLACK_CHANNEL_ID = "C0APF23R3TM";

/** New digital sales only. Development/tests must never message the real channel. */
export async function notifyDigitalPurchase(opts: DigitalPurchaseNotice) {
  if (process.env.NODE_ENV !== "production") return;
  const client = await getUncachableSlackClient();
  const currency = (opts.currency || "USD").toUpperCase();
  const amount = currency === "TWD"
    ? `NT$ ${(opts.priceTwd ?? 0).toLocaleString("en-US")}`
    : `${currency} ${(opts.priceUsdCents / 100).toFixed(2)}`;
  const field = (label: string, value: string) => ({
    type: "plain_text" as const, text: `${label}：\n${value}`.slice(0, 1900),
  });
  await client.chat.postMessage({
    channel: SLACK_CHANNEL_ID,
    text: `數位商品購買完成｜${opts.orderNo}`,
    blocks: [
      { type: "header", text: { type: "plain_text", text: "數位商品／員工包購買完成" } },
      { type: "section", fields: [
        field("訂單", opts.orderNo), field("商品", opts.productName),
        field("姓名", opts.buyerName), field("Email", opts.buyerEmail),
        field("實付金額", amount), field("語言", opts.lang === "en" ? "英文版" : "中文版"),
        field("付款管道", opts.gateway),
      ] },
    ],
  });
}

export async function notifyCoursePurchase(opts: {
  customerName: string;
  customerEmail: string;
  amount: number;
  currency: string;
  plan: string;
  gateway: string;
  planTitle?: string;
  orderNumber?: string;
}) {
  try {
    const client = await getUncachableSlackClient();
    const cur = opts.currency.toUpperCase();
    const amountDisplay = cur === "TWD"
      ? `NT$ ${(opts.amount / 100).toLocaleString()}`
      : `${cur} ${(opts.amount / 100).toFixed(2)}`;
    const planLabel = opts.planTitle?.slice(0, 1800) || (
      opts.plan === "global-starter"
        ? "[GLOBAL] Starter ($99 USD)"
        : opts.plan === "global-full"
          ? "[GLOBAL] Full ($200 USD)"
          : opts.plan === "global-upgrade" || opts.plan === "tier_upgrade"
            ? "[GLOBAL] Upgrade Starter→Full ($101 USD)"
            : opts.plan === "global"
              ? "[GLOBAL]"
              : opts.plan === "seminar"
                ? "說明會限定優惠"
                : "直接購買");
    const gatewayLabel = opts.gateway === "airwallex" ? "Airwallex" : opts.gateway === "stripe" ? "Stripe" : opts.gateway;

    await client.chat.postMessage({
      channel: SLACK_CHANNEL_ID,
      text: `🎉 新課程購買完成${opts.orderNumber ? `｜${opts.orderNumber}` : ""}`,
      blocks: [
        {
          type: "header",
          text: { type: "plain_text", text: "🎉 新課程購買完成" },
        },
        {
          type: "section",
          fields: [
            { type: "mrkdwn", text: `*姓名：*\n${opts.customerName}` },
            { type: "mrkdwn", text: `*Email：*\n${opts.customerEmail}` },
            { type: "mrkdwn", text: `*金額：*\n${amountDisplay}` },
            { type: "mrkdwn", text: `*方案：*\n${planLabel}` },
            { type: "mrkdwn", text: `*付款管道：*\n${gatewayLabel}` },
          ],
        },
      ],
    });
    console.info("Slack course purchase notification accepted");
  } catch (err) {
    const code = (err as { data?: { error?: string } })?.data?.error;
    console.error("Slack course purchase notification failed", { code: code || "SLACK_SEND_FAILED" });
  }
}

export async function notifyConsultationBooking(opts: {
  customerName: string;
  customerEmail: string;
  planType: string;
  amount: number;
  gateway: string;
}) {
  try {
    const client = await getUncachableSlackClient();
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

    await client.chat.postMessage({
      channel: SLACK_CHANNEL_ID,
      text: `📅 新諮詢預約`,
      blocks: [
        {
          type: "header",
          text: { type: "plain_text", text: "📅 新諮詢預約" },
        },
        {
          type: "section",
          fields: [
            { type: "mrkdwn", text: `*姓名：*\n${opts.customerName}` },
            { type: "mrkdwn", text: `*Email：*\n${opts.customerEmail}` },
            { type: "mrkdwn", text: `*方案：*\n${planLabel}` },
            { type: "mrkdwn", text: `*金額：*\n${amountDisplay}` },
            { type: "mrkdwn", text: `*付款管道：*\n${opts.gateway}` },
          ],
        },
      ],
    });
    console.log(`Slack: consultation booking notification sent for ${opts.customerEmail}`);
  } catch (err) {
    console.error("Slack consultation booking notification error:", err);
  }
}

export async function notifyCreditTopup(opts: {
  customerName: string;
  customerEmail: string;
  credits: number;
  amount: number;
  orderNumber: string;
  gateway: string;
}) {
  try {
    const client = await getUncachableSlackClient();
    const amountDisplay = `NT$ ${opts.amount.toLocaleString()}`;

    await client.chat.postMessage({
      channel: SLACK_CHANNEL_ID,
      text: `💰 積分充值完成`,
      blocks: [
        {
          type: "header",
          text: { type: "plain_text", text: "💰 積分充值完成" },
        },
        {
          type: "section",
          fields: [
            { type: "mrkdwn", text: `*姓名：*\n${opts.customerName}` },
            { type: "mrkdwn", text: `*Email：*\n${opts.customerEmail}` },
            { type: "mrkdwn", text: `*積分：*\n${opts.credits} 點` },
            { type: "mrkdwn", text: `*金額：*\n${amountDisplay}` },
            { type: "mrkdwn", text: `*訂單編號：*\n${opts.orderNumber}` },
            { type: "mrkdwn", text: `*付款管道：*\n${opts.gateway}` },
          ],
        },
      ],
    });
    console.log(`Slack: credit topup notification sent for ${opts.customerEmail}`);
  } catch (err) {
    console.error("Slack credit topup notification error:", err);
  }
}

export async function notifyAdminManualPurchase(opts: {
  customerName: string;
  customerEmail: string;
  amount: number;
  paymentChannel: string;
}) {
  try {
    const client = await getUncachableSlackClient();
    const amountDisplay = opts.amount > 0
      ? `NT$ ${opts.amount.toLocaleString()}`
      : "NT$ 0（免費開通）";
    const channelLabel = opts.paymentChannel || "手動開通";

    await client.chat.postMessage({
      channel: SLACK_CHANNEL_ID,
      text: `🔧 管理員手動開通課程`,
      blocks: [
        {
          type: "header",
          text: { type: "plain_text", text: "🔧 管理員手動開通課程" },
        },
        {
          type: "section",
          fields: [
            { type: "mrkdwn", text: `*姓名：*\n${opts.customerName}` },
            { type: "mrkdwn", text: `*Email：*\n${opts.customerEmail}` },
            { type: "mrkdwn", text: `*金額：*\n${amountDisplay}` },
            { type: "mrkdwn", text: `*付款管道：*\n${channelLabel}` },
          ],
        },
      ],
    });
    console.log(`Slack: admin manual purchase notification sent for ${opts.customerEmail}`);
  } catch (err) {
    console.error("Slack admin manual purchase notification error:", err);
  }
}
