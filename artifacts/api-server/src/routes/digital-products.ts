import { Router, type IRouter, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import { requireAdmin } from "./admin";
import { requireSameOrigin } from "../lib/require-same-origin";
import { getBaseUrl } from "../lib/base-url";
import { sendRawEmail } from "../lib/email";
import { SignupLimiter } from "../lib/signupLimit";
import { createDigitalPublicRouter, streamDigitalFile } from "../lib/digitalProductPublicRoutes";
import { digitalDownloadsUrl } from "../lib/digitalProductCore";
import { digitalGatewayBlockedInDev, digitalGateways, settleDigitalGatewayPayment } from "../lib/digitalProductGateway";
import { importDigitalFileFromCdn } from "../lib/digitalProductImport";
import { assertPublicUrl } from "../lib/seoCheck";
import {
  adminAddFile, adminCreateProduct, adminDeleteFile, adminFindFile, adminGetProduct, adminListProducts,
  adminListPurchases, adminMarkRefunded, adminReorderFiles, adminSaveTemplate, adminSetStatus, adminUpdateProduct,
  countMyDownloads, digitalStore, findAdminEmail, langsMissingFiles, listMyDownloads, type ProductInput,
} from "../lib/digitalProductStore";
import { deleteDigitalObject, openDigitalObject, signDigitalUpload, statDigitalObject, writeDigitalObject } from "../lib/digitalProductStorage";
import {
  checkDigitalFile, DEFAULT_DIGITAL_EMAIL, DIGITAL_EMAIL_VARIABLES, DIGITAL_IMPORT_HOST, DIGITAL_MAX_FILE_BYTES, DIGITAL_SUPPORT_EMAIL,
  digitalGatewayModes, editionFor, enabledLangs, isDigitalLang, isIssuedDigitalStoragePath, isValidSlug, newDigitalStoragePath,
  parsePriceUsdToCents, productNameFor, renderDigitalEmail,
} from "../lib/digitalProductPolicy";

/**
 * Digital products (e-books, skill packs).
 * Buyer routes come from createDigitalPublicRouter; the admin routes below are for the
 * `admin` role only (sub_admin is refused, the same as plan and price management).
 * Nothing here reads or writes courses, plans or enrollments.
 */
const router: IRouter = Router();

// Twenty checkout attempts per address per hour: each one hashes a password and opens a payment.
const checkoutLimiter = new SignupLimiter(20, 60 * 60_000);

router.use(createDigitalPublicRouter({
  store: digitalStore,
  gateways: digitalGateways,
  blockedInDev: digitalGatewayBlockedInDev,
  hashPassword: password => bcrypt.hash(password, 10),
  baseUrl: getBaseUrl,
  settle: settleDigitalGatewayPayment,
  listMyDownloads,
  countMyDownloads,
  openFile: openDigitalObject,
  allowCheckout: key => checkoutLimiter.allow(key || "unknown"),
}));

const idOf = (value: unknown) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};
const isUniqueViolation = (err: unknown) => {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
};
const fail = (res: Response, label: string, err: unknown) => {
  console.error(`${label}:`, err instanceof Error ? err.message : "unknown");
  res.status(500).json({ message: "伺服器錯誤" });
};

function readProductInput(body: Record<string, unknown>): { ok: true; value: ProductInput } | { ok: false; message: string } {
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 200) : "";
  const nameEn = typeof body.nameEn === "string" && body.nameEn.trim() ? body.nameEn.trim().slice(0, 200) : null;
  const slug = typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";
  const priceUsdCents = parsePriceUsdToCents(body.priceUsd);
  const priceTwd = body.priceTwd === "" || body.priceTwd === null ? null : Number(body.priceTwd);
  if (body.priceTwd !== undefined && priceTwd !== null && (!Number.isSafeInteger(priceTwd) || priceTwd <= 0 || priceTwd > 1_000_000)) {
    return { ok: false, message: "台幣價格請填 1 到 1,000,000 的整數，或留空停用台幣付款" };
  }
  const langZhEnabled = body.langZhEnabled === true;
  const langEnEnabled = body.langEnEnabled === true;
  const sortOrder = Number.isInteger(body.sortOrder) ? Number(body.sortOrder) : 0;
  if (!name) return { ok: false, message: "請填寫商品名稱" };
  if (!isValidSlug(slug)) return { ok: false, message: "代碼只能用小寫英文、數字和連字號（例如 ai-employee-pack-basic）" };
  if (priceUsdCents === null) return { ok: false, message: "價格請填美金金額，US$1 到 US$5,000，最多兩位小數" };
  if (!langZhEnabled && !langEnEnabled) return { ok: false, message: "至少要開一個語言版本" };
  return { ok: true, value: { slug, name, nameEn, priceUsdCents, ...(body.priceTwd !== undefined ? { priceTwd } : {}), langZhEnabled, langEnEnabled, sortOrder } };
}

router.get("/admin/digital-products", requireAdmin, async (_req: Request, res: Response) => {
  try {
    res.json({ products: await adminListProducts(), maxFileBytes: DIGITAL_MAX_FILE_BYTES });
  } catch (err) { fail(res, "Admin list digital products error", err); }
});

/**
 * Which mode each payment gateway is in, so an admin can tell before testing whether a
 * payment would be real. It answers with these words only and never with any part of a key.
 */
router.get("/admin/digital-products/gateway-mode", requireAdmin, (_req: Request, res: Response) => {
  res.setHeader("Cache-Control", "no-store");
  res.json(digitalGatewayModes(process.env));
});

/**
 * Copies a file that is already on the company CDN into private storage and registers it
 * as a download of one product and language. The address is used once to fetch the bytes;
 * it is not stored, returned or logged.
 */
router.post("/admin/digital-products/import-from-cdn", requireAdmin, requireSameOrigin, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (!isValidSlug(body.slug) || !isDigitalLang(body.lang)) { res.status(400).json({ message: "請指定商品代碼和語言版本" }); return; }
  try {
    const product = await digitalStore.findProductBySlug(body.slug);
    if (!product) { res.status(404).json({ message: "找不到這個商品" }); return; }
    const imported = await importDigitalFileFromCdn({
      fetch: (url, init) => fetch(url, init),
      resolvesToPublicAddress: async url => (await assertPublicUrl(url)).ok,
      newStoragePath: newDigitalStoragePath,
      openWrite: writeDigitalObject,
      remove: deleteDigitalObject,
    }, body.url);
    if (!imported.ok) { res.status(imported.status).json({ message: imported.message }); return; }
    const { file } = imported;
    const displayName = typeof body.displayName === "string" && body.displayName.trim()
      ? body.displayName.trim().slice(0, 200) : file.fileName;
    try {
      const row = await adminAddFile({ productId: product.id, lang: body.lang, displayName, ...file });
      // The log names the file, never where it came from.
      console.log(`Digital import: stored ${file.fileName} (${file.sizeBytes} bytes) for ${product.slug}/${body.lang}`);
      res.status(201).json({ id: row.id, lang: row.lang, displayName: row.displayName, fileName: row.fileName, sizeBytes: row.sizeBytes });
    } catch (err) {
      await deleteDigitalObject(file.storagePath).catch(() => {});
      throw err;
    }
  } catch (err) {
    // Fetch errors can carry the address in their message, so only the error's kind is logged.
    console.error("Admin digital import error:", err instanceof Error ? err.name : "unknown");
    res.status(502).json({ message: "匯入失敗，請確認網址可以開啟後再試一次" });
  }
});

router.post("/admin/digital-products", requireAdmin, requireSameOrigin, async (req: Request, res: Response) => {
  const input = readProductInput((req.body ?? {}) as Record<string, unknown>);
  if (!input.ok) { res.status(400).json({ message: input.message }); return; }
  try {
    // New products always start as drafts. This creates no course, plan or enrollment.
    res.status(201).json(await adminCreateProduct(input.value));
  } catch (err) {
    if (isUniqueViolation(err)) { res.status(409).json({ message: "這個代碼已經有商品在用" }); return; }
    fail(res, "Admin create digital product error", err);
  }
});

router.get("/admin/digital-products/:id", requireAdmin, async (req: Request, res: Response) => {
  const id = idOf(req.params.id);
  if (!id) { res.status(404).json({ message: "找不到這個商品" }); return; }
  try {
    const detail = await adminGetProduct(id);
    if (!detail) { res.status(404).json({ message: "找不到這個商品" }); return; }
    res.json({
      ...detail,
      emailVariables: DIGITAL_EMAIL_VARIABLES,
      importHost: DIGITAL_IMPORT_HOST,
      defaultEmails: DEFAULT_DIGITAL_EMAIL,
      downloadUrl: digitalDownloadsUrl(getBaseUrl()),
      checkoutUrls: Object.fromEntries(enabledLangs(detail.product).map(lang =>
        [lang, `${getBaseUrl()}/digital/${detail.product.slug}/checkout?lang=${lang}`])),
    });
  } catch (err) { fail(res, "Admin get digital product error", err); }
});

router.put("/admin/digital-products/:id", requireAdmin, requireSameOrigin, async (req: Request, res: Response) => {
  const id = idOf(req.params.id);
  const input = readProductInput((req.body ?? {}) as Record<string, unknown>);
  if (!id) { res.status(404).json({ message: "找不到這個商品" }); return; }
  if (!input.ok) { res.status(400).json({ message: input.message }); return; }
  try {
    const current = await adminGetProduct(id);
    if (!current) { res.status(404).json({ message: "找不到這個商品" }); return; }
    if (current.product.status === "active") {
      const missing = await langsMissingFiles({ id, ...input.value });
      if (missing.length) {
        res.status(400).json({ message: `上架中的商品，每個語言版本都要有檔案。請先上傳${missing.map(l => (l === "zh" ? "中文版" : "英文版")).join("、")}的檔案，或先下架。` });
        return;
      }
    }
    res.json(await adminUpdateProduct(id, input.value));
  } catch (err) {
    if (isUniqueViolation(err)) { res.status(409).json({ message: "這個代碼已經有商品在用" }); return; }
    fail(res, "Admin update digital product error", err);
  }
});

router.post("/admin/digital-products/:id/status", requireAdmin, requireSameOrigin, async (req: Request, res: Response) => {
  const id = idOf(req.params.id);
  const status = (req.body as { status?: unknown } | undefined)?.status;
  if (!id) { res.status(404).json({ message: "找不到這個商品" }); return; }
  if (status !== "draft" && status !== "active" && status !== "archived") { res.status(400).json({ message: "狀態不正確" }); return; }
  try {
    const current = await adminGetProduct(id);
    if (!current) { res.status(404).json({ message: "找不到這個商品" }); return; }
    if (status === "active") {
      // A buyer must never pay for a language edition that has nothing to download.
      const missing = await langsMissingFiles(current.product);
      if (missing.length) {
        res.status(400).json({ message: `還不能上架：${missing.map(l => (l === "zh" ? "中文版" : "英文版")).join("、")}還沒有上傳檔案。` });
        return;
      }
    }
    res.json(await adminSetStatus(id, status));
  } catch (err) { fail(res, "Admin set digital product status error", err); }
});

function readTemplate(req: Request) {
  const body = (req.body ?? {}) as Record<string, unknown>;
  return {
    subject: typeof body.subject === "string" ? body.subject.slice(0, 200) : "",
    body: typeof body.body === "string" ? body.body.slice(0, 20_000) : "",
  };
}

router.put("/admin/digital-products/:id/email-templates/:lang", requireAdmin, requireSameOrigin, async (req: Request, res: Response) => {
  const id = idOf(req.params.id);
  const lang = req.params.lang;
  if (!id || !isDigitalLang(lang)) { res.status(404).json({ message: "找不到這個商品或語言" }); return; }
  try {
    if (!(await adminGetProduct(id))) { res.status(404).json({ message: "找不到這個商品" }); return; }
    const template = readTemplate(req);
    await adminSaveTemplate(id, lang, template.subject.trim(), template.body.trim());
    res.json({ ok: true });
  } catch (err) { fail(res, "Admin save digital email template error", err); }
});

async function renderForAdmin(req: Request, res: Response) {
  const id = idOf(req.params.id);
  const lang = req.params.lang;
  if (!id || !isDigitalLang(lang)) { res.status(404).json({ message: "找不到這個商品或語言" }); return null; }
  const detail = await adminGetProduct(id);
  if (!detail) { res.status(404).json({ message: "找不到這個商品" }); return null; }
  const admin = await findAdminEmail(req.session.userId!);
  if (!admin) { res.status(401).json({ message: "未登入" }); return null; }
  // Renders what is typed in the form right now, with sample values, so it can be checked before saving.
  const mail = renderDigitalEmail({
    lang, template: readTemplate(req),
    vars: {
      name: admin.name, productName: productNameFor(detail.product, lang), edition: editionFor(detail.product, lang),
      downloadUrl: digitalDownloadsUrl(getBaseUrl()), orderId: "DGP-SAMPLE000000000000000000",
    },
  });
  return { mail, admin };
}

router.post("/admin/digital-products/:id/email-templates/:lang/preview", requireAdmin, requireSameOrigin, async (req: Request, res: Response) => {
  try {
    const rendered = await renderForAdmin(req, res);
    if (rendered) res.json(rendered.mail);
  } catch (err) { fail(res, "Admin preview digital email error", err); }
});

router.post("/admin/digital-products/:id/email-templates/:lang/test", requireAdmin, requireSameOrigin, async (req: Request, res: Response) => {
  try {
    // The recipient is always the signed-in admin's own stored address. A recipient in the
    // request is refused unless it is that same address, so this can never relay mail.
    const requested = (req.body as { to?: unknown } | undefined)?.to;
    const rendered = await renderForAdmin(req, res);
    if (!rendered) return;
    if (requested !== undefined && (typeof requested !== "string" || requested.trim().toLowerCase() !== rendered.admin.email.trim().toLowerCase())) {
      res.status(400).json({ message: "測試信只能寄給您自己的 Email" });
      return;
    }
    const sent = await sendRawEmail({
      to: rendered.admin.email, subject: `[測試] ${rendered.mail.subject}`, html: rendered.mail.html, replyTo: DIGITAL_SUPPORT_EMAIL,
    });
    if (!sent) { res.status(502).json({ message: "測試信沒有寄出，請確認寄信服務的設定" }); return; }
    res.json({ ok: true, to: rendered.admin.email });
  } catch (err) { fail(res, "Admin test digital email error", err); }
});

router.post("/admin/digital-products/:id/files/upload-url", requireAdmin, requireSameOrigin, async (req: Request, res: Response) => {
  const id = idOf(req.params.id);
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (!id || !isDigitalLang(body.lang)) { res.status(400).json({ message: "請選擇語言版本" }); return; }
  const checked = checkDigitalFile({ fileName: body.fileName, sizeBytes: body.sizeBytes });
  if (!checked.ok) { res.status(400).json({ message: checked.message }); return; }
  try {
    if (!(await adminGetProduct(id))) { res.status(404).json({ message: "找不到這個商品" }); return; }
    const storagePath = newDigitalStoragePath();
    res.json({ uploadUrl: await signDigitalUpload(storagePath), storagePath, contentType: checked.contentType });
  } catch (err) { fail(res, "Admin digital upload URL error", err); }
});

router.post("/admin/digital-products/:id/files", requireAdmin, requireSameOrigin, async (req: Request, res: Response) => {
  const id = idOf(req.params.id);
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (!id || !isDigitalLang(body.lang)) { res.status(400).json({ message: "請選擇語言版本" }); return; }
  if (!isIssuedDigitalStoragePath(body.storagePath)) { res.status(400).json({ message: "上傳位置不正確，請重新上傳" }); return; }
  try {
    if (!(await adminGetProduct(id))) { res.status(404).json({ message: "找不到這個商品" }); return; }
    // The size on record is what is actually in storage, not what the browser claimed.
    const stored = await statDigitalObject(body.storagePath);
    if (!stored) { res.status(400).json({ message: "檔案還沒有上傳完成，請重新上傳" }); return; }
    const checked = checkDigitalFile({ fileName: body.fileName, sizeBytes: stored.sizeBytes });
    if (!checked.ok) {
      await deleteDigitalObject(body.storagePath).catch(() => {});
      res.status(400).json({ message: checked.message });
      return;
    }
    const displayName = typeof body.displayName === "string" && body.displayName.trim()
      ? body.displayName.trim().slice(0, 200) : checked.fileName;
    res.status(201).json(await adminAddFile({
      productId: id, lang: body.lang, displayName, storagePath: body.storagePath,
      fileName: checked.fileName, sizeBytes: stored.sizeBytes, contentType: checked.contentType,
    }));
  } catch (err) {
    if (isUniqueViolation(err)) { res.status(409).json({ message: "這個檔案已經登記過了" }); return; }
    fail(res, "Admin add digital file error", err);
  }
});

router.post("/admin/digital-products/:id/files/reorder", requireAdmin, requireSameOrigin, async (req: Request, res: Response) => {
  const id = idOf(req.params.id);
  const body = (req.body ?? {}) as { lang?: unknown; ids?: unknown };
  const ids = Array.isArray(body.ids) ? body.ids.map(idOf) : [];
  if (!id || !isDigitalLang(body.lang) || ids.length === 0 || ids.some(v => v === null)) { res.status(400).json({ message: "排序資料不正確" }); return; }
  try {
    if (!(await adminReorderFiles(id, body.lang, ids as number[]))) { res.status(400).json({ message: "檔案清單已經變動，請重新整理後再排序" }); return; }
    res.json({ ok: true });
  } catch (err) { fail(res, "Admin reorder digital files error", err); }
});

router.delete("/admin/digital-products/files/:fileId", requireAdmin, requireSameOrigin, async (req: Request, res: Response) => {
  const fileId = idOf(req.params.fileId);
  if (!fileId) { res.status(404).json({ message: "找不到這個檔案" }); return; }
  try {
    const file = await adminFindFile(fileId);
    if (!file) { res.status(404).json({ message: "找不到這個檔案" }); return; }
    const detail = await adminGetProduct(file.productId);
    if (detail?.product.status === "active" && !detail.files.some(f => f.lang === file.lang && f.id !== file.id)
      && enabledLangs(detail.product).includes(file.lang)) {
      res.status(400).json({ message: "這是上架中商品這個語言版本的最後一個檔案。請先上傳新檔，或先下架再刪。" });
      return;
    }
    await adminDeleteFile(fileId);
    await deleteDigitalObject(file.storagePath).catch(err =>
      console.error("Digital file object delete failed:", err instanceof Error ? err.message : "unknown"));
    res.json({ ok: true });
  } catch (err) { fail(res, "Admin delete digital file error", err); }
});

/** Lets the admin check what was uploaded. Buyers use /digital-downloads/files/:fileId. */
router.get("/admin/digital-products/files/:fileId/download", requireAdmin, async (req: Request, res: Response) => {
  const fileId = idOf(req.params.fileId);
  try {
    const file = fileId ? await adminFindFile(fileId) : null;
    if (!file) { res.status(404).json({ message: "找不到這個檔案" }); return; }
    streamDigitalFile(res, openDigitalObject(file.storagePath), file);
  } catch (err) {
    if (!res.headersSent) fail(res, "Admin download digital file error", err);
  }
});

router.get("/admin/digital-products/:id/purchases", requireAdmin, async (req: Request, res: Response) => {
  const id = idOf(req.params.id);
  if (!id) { res.status(404).json({ message: "找不到這個商品" }); return; }
  try {
    res.json({ purchases: await adminListPurchases(id) });
  } catch (err) { fail(res, "Admin list digital purchases error", err); }
});

router.post("/admin/digital-purchases/:id/mark-refunded", requireAdmin, requireSameOrigin, async (req: Request, res: Response) => {
  const id = idOf(req.params.id);
  if (!id) { res.status(404).json({ message: "找不到這筆訂單" }); return; }
  try {
    // Record-keeping only: the money itself is refunded by hand in the payment provider.
    const result = await adminMarkRefunded(id);
    if (!result.refunded) { res.status(409).json({ message: "這筆訂單不是已付款狀態，無法標記退款" }); return; }
    const { commission } = result;
    // A commission already paid into the referrer's balance is not taken back automatically.
    const notice = commission.confirmedCount > 0
      ? `這筆訂單的推薦佣金 NT$${commission.confirmedAmount} 已經確認並加進推薦人餘額，系統沒有自動扣回，請人工處理。`
      : commission.cancelledCount > 0 ? `已取消這筆訂單尚未確認的推薦佣金 NT$${commission.cancelledAmount}。` : null;
    if (commission.cancelledCount > 0) console.log(`Digital purchase ${id} (${result.orderNo}) refunded: cancelled ${commission.cancelledCount} pending referral commission(s), NT$${commission.cancelledAmount}`);
    if (commission.confirmedCount > 0) {
      console.warn(`Digital purchase ${id} (${result.orderNo}) refunded: referral commission already confirmed, NOT reversed. ` +
        `NT$${commission.confirmedAmount}, commission line id ${commission.confirmedIds.join(", ")}. Needs manual handling.`);
    }
    res.json({ ok: true, referralCommission: commission, notice });
  } catch (err) { fail(res, "Admin mark digital purchase refunded error", err); }
});

// One line at startup so the mode can be checked in the log. Words only, never a key.
{
  const mode = digitalGatewayModes(process.env);
  console.log(`Digital products payment mode: stripe=${mode.stripe} airwallex=${mode.airwallex} (${mode.environment})`);
}

export default router;
