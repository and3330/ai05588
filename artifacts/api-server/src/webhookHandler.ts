import type { Request, Response } from "express";
import { getStripeClient } from "./stripeClient";
import { db } from "@workspace/db";
import { purchasesTable, usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import type Stripe from "stripe";

export async function handleStripeWebhook(req: Request, res: Response) {
  const stripe = getStripeClient();
  const signature = req.headers["stripe-signature"];

  if (!signature) {
    res.status(400).json({ error: "Missing stripe-signature" });
    return;
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event: Stripe.Event;

  try {
    if (!webhookSecret) {
      const isProduction = process.env.NODE_ENV === "production";
      if (isProduction) {
        console.error("STRIPE_WEBHOOK_SECRET is required in production");
        res.status(500).json({ error: "Webhook configuration error" });
        return;
      }
      console.warn("STRIPE_WEBHOOK_SECRET not set — skipping signature verification (development only)");
      event = JSON.parse((req.body as Buffer).toString()) as Stripe.Event;
    } else {
      const sig = Array.isArray(signature) ? signature[0] : signature;
      event = stripe.webhooks.constructEvent(
        req.body as Buffer,
        sig,
        webhookSecret,
      );
    }
  } catch (err: any) {
    console.error("Webhook signature verification failed:", err.message);
    res.status(400).json({ error: "Webhook signature verification failed" });
    return;
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutCompleted(session);
        break;
      }
      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutExpired(session);
        break;
      }
      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    res.status(200).json({ received: true });
  } catch (err) {
    console.error("Webhook handler error:", err);
    res.status(500).json({ error: "Webhook processing failed" });
  }
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  console.log(`Checkout completed: ${session.id}`);

  const existingPurchases = await db
    .select()
    .from(purchasesTable)
    .where(eq(purchasesTable.stripeCheckoutSessionId, session.id))
    .limit(1);

  if (existingPurchases.length > 0) {
    await db
      .update(purchasesTable)
      .set({
        status: "completed",
        stripePaymentIntentId: session.payment_intent as string,
        amount: session.amount_total ?? 0,
        currency: session.currency ?? "usd",
        updatedAt: new Date(),
      })
      .where(eq(purchasesTable.stripeCheckoutSessionId, session.id));
  } else {
    const userId = session.metadata?.userId;
    if (userId) {
      await db.insert(purchasesTable).values({
        userId: Number(userId),
        stripeCheckoutSessionId: session.id,
        stripePaymentIntentId: session.payment_intent as string,
        productName: "AI一人公司｜打造你的自動賺錢系統",
        amount: session.amount_total ?? 0,
        currency: session.currency ?? "usd",
        status: "completed",
      });
    }
  }

  const customerId = session.customer as string;
  const userId = session.metadata?.userId;
  if (customerId && userId) {
    await db
      .update(usersTable)
      .set({ stripeCustomerId: customerId })
      .where(eq(usersTable.id, Number(userId)));
  }
}

async function handleCheckoutExpired(session: Stripe.Checkout.Session) {
  console.log(`Checkout expired: ${session.id}`);

  await db
    .update(purchasesTable)
    .set({ status: "failed", updatedAt: new Date() })
    .where(eq(purchasesTable.stripeCheckoutSessionId, session.id));
}
