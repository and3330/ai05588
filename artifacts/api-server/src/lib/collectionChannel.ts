import { channelLabel } from "./paymentChannelLabels";

/**
 * 收款管道（給後台訂單管理與 ERP 用的單一判斷）。
 *
 * `payment_gateway` 記的是「訂單從哪個結帳流程建立」，`payment_channel` 記的是
 * 「錢實際從哪裡收」——管理員可在後台改後者（例如網站下單後改用銀行轉帳）。
 * 所以收款管道以 channel 為準，沒有才退回 gateway；兩者都沒有就是未標記。
 */
export function collectionChannel(
  gateway: string | null | undefined,
  channel: string | null | undefined,
): { code: string; label: string } {
  const code = (channel || "").trim() || (gateway || "").trim() || "unknown";
  return { code, label: collectionChannelLabel(code) };
}

export function collectionChannelLabel(code: string): string {
  const known = channelLabel(code);
  if (known !== code) return known;
  const installment = /^ecpay_installment_(\d+)$/.exec(code);
  if (installment) return `綠界分期（${installment[1]} 期）`;
  return code;
}
