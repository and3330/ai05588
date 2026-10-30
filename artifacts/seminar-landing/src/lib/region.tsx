import { createContext, useContext, type ReactNode } from "react";

export interface RegionConfig {
  /** Currency code, for analytics / conditional logic. */
  currency: "TWD" | "MYR" | "SGD";
  /** Strike-through original course price, e.g. "NT$ 29,600". */
  originalPrice: string;
  /** Zero / free price label, e.g. "NT$ 0". */
  zeroPrice: string;
  /** Discounted course price, e.g. "NT$ 6,888". */
  fullPrice: string;
  /** Savings badge text, e.g. "省 NT$22,712". */
  saving: string;
  /** Secondary multi-currency reference line. */
  convertNote: string;
  /** Where the "direct purchase" CTA points (used when seminarOnly is false). */
  checkoutHref: string;
  /** When true, purchase CTAs open the free seminar registration instead of a checkout. */
  seminarOnly: boolean;
}

export const TWD_REGION: RegionConfig = {
  currency: "TWD",
  // TWD 價格由 /api/commerce-pricing 提供，此處不放價格常數或假原價。
  originalPrice: "",
  zeroPrice: "NT$ 0",
  fullPrice: "",
  saving: "",
  convertNote: "以新台幣收款，金額以結帳頁為準",
  checkoutHref: "/checkout",
  seminarOnly: false,
};

export const MYR_REGION: RegionConfig = {
  currency: "MYR",
  originalPrice: "RM 3,800",
  zeroPrice: "RM 0",
  fullPrice: "RM 1,260",
  saving: "省 RM 2,540",
  convertNote: "约 SGD 400 ／ USD 320",
  checkoutHref: "/checkout?lang=cn",
  seminarOnly: true,
};

export const SGD_REGION: RegionConfig = {
  currency: "SGD",
  originalPrice: "SGD 1,200",
  zeroPrice: "SGD 0",
  fullPrice: "SGD 400",
  saving: "省 SGD 800",
  convertNote: "约 RM 1,260 ／ USD 320",
  checkoutHref: "/checkout?lang=cn",
  seminarOnly: true,
};

const RegionContext = createContext<RegionConfig>(TWD_REGION);

export function RegionProvider({ value, children }: { value: RegionConfig; children: ReactNode }) {
  return <RegionContext.Provider value={value}>{children}</RegionContext.Provider>;
}

export function useRegion(): RegionConfig {
  return useContext(RegionContext);
}
