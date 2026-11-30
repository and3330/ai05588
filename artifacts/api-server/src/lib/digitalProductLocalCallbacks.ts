import { Router, urlencoded } from "express";
import { settleDigitalPayment, type DigitalGateways, type DigitalStore } from "./digitalProductCore";
import { localGatewayPayment, type LocalGateway, type VerifiedLocalResult } from "./digitalProductLocalPayments";

export function createDigitalLocalCallbackRouter(deps: {
  store: DigitalStore; gateways: DigitalGateways; baseUrl: () => string;
  verify: (gateway: LocalGateway, body: unknown) => Promise<VerifiedLocalResult | null>;
  log?: (message: string) => void;
}) {
  const router = Router();
  for (const gateway of ["ecpay", "newebpay"] as LocalGateway[]) {
    for (const kind of ["notify", "return"] as const) {
      router.post(`/digital-products/payments/${gateway}/${kind}`, urlencoded({ extended: false, limit: "96kb" }), async (req, res) => {
        try {
          const verified = await deps.verify(gateway, req.body);
          if (!verified) { res.status(400).type("text").send("Invalid payment notification"); return; }
          const purchase = await deps.store.findPurchaseByGatewayPayment(gateway, verified.reference);
          if (!purchase) { res.status(404).type("text").send("Order not found"); return; }
          // Browser returns only navigate. Only the signed server notification may grant rights.
          if (kind === "return") {
            const product = await deps.store.transaction(tx => tx.getProduct(purchase.productId));
            if (!product) { res.status(404).type("text").send("Product not found"); return; }
            res.redirect(303, `${deps.baseUrl()}/digital/${encodeURIComponent(product.slug)}/success?order=${encodeURIComponent(purchase.orderNo)}&lang=${purchase.lang}`);
            return;
          }
          if (!verified.paid) { res.type("text").send(gateway === "ecpay" ? "1|OK" : "SUCCESS"); return; }
          const result = await settleDigitalPayment({
            store: deps.store, gateways: deps.gateways, baseUrl: deps.baseUrl(), log: deps.log,
            verifiedLocalPayment: localGatewayPayment(verified, purchase.orderNo),
          }, { gateway, gatewayPaymentId: verified.reference });
          if (!["paid", "already", "duplicate"].includes(result.outcome)) {
            res.status(400).type("text").send("Payment does not match order"); return;
          }
          res.type("text").send(gateway === "ecpay" ? "1|OK" : "SUCCESS");
        } catch {
          deps.log?.("Digital local payment processing failed");
          res.status(500).type("text").send("Payment processing failed");
        }
      });
    }
  }
  return router;
}
