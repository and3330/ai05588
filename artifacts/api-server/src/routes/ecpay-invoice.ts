import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { purchasesTable, usersTable, invoicesTable } from "@workspace/db/schema";
import { eq, and, isNull, sql } from "drizzle-orm";
import crypto from "crypto";

const router: IRouter = Router();

function getEcpayConfig() {
  const merchantId = process.env.ECPAY_MERCHANT_ID || "";
  const hashKey = process.env.ECPAY_INVOICE_HASH_KEY || "";
  const hashIv = process.env.ECPAY_INVOICE_HASH_IV || "";
  const configured = !!(merchantId && hashKey && hashIv);
  return { merchantId, hashKey, hashIv, configured };
}

const ECPAY_INVOICE_URL = "https://einvoice.ecpay.com.tw/B2CInvoice/Issue";

function ecpayAesEncrypt(data: Record<string, unknown>, hashKey: string, hashIv: string): string {
  const jsonStr = JSON.stringify(data);
  const urlEncoded = encodeURIComponent(jsonStr);
  const keyBuf = Buffer.from(hashKey.slice(0, 16), "utf8");
  const ivBuf = Buffer.from(hashIv.slice(0, 16), "utf8");
  const cipher = crypto.createCipheriv("aes-128-cbc", keyBuf, ivBuf);
  const encrypted = Buffer.concat([cipher.update(urlEncoded, "utf8"), cipher.final()]);
  return encrypted.toString("base64");
}

function ecpayAesDecrypt(encryptedBase64: string, hashKey: string, hashIv: string): Record<string, unknown> {
  const keyBuf = Buffer.from(hashKey.slice(0, 16), "utf8");
  const ivBuf = Buffer.from(hashIv.slice(0, 16), "utf8");
  const decipher = crypto.createDecipheriv("aes-128-cbc", keyBuf, ivBuf);
  const decrypted = Buffer.concat([decipher.update(Buffer.from(encryptedBase64, "base64")), decipher.final()]);
  const raw = decrypted.toString("utf8");
  const jsonStr = raw.startsWith("%") || raw.includes("%7b") ? decodeURIComponent(raw) : raw;
  return JSON.parse(jsonStr) as Record<string, unknown>;
}

router.get("/admin/ecpay-invoice/status", async (req, res) => {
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
  res.json({ available: getEcpayConfig().configured });
});

router.post("/admin/ecpay-invoice/issue", async (req, res) => {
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

  const { merchantId, hashKey, hashIv, configured } = getEcpayConfig();
  if (!configured) {
    res.status(503).json({ message: "綠界發票功能未設定" });
    return;
  }

  const {
    purchaseId,
    customerIdentifier,
    customerName,
    customerAddr,
    customerPhone,
    customerEmail,
    carrierType,
    carrierNum,
    loveCode,
    donation,
    print: printInvoice,
  } = req.body as {
    purchaseId: number;
    customerIdentifier?: string;
    customerName?: string;
    customerAddr?: string;
    customerPhone?: string;
    customerEmail?: string;
    carrierType?: string;
    carrierNum?: string;
    loveCode?: string;
    donation?: boolean;
    print?: boolean;
  };

  if (!purchaseId) {
    res.status(400).json({ message: "缺少訂單編號" });
    return;
  }

  const identifierTrimmed = customerIdentifier?.trim() || "";
  if (identifierTrimmed && identifierTrimmed.length !== 8) {
    res.status(400).json({ message: "統一編號必須為 8 碼" });
    return;
  }
  // B2B（公司統編）發票依綠界規定必須開立紙本（Print=1），且紙本必須附寄送地址。
  if (identifierTrimmed && !customerAddr?.trim()) {
    res.status(400).json({ message: "開立公司統編發票需填寫發票地址（紙本列印與寄送用）" });
    return;
  }

  const [purchase] = await db
    .select()
    .from(purchasesTable)
    .where(eq(purchasesTable.id, purchaseId))
    .limit(1);

  if (!purchase) {
    res.status(404).json({ message: "找不到此訂單" });
    return;
  }

  if (purchase.ecpayInvoiceNo) {
    res.status(400).json({ message: `此訂單已開過發票: ${purchase.ecpayInvoiceNo}` });
    return;
  }

  if (purchase.status !== "completed") {
    res.status(400).json({ message: "訂單尚未付款完成，無法開立發票" });
    return;
  }

  const claimToken = `ISSUING-${Date.now()}`;
  const [claimed] = await db
    .update(purchasesTable)
    .set({ ecpayInvoiceNo: claimToken, updatedAt: new Date() })
    .where(and(eq(purchasesTable.id, purchaseId), isNull(purchasesTable.ecpayInvoiceNo)))
    .returning({ id: purchasesTable.id });

  if (!claimed) {
    const [refreshed] = await db
      .select({ ecpayInvoiceNo: purchasesTable.ecpayInvoiceNo })
      .from(purchasesTable)
      .where(eq(purchasesTable.id, purchaseId))
      .limit(1);
    res.status(400).json({ message: `此訂單已開過發票: ${refreshed?.ecpayInvoiceNo || "unknown"}` });
    return;
  }

  const [purchaseUser] = await db
    .select({ email: usersTable.email, name: usersTable.name, phone: usersTable.phone })
    .from(usersTable)
    .where(eq(usersTable.id, purchase.userId))
    .limit(1);

  const amountInTWD = Math.round(purchase.amount / 100);
  if (amountInTWD <= 0) {
    res.status(400).json({ message: "發票金額必須大於 0" });
    return;
  }

  const relateNumber = `INV${purchase.id}-${Date.now().toString(36).toUpperCase()}`;
  const isDonation = donation ? "1" : "0";
  const shouldPrint = printInvoice || !!customerIdentifier ? "1" : "0";
  const hasIdentifier = !!customerIdentifier?.trim();

  const customerAddrVal = customerAddr?.trim() || "";
  const finalPrint = (shouldPrint === "1" && !customerAddrVal) ? "0" : shouldPrint;

  const invoiceData: Record<string, unknown> = {
    MerchantID: merchantId,
    RelateNumber: relateNumber,
    CustomerID: "",
    CustomerIdentifier: hasIdentifier ? customerIdentifier!.trim() : "",
    CustomerName: customerName?.trim() || purchaseUser?.name || "",
    CustomerAddr: customerAddrVal,
    CustomerPhone: customerPhone?.trim() || purchaseUser?.phone || "",
    CustomerEmail: customerEmail?.trim() || purchaseUser?.email || "",
    Print: finalPrint,
    Donation: isDonation,
    TaxType: "1",
    SalesAmount: amountInTWD,
    InvType: "07",
    Vat: "1",
    Items: [
      {
        ItemSeq: 1,
        ItemName: "AI創業家課程",
        ItemCount: 1,
        ItemWord: "式",
        ItemPrice: amountInTWD,
        ItemAmount: amountInTWD,
      },
    ],
  };

  if (isDonation === "1" && loveCode?.trim()) {
    invoiceData.LoveCode = loveCode.trim();
  }

  if (isDonation === "0" && !hasIdentifier) {
    if (carrierType === "3" && carrierNum?.trim()) {
      invoiceData.CarrierType = "3";
      invoiceData.CarrierNum = carrierNum.trim();
    } else if (carrierType === "2" && carrierNum?.trim()) {
      invoiceData.CarrierType = "2";
      invoiceData.CarrierNum = carrierNum.trim();
    } else if (carrierType === "1") {
      invoiceData.CarrierType = "1";
      invoiceData.CarrierNum = "";
    } else {
      invoiceData.CarrierType = "";
      invoiceData.CarrierNum = "";
    }
  } else {
    invoiceData.CarrierType = "";
    invoiceData.CarrierNum = "";
  }

  if (hasIdentifier) {
    // 公司統編發票必須列印紙本，不可使用載具或捐贈。
    invoiceData.Print = "1";
    invoiceData.Donation = "0";
    invoiceData.CarrierType = "";
    invoiceData.CarrierNum = "";
  }

  const timestamp = Math.floor(Date.now() / 1000).toString();

  const requestBody = {
    MerchantID: merchantId,
    RqHeader: {
      Timestamp: timestamp,
    },
    Data: ecpayAesEncrypt(invoiceData, hashKey, hashIv),
  };

  async function rollbackClaim() {
    await db
      .update(purchasesTable)
      .set({ ecpayInvoiceNo: null, updatedAt: new Date() })
      .where(and(eq(purchasesTable.id, purchaseId), eq(purchasesTable.ecpayInvoiceNo, claimToken)));
  }

  try {
    console.log(`ECPay invoice issue request for purchase ${purchaseId}, relateNumber: ${relateNumber}`);

    const response = await fetch(ECPAY_INVOICE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const text = await response.text();
      console.error(`ECPay invoice API HTTP error: ${response.status}`, text);
      await rollbackClaim();
      res.status(500).json({ message: `綠界 API 回應錯誤 (HTTP ${response.status})` });
      return;
    }

    const result = await response.json() as {
      TransCode: number;
      TransMsg: string;
      Data: string;
    };

    if (result.TransCode !== 1) {
      console.error("ECPay invoice TransCode error:", result);
      await rollbackClaim();
      res.status(400).json({ message: `綠界傳輸失敗: ${result.TransMsg}` });
      return;
    }

    const decryptedData = ecpayAesDecrypt(result.Data, hashKey, hashIv) as {
      RtnCode: number;
      RtnMsg: string;
      InvoiceNo: string;
      InvoiceDate: string;
      RandomNumber: string;
    };

    if (decryptedData.RtnCode !== 1) {
      console.error("ECPay invoice RtnCode error:", decryptedData);
      await rollbackClaim();
      res.status(400).json({ message: `開立發票失敗: ${decryptedData.RtnMsg}` });
      return;
    }

    const now = new Date();
    await db.transaction(async (tx) => {
      await tx
        .update(purchasesTable)
        .set({
          ecpayInvoiceNo: decryptedData.InvoiceNo,
          ecpayInvoiceDate: decryptedData.InvoiceDate,
          ecpayInvoiceRandomNumber: decryptedData.RandomNumber,
          ecpayInvoicedAt: now,
          customerIdentifier: hasIdentifier ? customerIdentifier!.trim() : null,
          updatedAt: now,
        })
        .where(eq(purchasesTable.id, purchaseId));

      await tx.insert(invoicesTable).values({
        invoiceNo: decryptedData.InvoiceNo,
        invoiceDate: decryptedData.InvoiceDate,
        randomNumber: decryptedData.RandomNumber,
        buyerName: (customerName?.trim() || purchaseUser?.name || ""),
        buyerEmail: (customerEmail?.trim() || purchaseUser?.email || ""),
        buyerIdentifier: hasIdentifier ? customerIdentifier!.trim() : null,
        itemName: "AI創業家課程",
        amount: amountInTWD,
        currency: "TWD",
        source: "ecpay",
        purchaseId: purchaseId,
      });
    });

    console.log(`ECPay invoice issued: ${decryptedData.InvoiceNo} for purchase ${purchaseId}`);

    res.json({
      success: true,
      invoiceNo: decryptedData.InvoiceNo,
      invoiceDate: decryptedData.InvoiceDate,
      randomNumber: decryptedData.RandomNumber,
    });
  } catch (err) {
    console.error("ECPay invoice issue error:", err);
    await rollbackClaim().catch((e) => console.error("Rollback claim failed:", e));
    res.status(500).json({ message: "開立發票時發生錯誤" });
  }
});

router.post("/admin/ecpay-invoice/void", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) { res.status(401).json({ message: "未登入" }); return; }

  const [user] = await db
    .select({ role: usersTable.role })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);
  if (!user || user.role !== "admin") { res.status(403).json({ message: "無權限" }); return; }

  const { merchantId, hashKey, hashIv, configured } = getEcpayConfig();
  if (!configured) { res.status(500).json({ message: "ECPay 發票功能未設定" }); return; }

  const { purchaseId, invoiceNo, invoiceDate, reason } = req.body;
  if (!invoiceNo || !invoiceDate) {
    res.status(400).json({ message: "發票號碼與開立日期為必填" });
    return;
  }

  const voidData: Record<string, unknown> = {
    MerchantID: merchantId,
    InvoiceNo: invoiceNo,
    InvoiceDate: invoiceDate,
    Reason: reason || "管理員作廢",
  };

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const requestBody = {
    MerchantID: merchantId,
    RqHeader: { Timestamp: timestamp },
    Data: ecpayAesEncrypt(voidData, hashKey, hashIv),
  };

  try {
    console.log(`ECPay invoice void request: ${invoiceNo}`);

    const response = await fetch("https://einvoice.ecpay.com.tw/B2CInvoice/Invalid", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const text = await response.text();
      console.error(`ECPay void API HTTP error: ${response.status}`, text);
      res.status(500).json({ message: `綠界 API 回應錯誤 (HTTP ${response.status})` });
      return;
    }

    const result = await response.json() as { TransCode: number; TransMsg: string; Data: string };

    if (result.TransCode !== 1) {
      console.error("ECPay void TransCode error:", result);
      res.status(400).json({ message: `綠界傳輸失敗: ${result.TransMsg}` });
      return;
    }

    const decryptedData = ecpayAesDecrypt(result.Data, hashKey, hashIv) as {
      RtnCode: number;
      RtnMsg: string;
    };

    if (decryptedData.RtnCode !== 1) {
      console.error("ECPay void RtnCode error:", decryptedData);
      res.status(400).json({ message: `作廢發票失敗: ${decryptedData.RtnMsg}` });
      return;
    }

    if (purchaseId) {
      await db.transaction(async (tx) => {
        await tx
          .update(purchasesTable)
          .set({
            ecpayInvoiceNo: null,
            ecpayInvoiceDate: null,
            ecpayInvoiceRandomNumber: null,
            ecpayInvoicedAt: null,
            updatedAt: new Date(),
          })
          .where(eq(purchasesTable.id, Number(purchaseId)));

        await tx
          .delete(invoicesTable)
          .where(and(
            eq(invoicesTable.invoiceNo, invoiceNo),
            eq(invoicesTable.source, "ecpay"),
          ));
      });
    } else {
      await db
        .delete(invoicesTable)
        .where(and(
          eq(invoicesTable.invoiceNo, invoiceNo),
          eq(invoicesTable.source, "ecpay"),
        ));
    }

    console.log(`ECPay invoice voided: ${invoiceNo}`);

    res.json({ success: true, message: "發票已作廢" });
  } catch (err) {
    console.error("ECPay void error:", err);
    res.status(500).json({ message: "作廢發票時發生錯誤" });
  }
});

export default router;
