import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

// Taiwan 統一編號 (8-digit unified business number) checksum validation.
// Uses the modern (post-2023) rule where the divisor is 5, which accepts all
// currently-valid numbers including the special 7th-digit-is-7 case.
function isValidTaxId(id: string): boolean {
  if (!/^\d{8}$/.test(id)) return false;
  const weights = [1, 2, 1, 2, 1, 2, 4, 1];
  const digits = id.split("").map(Number);
  const foldDigits = (x: number) => Math.floor(x / 10) + (x % 10);
  let sum = 0;
  for (let i = 0; i < 8; i++) sum += foldDigits(digits[i]! * weights[i]!);
  if (digits[6] === 7) return sum % 5 === 0 || (sum + 1) % 5 === 0;
  return sum % 5 === 0;
}

// Convert a ROC (民國) date string like "0760221" or "1150525" into a
// readable form. Returns null for empty/invalid input.
function formatRocDate(raw: string | null | undefined): string | null {
  if (!raw || !/^\d{6,7}$/.test(raw)) return null;
  const padded = raw.padStart(7, "0");
  const rocYear = Number(padded.slice(0, 3));
  const month = padded.slice(3, 5);
  const day = padded.slice(5, 7);
  if (rocYear === 0) return null;
  return `民國 ${rocYear} 年 ${month} 月 ${day} 日（${rocYear + 1911}-${month}-${day}）`;
}

function formatAmount(n: unknown): string | null {
  const num = Number(n);
  if (!Number.isFinite(num) || num <= 0) return null;
  return `NT$ ${num.toLocaleString("zh-TW")}`;
}

async function getUserCountry(userId: number): Promise<string | null> {
  const [user] = await db
    .select({ country: usersTable.country })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);
  return user?.country ?? null;
}

// Whether the 台灣企業轉型輔助 feature is available to this user (Taiwan only).
router.get("/tax-lookup/availability", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }
  try {
    const country = await getUserCountry(userId);
    res.json({ available: country === "台灣" });
  } catch (err) {
    console.error("tax-lookup availability error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

// Look up a Taiwan company by 統一編號 against the official government
// company-registry open data API (data.gcis.nat.gov.tw).
router.get("/tax-lookup", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const country = await getUserCountry(userId);
    if (country !== "台灣") {
      res.status(403).json({ message: "此功能僅開放台灣地區使用" });
      return;
    }

    const taxId = String(req.query.taxId ?? "").trim();
    if (!/^\d{8}$/.test(taxId)) {
      res.status(400).json({ message: "請輸入 8 位數字的統一編號" });
      return;
    }
    if (!isValidTaxId(taxId)) {
      res.status(400).json({ message: "統一編號格式錯誤（檢查碼不正確）" });
      return;
    }

    // Quote the tax id as an OData string literal so leading-zero ids are not
    // mis-parsed as numbers; URLSearchParams handles percent-encoding.
    const params = new URLSearchParams({
      $format: "json",
      $filter: `Business_Accounting_NO eq '${taxId}'`,
      $skip: "0",
      $top: "1",
    });
    const apiUrl =
      "https://data.gcis.nat.gov.tw/od/data/api/5F64D864-61CB-4D0D-8AD9-492047CC1EA6?" +
      params.toString();

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    let rows: unknown;
    try {
      const resp = await fetch(apiUrl, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!resp.ok) {
        res.status(502).json({ message: "政府查詢服務暫時無法使用，請稍後再試" });
        return;
      }
      rows = await resp.json();
    } finally {
      clearTimeout(timeout);
    }

    if (!Array.isArray(rows) || rows.length === 0) {
      res.status(404).json({ message: "查無此統一編號的公司登記資料" });
      return;
    }

    const r = rows[0] as Record<string, unknown>;
    const str = (v: unknown) => {
      const s = String(v ?? "").trim();
      return s.length > 0 ? s : null;
    };

    res.json({
      taxId,
      companyName: str(r.Company_Name),
      status: str(r.Company_Status_Desc),
      responsibleName: str(r.Responsible_Name),
      location: str(r.Company_Location),
      registerOrganization: str(r.Register_Organization_Desc),
      capitalStock: formatAmount(r.Capital_Stock_Amount),
      paidInCapital: formatAmount(r.Paid_In_Capital_Amount),
      setupDate: formatRocDate(str(r.Company_Setup_Date)),
      lastChangeDate: formatRocDate(str(r.Change_Of_Approval_Data)),
      source: "經濟部商工登記公示資料",
    });
  } catch (err) {
    console.error("tax-lookup error:", err);
    res.status(500).json({ message: "伺服器錯誤，請稍後再試" });
  }
});

export default router;
