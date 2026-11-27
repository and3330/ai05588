// Mirrors DIGITAL_FINANCE_PLAN_CODE / DIGITAL_NO_INVOICE_MESSAGE in api-server's digitalProductPolicy.ts.
// The API refuses these orders on its own; this only decides what the order centre shows.
export const DIGITAL_PRODUCT_PLAN_CODE = "digital-products";
export const NO_INVOICE_LABEL = "不開發票（數位商品）";

/** A digital product sale (e-book, skill pack). These are never invoiced. */
export function isDigitalProductOrder(order: { source?: string; planCode?: string | null }): boolean {
  return order.source === "purchase" && order.planCode === DIGITAL_PRODUCT_PLAN_CODE;
}

/** Whether the order centre offers the "開發票" button for this row. */
export function canIssueInvoice(order: { source?: string; planCode?: string | null }): boolean {
  return !isDigitalProductOrder(order);
}
