import { Router, type IRouter, type Request, type Response } from "express";
import type { Readable } from "node:stream";
import {
  authorizeDigitalDownload, startDigitalCheckout, type DigitalGateways, type DigitalStore, type SettleOutcome,
} from "./digitalProductCore";
import {
  attachmentDisposition, DIGITAL_GATEWAYS, enabledLangs, isDigitalOrderNo, isDigitalLocalGateway, isValidSlug, type DigitalGatewayName,
} from "./digitalProductPolicy";

/**
 * Buyer-facing routes: product info, checkout, order status, "My Downloads" and the file
 * download itself. Everything it needs is passed in, so the same routes run against the
 * real database in production and against an in-memory store in tests.
 */
export type DigitalPublicDeps = {
  store: DigitalStore;
  gateways: DigitalGateways;
  /** True when this gateway would charge real money in the development workspace. */
  blockedInDev?: (gateway: DigitalGatewayName) => boolean;
  hashPassword: (password: string) => Promise<string>;
  baseUrl: () => string;
  /** Confirms a payment with the provider and records it once. */
  settle: (gateway: DigitalGatewayName, gatewayPaymentId: string) => Promise<{ outcome: SettleOutcome }>;
  listMyDownloads: (userId: number) => Promise<unknown[]>;
  countMyDownloads: (userId: number) => Promise<number>;
  openFile: (storagePath: string) => Readable;
  /** Brake on checkout attempts per source address. */
  allowCheckout?: (key: string) => boolean;
};

const clientIp = (req: Request) => req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() || req.ip || "";

export function createDigitalPublicRouter(deps: DigitalPublicDeps): IRouter {
  const router: IRouter = Router();
  // The success page polls; ask the provider about one order at most every few seconds.
  const lastSettleAttempt = new Map<string, number>();

  router.get("/digital-products/:slug", async (req: Request, res: Response) => {
    try {
      const slug = req.params.slug;
      const product = isValidSlug(slug) ? await deps.store.findProductBySlug(slug) : null;
      // Drafts and archived products are invisible to the public.
      if (!product || product.status !== "active") { res.status(404).json({ message: "找不到這個商品" }); return; }
      res.json({
        slug: product.slug, name: product.name, nameEn: product.nameEn,
        priceUsdCents: product.priceUsdCents, currency: "USD", langs: enabledLangs(product),
        priceTwd: product.priceTwd ?? null,
        // Payment methods the page may offer: the ones that are set up on this server.
        gateways: DIGITAL_GATEWAYS.filter(name => deps.gateways[name]?.isConfigured() && (!isDigitalLocalGateway(name) || (product.priceTwd ?? 0) > 0)),
      });
    } catch (err) {
      console.error("Digital product info error:", err instanceof Error ? err.message : "unknown");
      res.status(500).json({ message: "伺服器錯誤" });
    }
  });

  router.post("/digital-products/:slug/checkout", async (req: Request, res: Response) => {
    if (deps.allowCheckout && !deps.allowCheckout(clientIp(req))) {
      res.status(429).json({ message: "嘗試次數過多，請稍後再試 / Too many attempts, please try again later" });
      return;
    }
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      // Only these fields are read. Any price or amount the browser sends is ignored.
      const result = await startDigitalCheckout(
        { store: deps.store, gateways: deps.gateways, hashPassword: deps.hashPassword, baseUrl: deps.baseUrl(), blockedInDev: deps.blockedInDev },
        {
          slug: req.params.slug, lang: body.lang, name: body.name, email: body.email, password: body.password,
          gateway: body.gateway, attribution: body.attribution, referralCode: body.referralCode,
        },
      );
      if (!result.ok) { res.status(result.status).json({ message: result.message, code: result.code }); return; }
      res.json({ url: result.url, orderNo: result.orderNo, ...(result.fields ? { fields: result.fields } : {}) });
    } catch (err) {
      console.error("Digital product checkout error:", err instanceof Error ? err.message : "unknown");
      res.status(500).json({ message: "建立付款連結失敗 / Could not start the payment" });
    }
  });

  router.get("/digital-products/orders/:orderNo", async (req: Request, res: Response) => {
    try {
      const orderNo = req.params.orderNo;
      if (!isDigitalOrderNo(orderNo)) { res.status(404).json({ message: "找不到此訂單" }); return; }
      let purchase = await deps.store.findPurchaseByOrderNo(orderNo);
      if (!purchase) { res.status(404).json({ message: "找不到此訂單" }); return; }
      if (purchase.status === "pending" && purchase.gatewayPaymentId && !isDigitalLocalGateway(purchase.gateway)) {
        const now = Date.now();
        for (const [key, at] of lastSettleAttempt) if (now - at > 60_000) lastSettleAttempt.delete(key);
        if (now - (lastSettleAttempt.get(orderNo) ?? 0) >= 4_000) {
          lastSettleAttempt.set(orderNo, now);
          try {
            // The webhook may be late or (in development) not reach us at all.
            await deps.settle(purchase.gateway, purchase.gatewayPaymentId);
            purchase = (await deps.store.findPurchaseByOrderNo(orderNo)) ?? purchase;
          } catch (err) {
            console.error("Digital order confirmation error:", err instanceof Error ? err.message : "unknown");
          }
        }
      }
      // The page shows success only when the payment is recorded, never because of the redirect.
      res.setHeader("Cache-Control", "no-store");
      res.json({
        status: purchase.status, orderNo: purchase.orderNo, productName: purchase.productName, lang: purchase.lang,
        priceUsdCents: purchase.priceUsdCents, priceTwd: purchase.priceTwd ?? null, currency: purchase.currency ?? "USD",
        accountExisting: purchase.status === "pending" ? null : purchase.accountExisting,
      });
    } catch (err) {
      console.error("Digital order status error:", err instanceof Error ? err.message : "unknown");
      res.status(500).json({ message: "無法查詢訂單" });
    }
  });

  router.get("/digital-downloads/summary", async (req: Request, res: Response) => {
    const userId = req.session?.userId;
    if (!userId) { res.status(401).json({ message: "未登入" }); return; }
    try {
      res.json({ count: await deps.countMyDownloads(userId) });
    } catch (err) {
      console.error("Digital downloads summary error:", err instanceof Error ? err.message : "unknown");
      res.status(500).json({ message: "伺服器錯誤" });
    }
  });

  router.get("/digital-downloads", async (req: Request, res: Response) => {
    const userId = req.session?.userId;
    if (!userId) { res.status(401).json({ message: "未登入" }); return; }
    try {
      res.json({ items: await deps.listMyDownloads(userId) });
    } catch (err) {
      console.error("Digital downloads list error:", err instanceof Error ? err.message : "unknown");
      res.status(500).json({ message: "伺服器錯誤" });
    }
  });

  router.get("/digital-downloads/files/:fileId", async (req: Request, res: Response) => {
    try {
      const decision = await authorizeDigitalDownload(deps.store, { userId: req.session?.userId, fileId: req.params.fileId });
      if (!decision.ok) { res.status(decision.status).json({ message: decision.message }); return; }
      const { file, purchase } = decision;
      await deps.store.logDownload({
        userId: decision.userId, purchaseId: purchase?.id ?? null, fileId: file.id, fileName: file.fileName, ipAddress: clientIp(req) || null,
      });
      streamDigitalFile(res, deps.openFile(file.storagePath), file);
    } catch (err) {
      console.error("Digital download error:", err instanceof Error ? err.message : "unknown");
      if (!res.headersSent) res.status(500).json({ message: "下載失敗，請稍後再試" });
    }
  });

  return router;
}

/** Streams a private file as a download. The storage location is never sent to the browser. */
export function streamDigitalFile(res: Response, stream: Readable, file: { fileName: string; contentType: string; sizeBytes: number }) {
  stream.once("error", err => {
    console.error("Digital file stream error:", err instanceof Error ? err.message : "unknown");
    if (!res.headersSent) res.status(404).json({ message: "檔案暫時無法下載，請聯絡客服" });
    else res.destroy();
  });
  stream.once("readable", () => {
    if (res.headersSent) return;
    res.status(200);
    res.setHeader("Content-Type", file.contentType || "application/octet-stream");
    res.setHeader("Content-Disposition", attachmentDisposition(file.fileName));
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (file.sizeBytes > 0) res.setHeader("Content-Length", String(file.sizeBytes));
    stream.pipe(res);
  });
}
