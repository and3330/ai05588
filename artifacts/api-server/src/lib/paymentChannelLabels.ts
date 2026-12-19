// 收款管道顯示名稱（payment_channel -> 中文標籤）
const PAYMENT_CHANNEL_LABELS: Record<string, string> = {
  stripe: "Stripe 信用卡",
  airwallex: "Airwallex",
  lwallet: "Airwallex（lwallet）",
  credit_installment: "信用卡分期",
  zhongzu: "中租分期",
  pay4u: "現金分期（Pay4U 無卡）",
  ecpay_installment_3: "綠界分期（3 期）",
  ecpay_installment_6: "綠界分期（6 期）",
  ecpay_installment_12: "綠界分期（12 期）",
  ecpay_installment_18: "綠界分期（18 期）",
  ecpay_installment_24: "綠界分期（24 期）",
  ecpay: "綠界（一次付清）",
  newebpay: "藍新",
  manual: "手動建單（未選管道）",
  admin: "後台開通（免付款）",
  bank_transfer: "銀行轉帳",
  newebpay_credit: "藍新信用卡",
  newebpay_cvs: "藍新超商繳費",
  wechat: "微信支付",
  alipay: "支付寶",
  unknown: "未標記",
};

export function channelLabel(channel: string): string {
  return PAYMENT_CHANNEL_LABELS[channel] || channel;
}
