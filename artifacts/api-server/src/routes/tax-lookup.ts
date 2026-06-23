import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, subsidyApplicationsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { encryptSecret } from "../lib/secret-crypto";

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

// Self-built eligibility judgment for the AI 產業競爭力輔導 program. The official
// web66 endpoint cannot be reached server-side, so we classify a company by the
// first letter (大類) of its GCIS 公司行號營業項目代碼: C is 製造業; F/G/H/I/J are
// the commerce/service 大類 we count as 服務業. This is a heuristic, not an
// official ruling — the frontend surfaces that caveat.
function eligibilityCategory(code: string): "製造業" | "服務業" | null {
  const head = code.trim().toUpperCase().charAt(0);
  if (head === "C") return "製造業";
  if (head && "FGHIJ".includes(head)) return "服務業";
  return null;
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

    const str = (v: unknown) => {
      const s = String(v ?? "").trim();
      return s.length > 0 ? s : null;
    };

    // Quote the tax id as an OData string literal so leading-zero ids are not
    // mis-parsed as numbers; URLSearchParams handles percent-encoding.
    const filter = `Business_Accounting_NO eq '${taxId}'`;
    const buildUrl = (datasetId: string) =>
      `https://data.gcis.nat.gov.tw/od/data/api/${datasetId}?` +
      new URLSearchParams({ $format: "json", $filter: filter, $skip: "0", $top: "1" }).toString();

    // 5F64D864 = 公司登記(現存)基本資料; 236EE382 = 含所營事業 (Cmp_Business 營業項目).
    const basicUrl = buildUrl("5F64D864-61CB-4D0D-8AD9-492047CC1EA6");
    const businessUrl = buildUrl("236EE382-4942-41A9-BD03-CA0709025E7C");

    const fetchJson = async (url: string) => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const resp = await fetch(url, {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        if (!resp.ok) throw new Error(`GCIS responded ${resp.status}`);
        return await resp.json();
      } finally {
        clearTimeout(timeout);
      }
    };

    let basicRows: unknown;
    try {
      basicRows = await fetchJson(basicUrl);
    } catch (e) {
      console.error("tax-lookup basic fetch error:", e);
      res.status(502).json({ message: "政府查詢服務暫時無法使用，請稍後再試" });
      return;
    }

    if (!Array.isArray(basicRows) || basicRows.length === 0) {
      res.status(404).json({ message: "查無此統一編號的公司登記資料" });
      return;
    }
    const r = basicRows[0] as Record<string, unknown>;

    // 所營事業 (營業項目) is supplementary: a failure here must not hide the basic
    // company result — eligibility just becomes 無法判定 (determinable = false).
    type RawItem = { Business_Item?: unknown; Business_Item_Desc?: unknown };
    let rawItems: RawItem[] = [];
    try {
      const bizRows = await fetchJson(businessUrl);
      const first = Array.isArray(bizRows) ? (bizRows[0] as Record<string, unknown> | undefined) : undefined;
      if (first && Array.isArray(first.Cmp_Business)) {
        rawItems = first.Cmp_Business as RawItem[];
      }
    } catch (e) {
      console.error("tax-lookup business fetch error:", e);
    }

    const businessItems = rawItems
      .map((it) => ({ code: str(it.Business_Item), desc: str(it.Business_Item_Desc) }))
      .filter((it): it is { code: string; desc: string | null } => it.code !== null);

    const matchedItems = businessItems
      .map((it) => ({ code: it.code, desc: it.desc, category: eligibilityCategory(it.code) }))
      .filter(
        (it): it is { code: string; desc: string | null; category: "製造業" | "服務業" } =>
          it.category !== null,
      );

    const categories = Array.from(new Set(matchedItems.map((it) => it.category)));
    // Only claim 符合/不符合 when we actually retrieved usable 營業項目; a missing
    // row, empty Cmp_Business, or fetch error all mean 無法判定, never a false 不符合.
    const determinable = businessItems.length > 0;
    const eligible = matchedItems.length > 0;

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
      eligibility: { determinable, eligible, categories, matchedItems },
      businessItems,
      applyUrl: "https://web66.moea.gov.tw/",
      source: "經濟部商工登記公示資料",
    });
  } catch (err) {
    console.error("tax-lookup error:", err);
    res.status(500).json({ message: "伺服器錯誤，請稍後再試" });
  }
});

// 補助申辦提交：學員研判符合資格後，於三步驟流程的步驟二送出統編＋smebiz 註冊
// 密碼。限已登入且國別為台灣；驗證統編檢查碼；密碼加密後落地。
router.post("/subsidy/apply", async (req, res) => {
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

    const body = (req.body ?? {}) as Record<string, unknown>;
    const taxId = String(body.taxId ?? "").trim();
    const smebizPassword = String(body.smebizPassword ?? "");
    const companyNameRaw = String(body.companyName ?? "").trim();
    const categoryRaw = String(body.category ?? "").trim();

    if (!/^\d{8}$/.test(taxId) || !isValidTaxId(taxId)) {
      res.status(400).json({ message: "統一編號格式錯誤" });
      return;
    }
    if (smebizPassword.trim().length === 0) {
      res.status(400).json({ message: "請輸入 smebiz 註冊密碼" });
      return;
    }
    if (smebizPassword.length > 256) {
      res.status(400).json({ message: "smebiz 註冊密碼長度過長" });
      return;
    }

    const allowedCategories = categoryRaw
      .split(/[、,]/)
      .map((c) => c.trim())
      .filter((c) => c === "服務業" || c === "製造業");
    const category = Array.from(new Set(allowedCategories)).join("、");

    await db.insert(subsidyApplicationsTable).values({
      userId,
      taxId,
      companyName: companyNameRaw.length > 0 ? companyNameRaw : null,
      category,
      smebizPasswordEnc: encryptSecret(smebizPassword),
      status: "submitted",
    });

    res.json({ ok: true });
  } catch (err) {
    console.error("subsidy apply error:", err);
    res.status(500).json({ message: "送出失敗，請稍後再試" });
  }
});

export default router;
