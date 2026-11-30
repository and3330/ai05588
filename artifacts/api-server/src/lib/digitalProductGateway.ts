import crypto from "node:crypto";
import { airwallexRequest, buildHostedCheckoutUrl, isAirwallexConfigured } from "../airwallexClient";
import { getStripeClient } from "../stripeClient";
import { getBaseUrl } from "./base-url";
import { settleDigitalPayment, type DigitalGateway, type DigitalGateways, type SettleOutcome } from "./digitalProductCore";
import { digitalStore } from "./digitalProductStore";
import { liveGatewayBlockedInDev, type DigitalGatewayName } from "./digitalProductPolicy";
import { wiredDigitalLocalGateway } from "./digitalProductLocalWiring";

/** Airwallex hosted checkout in USD, through the client the course flows already use. */
export const airwallexDigitalGateway: DigitalGateway = {
  isConfigured: isAirwallexConfigured,
  async createPayment(input) {
    const intent = (await airwallexRequest("POST", "/api/v1/pa/payment_intents/create", {
      request_id: crypto.randomUUID(),
      amount: input.amountUsdCents / 100,
      currency: "USD",
      merchant_order_id: input.orderNo,
      metadata: input.metadata,
    })) as { id: string; client_secret: string };
    const url = buildHostedCheckoutUrl({
      intentId: intent.id, clientSecret: intent.client_secret, currency: "USD",
      successUrl: input.successUrl, failUrl: input.failUrl,
      customerEmail: input.customerEmail, customerName: input.customerName,
    });
    return { id: intent.id, url };
  },
  async retrievePayment(id) {
    const intent = (await airwallexRequest("GET", `/api/v1/pa/payment_intents/${encodeURIComponent(id)}`)) as {
      id: string; status: string; amount: number; currency: string; merchant_order_id?: string;
    };
    const amount = Number(intent.amount);
    return {
      id: intent.id, paid: intent.status === "SUCCEEDED",
      amountCents: Number.isFinite(amount) ? Math.round(amount * 100) : null,
      currency: intent.currency, orderNo: intent.merchant_order_id ?? null,
    };
  },
};

/**
 * Stripe Checkout in USD, through the same client and the same kind of session the course
 * checkout opens (mode "payment", card, one line with price_data). The session carries the
 * digital-product marker in its metadata and our order number as client_reference_id.
 */
export const stripeDigitalGateway: DigitalGateway = {
  isConfigured: () => Boolean(process.env.STRIPE_SECRET_KEY),
  async createPayment(input) {
    const session = await getStripeClient().checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      customer_email: input.customerEmail,
      client_reference_id: input.orderNo,
      line_items: [{
        price_data: { currency: "usd", product_data: { name: input.productName }, unit_amount: input.amountUsdCents },
        quantity: 1,
      }],
      success_url: input.successUrl,
      cancel_url: input.failUrl,
      metadata: input.metadata,
    });
    if (!session.url) throw new Error("Stripe did not return a checkout page");
    return { id: session.id, url: session.url };
  },
  async retrievePayment(id) {
    const session = await getStripeClient().checkout.sessions.retrieve(id);
    return {
      id: session.id, paid: session.payment_status === "paid",
      amountCents: typeof session.amount_total === "number" ? session.amount_total : null,
      currency: session.currency ?? "", orderNo: session.client_reference_id ?? null,
    };
  },
};

export const digitalGateways: DigitalGateways = {
  airwallex: airwallexDigitalGateway, stripe: stripeDigitalGateway,
  ecpay: wiredDigitalLocalGateway("ecpay"), newebpay: wiredDigitalLocalGateway("newebpay"),
};

/** The brake used by checkout: a live gateway in the development workspace opens no payment. */
export function digitalGatewayBlockedInDev(gateway: DigitalGatewayName): boolean {
  return liveGatewayBlockedInDev(gateway, process.env);
}

export function settleDigitalGatewayPayment(gateway: DigitalGatewayName, gatewayPaymentId: string): Promise<{ outcome: SettleOutcome; purchaseId?: number }> {
  return settleDigitalPayment(
    { store: digitalStore, gateways: digitalGateways, baseUrl: getBaseUrl(), log: message => console.error(message) },
    { gateway, gatewayPaymentId },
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
  const result = await settleDigitalGatewayPayment("airwallex", intentId);
  console.log(`Airwallex digital product payment ${intentId}: ${result.outcome}`);
  if (result.outcome === "not_paid") throw new Error("Digital product payment not yet confirmed by the provider");
}

/**
 * Entry point for the Stripe webhook, same contract: the event only says which session to
 * look at; whether it is paid, for how much and for which order is read back from Stripe.
 */
export async function handleDigitalProductStripeEvent(event: { type?: string; data?: { object?: unknown } }): Promise<void> {
  if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.async_payment_succeeded") return;
  const sessionId = (event.data?.object as { id?: unknown } | undefined)?.id;
  if (typeof sessionId !== "string" || !sessionId) return;
  const result = await settleDigitalGatewayPayment("stripe", sessionId);
  console.log(`Stripe digital product payment ${sessionId}: ${result.outcome}`);
  if (result.outcome === "not_paid") throw new Error("Digital product payment not yet confirmed by the provider");
}
