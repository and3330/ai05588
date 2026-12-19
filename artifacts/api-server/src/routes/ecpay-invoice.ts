import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { purchasesTable, usersTable, invoicesTable } from "@workspace/db/schema";
import { eq, and, isNull, sql } from "drizzle-orm";
import { getEcpayConfig, ecpayAesEncrypt, ecpayAesDecrypt, issueEcpayInvoice, type EcpayInvoiceInput } from "../lib/ecpayInvoice";
import { orderInvoiceKey } from "../lib/orderAfterSales";

const router: IRouter = Router();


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

  const result = await issueEcpayInvoice(req.body as EcpayInvoiceInput);
  res.status(result.status).json(result.body);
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

  const { purchaseId, orderId, invoiceNo, invoiceDate, reason } = req.body;
  if (!invoiceNo || !invoiceDate) {
    res.status(400).json({ message: "發票號碼與開立日期為必填" });
    return;
  }
  if (orderId) {
    if (purchaseId || !Number.isSafeInteger(orderId) || orderId <= 0) {
      res.status(400).json({ message: "訂單編號不正確" }); return;
    }
    const [linked] = await db.select().from(invoicesTable).where(and(
      eq(invoicesTable.note, orderInvoiceKey(orderId)), eq(invoicesTable.invoiceNo, invoiceNo)));
    if (!linked || linked.invoiceNo.startsWith("ISSUING-") || linked.invoiceDate?.split(" ")[0] !== invoiceDate) {
      res.status(409).json({ message: "發票與訂單不符或開票結果待確認" }); return;
    }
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

    if (orderId) {
      await db.update(invoicesTable).set({ note: `void:${orderInvoiceKey(orderId)}` })
        .where(and(eq(invoicesTable.note, orderInvoiceKey(orderId)), eq(invoicesTable.invoiceNo, invoiceNo)));
    } else if (purchaseId) {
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
