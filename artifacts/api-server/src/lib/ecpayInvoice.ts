import { db } from "@workspace/db";
import { purchasesTable, usersTable, invoicesTable } from "@workspace/db/schema";
import { eq, and, isNull } from "drizzle-orm";
import crypto from "crypto";
import { loadPaidCourseOrder, claimOrderInvoice, releaseOrderInvoice, orderInvoiceKey } from "./orderAfterSales";
import { digitalSaleInvoiceBlock, isDigitalFinanceSale } from "./digitalProductPolicy";

export function getEcpayConfig() {
  const merchantId = process.env.ECPAY_MERCHANT_ID || "";
  const hashKey = process.env.ECPAY_INVOICE_HASH_KEY || "";
  const hashIv = process.env.ECPAY_INVOICE_HASH_IV || "";
  const configured = !!(merchantId && hashKey && hashIv);
  return { merchantId, hashKey, hashIv, configured };
}

export const ECPAY_INVOICE_URL = "https://einvoice.ecpay.com.tw/B2CInvoice/Issue";

export function ecpayAesEncrypt(data: Record<string, unknown>, hashKey: string, hashIv: string): string {
  const jsonStr = JSON.stringify(data);
  const urlEncoded = encodeURIComponent(jsonStr);
  const keyBuf = Buffer.from(hashKey.slice(0, 16), "utf8");
  const ivBuf = Buffer.from(hashIv.slice(0, 16), "utf8");
  const cipher = crypto.createCipheriv("aes-128-cbc", keyBuf, ivBuf);
  const encrypted = Buffer.concat([cipher.update(urlEncoded, "utf8"), cipher.final()]);
  return encrypted.toString("base64");
}

export function ecpayAesDecrypt(encryptedBase64: string, hashKey: string, hashIv: string): Record<string, unknown> {
  const keyBuf = Buffer.from(hashKey.slice(0, 16), "utf8");
  const ivBuf = Buffer.from(hashIv.slice(0, 16), "utf8");
  const decipher = crypto.createDecipheriv("aes-128-cbc", keyBuf, ivBuf);
  const decrypted = Buffer.concat([decipher.update(Buffer.from(encryptedBase64, "base64")), decipher.final()]);
  const raw = decrypted.toString("utf8");
  const jsonStr = raw.startsWith("%") || raw.includes("%7b") ? decodeURIComponent(raw) : raw;
  return JSON.parse(jsonStr) as Record<string, unknown>;
}

export type EcpayInvoiceInput = {
  purchaseId?: number;
  orderId?: number;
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

/** Issues one ECPay B2C invoice for a paid purchase or course order. Shared by the admin button
 * and automatic issuing after ECPay/NewebPay payments; the claim keeps every order to one invoice. */
export async function issueEcpayInvoice(input: EcpayInvoiceInput): Promise<{ status: number; body: Record<string, unknown> }> {
  const { merchantId, hashKey, hashIv, configured } = getEcpayConfig();
  if (!configured) {
    return { status: 503, body: { message: "綠界發票功能未設定" } };
  }

  const {
    purchaseId,
    orderId,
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
  } = input as {
    purchaseId: number;
    orderId?: number;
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

  if ((!!purchaseId === !!orderId) || !Number.isSafeInteger(orderId ?? purchaseId) || (orderId ?? purchaseId) <= 0) {
    return { status: 400, body: { message: "缺少訂單編號" } };
  }

  const identifierTrimmed = customerIdentifier?.trim() || "";
  if (identifierTrimmed && identifierTrimmed.length !== 8) {
    return { status: 400, body: { message: "統一編號必須為 8 碼" } };
  }
  // B2B（公司統編）發票依綠界規定必須開立紙本（Print=1），且紙本必須附寄送地址。
  if (identifierTrimmed && !customerAddr?.trim()) {
    return { status: 400, body: { message: "開立公司統編發票需填寫發票地址（紙本列印與寄送用）" } };
  }

  const [legacyPurchase] = orderId ? [] : await db
    .select()
    .from(purchasesTable)
    .where(eq(purchasesTable.id, purchaseId))
    .limit(1);

  let courseOrder;
  try {
    courseOrder = orderId ? await loadPaidCourseOrder(orderId) : null;
  } catch (error) {
    return { status: 400, body: { message: error instanceof Error ? error.message : "訂單無法開票" } };
  }
  const purchase = courseOrder ? { id: courseOrder.order.id, userId: courseOrder.order.userId,
    amount: courseOrder.amount * 100, status: "completed", ecpayInvoiceNo: null } : legacyPurchase;

  if (!purchase) {
    return { status: 404, body: { message: "找不到此訂單" } };
  }

  // A digital product paid overseas (USD) gets the HK invoice instead. Only those sales stop
  // here, before anything is claimed or sent to ECPay; everything else goes on as before.
  const digitalBlock = legacyPurchase ? digitalSaleInvoiceBlock(legacyPurchase) : null;
  if (digitalBlock) {
    return { status: 400, body: { message: digitalBlock, code: "DIGITAL_NO_INVOICE" } };
  }

  if (purchase.ecpayInvoiceNo) {
    return { status: 400, body: { message: `此訂單已開過發票: ${purchase.ecpayInvoiceNo}` } };
  }

  if (purchase.status !== "completed") {
    return { status: 400, body: { message: "訂單尚未付款完成，無法開立發票" } };
  }

  const amountInTWD = Math.round(purchase.amount / 100);
  if (!Number.isSafeInteger(amountInTWD) || amountInTWD <= 0) {
    return { status: 400, body: { message: "發票金額必須大於 0" } };
  }
  const claimToken = `ISSUING-${crypto.randomUUID()}`;
  const [claimed] = orderId
    ? (await claimOrderInvoice(orderId, claimToken, amountInTWD) ? [{ id: orderId }] : [])
    : await db
    .update(purchasesTable)
    .set({ ecpayInvoiceNo: claimToken, updatedAt: new Date() })
    .where(and(eq(purchasesTable.id, purchaseId), isNull(purchasesTable.ecpayInvoiceNo)))
    .returning({ id: purchasesTable.id });

  if (!claimed) {
    if (orderId) {
      return { status: 409, body: { message: "此訂單已開票或開票結果待確認，請勿重複開立" } };
    }
    const [refreshed] = await db
      .select({ ecpayInvoiceNo: purchasesTable.ecpayInvoiceNo })
      .from(purchasesTable)
      .where(eq(purchasesTable.id, purchaseId))
      .limit(1);
    return { status: 400, body: { message: `此訂單已開過發票: ${refreshed?.ecpayInvoiceNo || "unknown"}` } };
  }

  const [purchaseUser] = await db
    .select({ email: usersTable.email, name: usersTable.name, phone: usersTable.phone })
    .from(usersTable)
    .where(eq(usersTable.id, purchase.userId))
    .limit(1);

  const relateNumber = `${orderId ? "ORD" : "INV"}${purchase.id}-${Date.now().toString(36).toUpperCase()}`;
  const isDonation = donation ? "1" : "0";
  const shouldPrint = printInvoice || !!customerIdentifier ? "1" : "0";
  const hasIdentifier = !!customerIdentifier?.trim();

  const customerAddrVal = customerAddr?.trim() || "";
  const finalPrint = (shouldPrint === "1" && !customerAddrVal) ? "0" : shouldPrint;

  const itemName = legacyPurchase && isDigitalFinanceSale(legacyPurchase) ? "數位商品" : "課程費用";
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
        ItemName: itemName,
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
    if (orderId) { await releaseOrderInvoice(orderId, claimToken); return; }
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
      return { status: 502, body: { message: "綠界回應不明，已保留開票鎖定，請先核對發票再處理，勿重複開立" } };
    }

    const result = await response.json() as {
      TransCode: number;
      TransMsg: string;
      Data: string;
    };

    if (result.TransCode !== 1) {
      console.error("ECPay invoice TransCode error:", result);
      await rollbackClaim();
      return { status: 400, body: { message: `綠界傳輸失敗: ${result.TransMsg}` } };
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
      return { status: 400, body: { message: `開立發票失敗: ${decryptedData.RtnMsg}` } };
    }

    const now = new Date();
    await db.transaction(async (tx) => {
      if (!orderId) {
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
      }

      const invoiceRecord = {
        invoiceNo: decryptedData.InvoiceNo,
        invoiceDate: decryptedData.InvoiceDate,
        randomNumber: decryptedData.RandomNumber,
        buyerName: (customerName?.trim() || purchaseUser?.name || ""),
        buyerEmail: (customerEmail?.trim() || purchaseUser?.email || ""),
        buyerIdentifier: hasIdentifier ? customerIdentifier!.trim() : null,
        itemName,
        amount: amountInTWD,
        currency: "TWD",
        source: "ecpay" as const,
        purchaseId: orderId ? null : purchaseId,
      };
      if (orderId) {
        await tx.update(invoicesTable).set(invoiceRecord).where(and(
          eq(invoicesTable.note, orderInvoiceKey(orderId)), eq(invoicesTable.invoiceNo, claimToken)));
      } else {
        await tx.insert(invoicesTable).values(invoiceRecord);
      }
    });

    console.log(`ECPay invoice issued: ${decryptedData.InvoiceNo} for purchase ${purchaseId}`);

    return { status: 200, body: {
      success: true,
      invoiceNo: decryptedData.InvoiceNo,
      invoiceDate: decryptedData.InvoiceDate,
      randomNumber: decryptedData.RandomNumber,
    } };
  } catch (err) {
    console.error("ECPay invoice issue error:", err);
    return { status: 500, body: { message: "開票結果待確認，已保留鎖定。請核對綠界紀錄，勿重複開立" } };
  }
}
