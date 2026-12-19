/**
 * Which receipt a paid sale gets (owner's rule, 2026-12-17):
 * money collected in Taiwan (綠界、藍新、和潤) gets a Taiwan e-invoice from ECPay;
 * money collected by Stripe or Airwallex gets the Hong Kong invoice by email.
 * Pure rules only, so they can be tested without a database.
 */
export const TAIWAN_INVOICE_GATEWAYS = new Set(["ecpay", "newebpay", "pay4u"]);
export const HK_INVOICE_GATEWAYS = new Set(["stripe", "airwallex"]);

export type InvoiceKind = "taiwan" | "hk" | "none";
export function invoiceKindForGateway(gateway: string | null | undefined): InvoiceKind {
  if (TAIWAN_INVOICE_GATEWAYS.has(gateway ?? "")) return "taiwan";
  if (HK_INVOICE_GATEWAYS.has(gateway ?? "")) return "hk";
  return "none";
}

export type HkInvoiceCurrency = "TWD" | "USD";
/** The site sells in TWD and, for overseas and digital sales, in USD. Anything else reads as TWD. */
export function hkInvoiceCurrency(currency: string | null | undefined): HkInvoiceCurrency {
  return (currency ?? "").toUpperCase() === "USD" ? "USD" : "TWD";
}

/** Amount in major units, without the currency sign: 8,800 or 19.00. */
export function hkInvoiceNumber(amount: number, currency: HkInvoiceCurrency): string {
  const digits = currency === "USD" ? 2 : 0;
  return amount.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
export function hkInvoiceMoney(amount: number, currency: HkInvoiceCurrency): string {
  return `${currency === "USD" ? "US$" : "NT$"} ${hkInvoiceNumber(amount, currency)}`;
}

export type HkInvoiceItem = { name: string; amount: number };
/**
 * The lines printed on the invoice, in major units. Order lines are used only when they add
 * up to what was paid; otherwise the invoice shows one line with the order's own name, so the
 * total on the page can never disagree with its lines.
 */
export function hkInvoiceItems(input: {
  title: string; amountMinor: number;
  lines?: { title: string; unitAmountMinor: number; quantity: number }[];
}): HkInvoiceItem[] {
  const lines = input.lines ?? [];
  const sum = lines.reduce((total, line) => total + line.unitAmountMinor * line.quantity, 0);
  if (lines.length && sum === input.amountMinor && lines.every(line => line.unitAmountMinor >= 0 && line.quantity > 0)) {
    return lines.map(line => ({ name: line.title, amount: (line.unitAmountMinor * line.quantity) / 100 }));
  }
  return [{ name: input.title, amount: input.amountMinor / 100 }];
}
