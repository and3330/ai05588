import crypto from "node:crypto";
import { airwallexRequest, buildHostedCheckoutUrl, isAirwallexConfigured } from "../airwallexClient";
import { getBaseUrl } from "./base-url";
import { settleDigitalPayment, type DigitalGateway, type SettleOutcome } from "./digitalProductCore";
import { digitalStore } from "./digitalProductStore";

/** Airwallex hosted checkout in USD, through the client the course flows already use. */
export const airwallexDigitalGateway: DigitalGateway = {
  isConfigured: isAirwallexConfigured,
  async createIntent(input) {
    const intent = (await airwallexRequest("POST", "/api/v1/pa/payment_intents/create", {
      request_id: crypto.randomUUID(),
      amount: input.amountUsd,
      currency: "USD",
      merchant_order_id: input.orderNo,
      metadata: input.metadata,
    })) as { id: string; client_secret: string };
    return { id: intent.id, clientSecret: intent.client_secret };
  },
  checkoutUrl: input => buildHostedCheckoutUrl({
    intentId: input.intentId, clientSecret: input.clientSecret, currency: "USD",
    successUrl: input.successUrl, failUrl: input.failUrl,
    customerEmail: input.customerEmail, customerName: input.customerName,
  }),
  async retrieveIntent(id) {
    const intent = (await airwallexRequest("GET", `/api/v1/pa/payment_intents/${encodeURIComponent(id)}`)) as {
      id: string; status: string; amount: number; currency: string; merchant_order_id?: string;
    };
    return { id: intent.id, status: intent.status, amount: Number(intent.amount), currency: intent.currency, merchantOrderId: intent.merchant_order_id ?? null };
  },
};

export function settleAirwallexDigitalPayment(gatewayPaymentId: string): Promise<{ outcome: SettleOutcome; purchaseId?: number }> {
  return settleDigitalPayment(
    { store: digitalStore, gateway: airwallexDigitalGateway, baseUrl: getBaseUrl(), log: message => console.error(message) },
    { gateway: "airwallex", gatewayPaymentId },
  );
}

/**
 * Entry point for the Airwallex webhook once it has verified the signature and seen the
 * digital-product marker. Throwing makes the webhook answer 500 so the provider re-sends.
 */
export async function handleDigitalProductAirwallexEvent(event: { name?: string; data?: { object?: { id?: string } } }): Promise<void> {
  if (event.name !== "payment_intent.succeeded") return;
  const intentId = event.data?.object?.id;
  if (!intentId) return;
  const result = await settleAirwallexDigitalPayment(intentId);
  console.log(`Airwallex digital product payment ${intentId}: ${result.outcome}`);
  if (result.outcome === "not_paid") throw new Error("Digital product payment not yet confirmed by the provider");
}
