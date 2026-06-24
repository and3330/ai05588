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

type Category = "服務業" | "製造業";
type BusinessItem = { code: string; desc: string | null };
interface EligibilityResult {
  determinable: boolean;
  eligible: boolean;
  categories: Category[];
  matchedItems: { code: string; desc: string | null; category: Category }[];
}

// AI-based eligibility judgment for the AI 產業競爭力輔導 program. We send the
// company's GCIS-registered 營業項目 to the model and let it classify each item
// as 服務業 / 製造業 / neither. Any model or parse failure falls back to
// 無法判定 (determinable=false) — never a false 不符合.
async function judgeServiceEligibility(
  companyName: string | null,
  businessItems: BusinessItem[],
): Promise<EligibilityResult> {
  const undetermined: EligibilityResult = {
    determinable: false,
    eligible: false,
    categories: [],
    matchedItems: [],
  };
  if (businessItems.length === 0) return undetermined;

  try {
    const { getArkChatClient, ARK_CHAT_MODEL } = await import("../lib/ark-client");
    const arkClient = getArkChatClient();

    const systemPrompt = `你是台灣「AI 產業競爭力輔導」補助申辦的資格研判助理。
依公司登記的「營業項目」判斷各項目屬於可申辦的「服務業」或「製造業」，或都不是。
判準：
- 製造業：實體產品的製造、加工、組裝、生產。
- 服務業：批發、零售、餐飲、住宿、資訊服務、物流倉儲、電子商務、專業/商業/個人服務等。
- 與上述無關者（如純投資控股、農林漁牧、純不動產租賃、營造工程）不歸類。
僅依提供的營業項目判斷，不要臆測未列出的業務。
只輸出純 JSON（不要 markdown、不要多餘文字），格式：
{"matched":[{"code":"營業項目代碼","category":"服務業"或"製造業"}],"reason":"40字內中文摘要"}
若沒有任何項目符合，matched 回空陣列。`;

    const userContent = `公司名稱：${companyName ?? "（未提供）"}
營業項目（代碼｜說明）：
${businessItems.map((it) => `${it.code}｜${it.desc ?? ""}`).join("\n")}`;

    const completion = await arkClient.chat.completions.create({
      model: ARK_CHAT_MODEL,
      max_tokens: 2048,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
    });

    const text = completion.choices?.[0]?.message?.content || "";
    let s = text
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```\s*$/, "")
      .trim();
    const firstBrace = s.indexOf("{");
    const lastBrace = s.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      s = s.slice(firstBrace, lastBrace + 1);
    }
    let parsed: { matched?: unknown };
    try {
      parsed = JSON.parse(s);
    } catch {
      parsed = JSON.parse(s.replace(/,(\s*[}\]])/g, "$1"));
    }

    if (!Array.isArray(parsed.matched)) return undetermined;

    const rawMatched = parsed.matched as unknown[];
    const descByCode = new Map(businessItems.map((it) => [it.code, it.desc]));
    const seen = new Set<string>();
    const matchedItems = rawMatched
      .map((m) => {
        const obj = (m ?? {}) as Record<string, unknown>;
        const code = String(obj.code ?? "").trim();
        const catRaw = String(obj.category ?? "").trim();
        const category: Category | null =
          catRaw === "服務業" ? "服務業" : catRaw === "製造業" ? "製造業" : null;
        if (!code || !category || !descByCode.has(code) || seen.has(code)) return null;
        seen.add(code);
        return { code, desc: descByCode.get(code) ?? null, category };
      })
      .filter(
        (x): x is { code: string; desc: string | null; category: Category } => x !== null,
      );

    // Distinguish a genuine 不符合 from a semantic AI failure: an EMPTY raw
    // `matched` is the model deliberately saying nothing qualifies (determinable
    // 不符合). But a NON-empty `matched` that yields zero valid items (bad codes/
    // categories) is malformed output — fall back to 無法判定, never a false 不符合.
    if (rawMatched.length > 0 && matchedItems.length === 0) return undetermined;

    const categories = Array.from(new Set(matchedItems.map((it) => it.category)));
    return { determinable: true, eligible: matchedItems.length > 0, categories, matchedItems };
  } catch (e) {
    console.error("tax-lookup AI eligibility error:", e);
    return undetermined;
  }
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
        // GCIS signals "查無資料" with HTTP 200 + an EMPTY body (not `[]`), which
        // would make resp.json() throw and be mis-reported as a 502 outage. Treat
        // an empty/whitespace body as "no records" so the caller returns 查無 (404).
        const text = (await resp.text()).trim();
        if (text.length === 0) return [];
        return JSON.parse(text);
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

    // AI judges 服務業／製造業 from the registered 營業項目. A missing row, empty
    // Cmp_Business, or model failure all yield 無法判定, never a false 不符合.
    const eligibility = await judgeServiceEligibility(str(r.Company_Name), businessItems);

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
      eligibility,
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
