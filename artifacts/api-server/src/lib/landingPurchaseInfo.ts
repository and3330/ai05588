// Response for the success page's ECPay / NewebPay order lookup.
//
// `purchases.amount` is stored in minor units (TWD × 100) by every landing
// checkout (pre-order, ECPay and NewebPay completion). The database unit stays
// as is; the success page and its conversion pixels always get whole TWD.
// Airwallex (`landing-purchase-info`) already divides; Stripe reads the major
// amount from session metadata.

export interface LandingPurchaseRow {
  status: string | null;
  amount: number | null;
  currency: string | null;
  productName: string | null;
  planCode: string | null;
  userName: string | null;
  userEmail: string | null;
}

export interface LandingPurchaseProduct {
  slug: string | null;
  title: string | null;
  planCode: string | null;
  planTitle: string | null;
}

/** Minor units (TWD × 100) → whole-currency string, e.g. 598000 → "5980". Empty when unknown. */
export function minorToMajorAmount(minor: number | null | undefined): string {
  if (typeof minor !== "number" || !Number.isFinite(minor)) return "";
  return String(Math.round(minor) / 100);
}

export function landingPurchaseInfo(row: LandingPurchaseRow, product: LandingPurchaseProduct | undefined, tradeNo: string) {
  return {
    status: row.status === "completed" ? "paid" : row.status,
    email: row.userEmail || "",
    name: row.userName || "",
    amount: minorToMajorAmount(row.amount),
    currency: row.currency || "TWD",
    sessionId: tradeNo,
    plan: row.planCode || "",
    planCode: product?.planCode || row.planCode || "",
    planTitle: product?.planTitle || null,
    productName: row.productName || "",
    productSlug: product?.slug || null,
    productTitle: product?.title || null,
  };
}
