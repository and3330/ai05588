import { Router, type IRouter } from "express";
import Stripe from "stripe";
import { db } from "@workspace/db";
import { usersTable, creditTransactionsTable, ordersTable } from "@workspace/db/schema";
import { eq, and, sql } from "drizzle-orm";

const router: IRouter = Router();

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  return new Stripe(key);
}

const CREDITS_PER_NTD = 1;

async function fulfillOrder(orderId: number, userId: number, credits: number, orderNumber: string): Promise<boolean> {
  try {
    const result = await db.transaction(async (tx) => {
      const updated = await tx
        .update(ordersTable)
        .set({ status: "paid", updatedAt: new Date() })
        .where(and(eq(ordersTable.id, orderId), eq(ordersTable.status, "pending")))
        .returning({ id: ordersTable.id });

      if (updated.length === 0) {
        return false;
      }

      await tx
        .update(usersTable)
        .set({
          credits: sql`${usersTable.credits} + ${credits}`,
        })
        .where(eq(usersTable.id, userId));

      await tx.insert(creditTransactionsTable).values({
        userId,
        amount: credits,
        type: "topup",
        description: `Stripe 充值 ${credits} 點（訂單 ${orderNumber}）`,
      });

      return true;
    });

    if (result) {
      console.log(`Credits added: user=${userId}, credits=${credits}, order=${orderNumber}`);
    }
    return result;
  } catch (err) {
    console.error("Error fulfilling order:", err);
    return false;
  }
}

router.post("/stripe/create-checkout", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const { amount } = req.body as { amount?: number };
  if (!amount || !Number.isInteger(amount) || amount < 10 || amount > 100000) {
    res.status(400).json({ message: "充值金額需在 10 ~ 100,000 之間（整數）" });
    return;
  }

  const credits = Math.floor(amount * CREDITS_PER_NTD);

  try {
    const stripe = getStripe();

    const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    const [order] = await db
      .insert(ordersTable)
      .values({
        userId: req.session.userId,
        orderNumber,
        productName: `積分充值 ${credits} 點`,
        amount,
        status: "pending",
        paymentMethod: "stripe",
      })
      .returning();

    const baseUrl = process.env.REPLIT_DEV_DOMAIN
      ? `https://${process.env.REPLIT_DEV_DOMAIN}`
      : "http://localhost:3000";

    const studentPortalBase = `${baseUrl}/student-portal`;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "twd",
            product_data: {
              name: `Nocoding AI 大學 - 積分充值`,
              description: `充值 ${credits} 點積分`,
            },
            unit_amount: amount * 100,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${studentPortalBase}/topup?payment=success&order=${orderNumber}`,
      cancel_url: `${studentPortalBase}/topup?payment=cancel`,
      metadata: {
        userId: String(req.session.userId),
        credits: String(credits),
        orderId: String(order.id),
        orderNumber,
      },
    });

    res.json({ url: session.url, orderNumber });
  } catch (err) {
    console.error("Stripe checkout error:", err);
    res.status(500).json({ message: "建立付款連結失敗" });
  }
});

router.post("/stripe/webhook", async (req, res) => {
  const stripe = getStripe();
  const sig = req.headers["stripe-signature"] as string;
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!endpointSecret) {
    console.error("STRIPE_WEBHOOK_SECRET is not set — rejecting webhook");
    res.status(500).send("Webhook configuration error");
    return;
  }

  if (!sig) {
    res.status(400).send("Missing stripe-signature header");
    return;
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(req.body as Buffer, sig, endpointSecret);
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    res.status(400).send("Webhook signature verification failed");
    return;
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const userId = parseInt(session.metadata?.userId || "0", 10);
    const credits = parseInt(session.metadata?.credits || "0", 10);
    const orderId = parseInt(session.metadata?.orderId || "0", 10);
    const orderNumber = session.metadata?.orderNumber || "";

    if (userId && credits && orderId) {
      await fulfillOrder(orderId, userId, credits, orderNumber);
    }
  }

  res.json({ received: true });
});

router.get("/stripe/verify-payment", async (req, res) => {
  if (!req.session.userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const orderNumber = req.query.order as string;
  if (!orderNumber) {
    res.status(400).json({ message: "缺少訂單編號" });
    return;
  }

  try {
    const [order] = await db
      .select()
      .from(ordersTable)
      .where(and(eq(ordersTable.orderNumber, orderNumber), eq(ordersTable.userId, req.session.userId)))
      .limit(1);

    if (!order) {
      res.status(404).json({ message: "找不到訂單" });
      return;
    }

    if (order.status === "pending") {
      try {
        const stripe = getStripe();
        const sessions = await stripe.checkout.sessions.list({
          limit: 100,
        });

        const matchedSession = sessions.data.find(
          (s) => s.metadata?.orderNumber === orderNumber && s.payment_status === "paid",
        );

        if (matchedSession) {
          const credits = parseInt(matchedSession.metadata?.credits || "0", 10);
          const fulfilled = await fulfillOrder(order.id, req.session.userId, credits, orderNumber);
          if (fulfilled) {
            res.json({ status: "paid", credits });
            return;
          }
        }
      } catch (err) {
        console.error("Stripe session lookup error:", err);
      }
    }

    res.json({ status: order.status });
  } catch (err) {
    console.error("Verify payment error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
