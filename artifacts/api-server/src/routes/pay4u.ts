import { Router, type IRouter } from "express";
import { isSeminarExpired } from "../lib/seminar-timer";
import { db } from "@workspace/db";
import { usersTable, purchasesTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { lookupReferralByEmail } from "./referral";
import { pendingPasswordHashes } from "./stripe";
import { validatePartnerCode, incrementPartnerCodeUsage } from "./partner";
import crypto from "crypto";

const router: IRouter = Router();

const VALID_CONTRACT_VERSIONS = ["v1.0", "v1.1", "v1.2"];

const PAY4U_BASE_URL = "https://md.pay4u.com.tw/customerApi/api";

function getPay4uConfig() {
  const token = process.env.PAY4U_ACCESS_TOKEN;
  const branchNo = process.env.PAY4U_BRNH_NO || "00001";
  return { token, branchNo, configured: !!token };
}

async function pay4uRequest(endpoint: string, body: Record<string, unknown>) {
  const { token } = getPay4uConfig();
  if (!token) throw new Error("PAY4U_ACCESS_TOKEN is not configured");

  const url = `${PAY4U_BASE_URL}/${endpoint}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`PAY4U API error (${res.status}): ${text}`);
  }

  return res.json();
}

router.get("/pay4u/status", (_req, res) => {
  res.json({ available: getPay4uConfig().configured });
});

router.post("/pay4u/landing-checkout", async (req, res) => {
  const { configured } = getPay4uConfig();
  if (!configured) {
    res.status(503).json({ message: "無卡分期目前未啟用" });
    return;
  }

  const { email, name, plan, password, referralCode, contractVersion, preOrderId, phone } = req.body as {
    email?: string; name?: string; plan?: string; password?: string;
    referralCode?: string; contractVersion?: string; preOrderId?: number; phone?: string;
  };

  if (!email || !name) {
    res.status(400).json({ message: "請填寫姓名和 Email" });
    return;
  }

  if (!phone?.trim()) {
    res.status(400).json({ message: "請填寫手機號碼" });
    return;
  }

  if (!contractVersion || !VALID_CONTRACT_VERSIONS.includes(contractVersion)) {
    res.status(400).json({ message: "請先閱讀並同意購課合約書" });
    return;
  }

  if (!password || password.length < 6) {
    res.status(400).json({ message: "密碼至少需要 6 個字元" });
    return;
  }

  try {
    const { resolveActiveCheckoutPlan } = await import("../lib/courseAccess");
    await resolveActiveCheckoutPlan(req.body.productSlug, plan);
  } catch (error) {
    res.status(400).json({ message: error instanceof Error ? error.message : "方案無效" });
    return;
  }

  const isSeminarPlan = plan === "seminar";
  const seminarExpired = isSeminarExpired(req);
  const basePrice = isSeminarPlan ? (seminarExpired ? 9800 : 6888) : 7980;
  const partnerCode = (req.body as any)?.partnerCode as string | undefined;
  const appliedPartner = await validatePartnerCode(partnerCode, basePrice, plan ?? null);
  const amount = appliedPartner?.finalPrice ?? basePrice;

  const bcrypt = await import("bcryptjs");
  const passwordHash = await bcrypt.hash(password, 10);

  try {
    let finalReferralCode = referralCode?.toUpperCase().trim() || "";
    if (!finalReferralCode && email) {
      const tracked = await lookupReferralByEmail(email);
      if (tracked) finalReferralCode = tracked;
    }

    const { branchNo } = getPay4uConfig();
    const storeApplyNo = `PAY4U-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    const pay4uResult: any = await pay4uRequest("CreateOrder", {
      STORE_APPLY_NO: storeApplyNo,
      ORDER_AMOUNT: amount,
      BRNH_NO: branchNo,
      DEAL_NUM: 3,
      RATE_TYPE: "03",
      COMMODITY_NM: "AI創業家課程",
    });

    if (pay4uResult.STATUS_CODE !== 0 && String(pay4uResult.STATUS_CODE) !== "0") {
      console.error("PAY4U CreateOrder failed:", pay4uResult);
      res.status(400).json({ message: pay4uResult.MSG || "無卡分期申請失敗" });
      return;
    }

    const applyUrl = pay4uResult.APPLY_URL;
    if (!applyUrl) {
      console.error("PAY4U CreateOrder returned no APPLY_URL:", pay4uResult);
      res.status(500).json({ message: "無卡分期系統回應異常" });
      return;
    }

    pendingPasswordHashes.set(storeApplyNo, passwordHash);
    setTimeout(() => pendingPasswordHashes.delete(storeApplyNo), 24 * 60 * 60 * 1000);

    if (preOrderId) {
      const [existingUser] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.email, email))
        .limit(1);

      if (existingUser) {
        await db
          .update(purchasesTable)
          .set({ stripeCheckoutSessionId: storeApplyNo, updatedAt: new Date() })
          .where(and(eq(purchasesTable.id, preOrderId), eq(purchasesTable.userId, existingUser.id), eq(purchasesTable.status, "pending")));
      }
    }

    pay4uPendingOrders.set(storeApplyNo, {
      email: email.trim(),
      name: name.trim(),
      phone: phone.trim(),
      plan: isSeminarPlan ? "seminar" : "direct",
      amount,
      passwordHash,
      referralCode: finalReferralCode || undefined,
      partnerCode: appliedPartner?.code,
      contractVersion,
      preOrderId: preOrderId || undefined,
      clientIp: (req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim()) || req.ip || "",
      createdAt: Date.now(),
    });
    if (appliedPartner) {
      try { await incrementPartnerCodeUsage(appliedPartner.code); } catch {}
    }
    setTimeout(() => pay4uPendingOrders.delete(storeApplyNo), 48 * 60 * 60 * 1000);

    console.log(`PAY4U order created: ${storeApplyNo}, amount: ${amount}, email: ${email}`);
    res.json({ url: applyUrl, storeApplyNo });
  } catch (err) {
    console.error("PAY4U landing checkout error:", err);
    res.status(500).json({ message: "建立無卡分期申請失敗" });
  }
});

router.post("/pay4u/query-order", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const [user] = await db
    .select({ role: usersTable.role })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  if (!user || user.role !== "admin") {
    res.status(403).json({ message: "無權限" });
    return;
  }

  const { storeApplyNo } = req.body as { storeApplyNo?: string };
  if (!storeApplyNo) {
    res.status(400).json({ message: "缺少申請編號" });
    return;
  }

  try {
    const result = await pay4uRequest("GetOrder", {
      STORE_APPLY_NO: storeApplyNo,
    });
    res.json(result);
  } catch (err) {
    console.error("PAY4U query order error:", err);
    res.status(500).json({ message: "查詢失敗" });
  }
});

export interface Pay4uPendingOrder {
  email: string;
  name: string;
  phone: string;
  plan: string;
  amount: number;
  passwordHash: string;
  referralCode?: string;
  partnerCode?: string;
  contractVersion?: string;
  preOrderId?: number;
  clientIp: string;
  createdAt: number;
}

export const pay4uPendingOrders = new Map<string, Pay4uPendingOrder>();

export { pay4uRequest };

export default router;
