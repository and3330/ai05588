import { Router, type IRouter } from "express";
import Stripe from "stripe";
import { db } from "@workspace/db";
import { usersTable, creditTransactionsTable, ordersTable, purchasesTable } from "@workspace/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { getStripeClient } from "../stripeClient";

const router: IRouter = Router();

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  return new Stripe(key);
}

const CREDITS_PER_NTD = 1;
const COURSE_PRODUCT_NAME = "AI一人公司｜打造你的自動賺錢系統";

export const pendingPasswordHashes = new Map<string, string>();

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

router.post("/stripe/landing-checkout", async (req, res) => {
  const { email, name, plan, password } = req.body as { email?: string; name?: string; plan?: string; password?: string };

  if (!email || !name) {
    res.status(400).json({ message: "請填寫姓名和 Email" });
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    res.status(400).json({ message: "請填寫有效的 Email" });
    return;
  }

  const isSeminarPlan = plan === "seminar";
  const amount = isSeminarPlan ? 5980 : 6980;
  const planLabel = isSeminarPlan ? "說明會限定優惠" : "直接購買";

  if (!password || password.length < 6) {
    res.status(400).json({ message: "密碼至少需要 6 個字元" });
    return;
  }

  const bcrypt = await import("bcryptjs");
  const passwordHash = await bcrypt.hash(password, 10);

  try {
    const stripe = getStripe();

    const baseUrl = process.env.REPLIT_DEV_DOMAIN
      ? `https://${process.env.REPLIT_DEV_DOMAIN}`
      : `https://${process.env.REPLIT_DOMAINS?.split(",")[0] || "localhost:3000"}`;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      customer_email: email,
      line_items: [
        {
          price_data: {
            currency: "twd",
            product_data: {
              name: `Nocoding AI 大學 — ${COURSE_PRODUCT_NAME}`,
              description: `完整課程方案（${planLabel}）｜含 6 大素材包 + 終身學員社群`,
            },
            unit_amount: amount * 100,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${baseUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/checkout?cancelled=1`,
      metadata: {
        type: "landing_purchase",
        customerName: name,
        customerEmail: email,
        plan: isSeminarPlan ? "seminar" : "direct",
        amount: String(amount),
      },
    });

    pendingPasswordHashes.set(session.id, passwordHash);
    setTimeout(() => pendingPasswordHashes.delete(session.id), 2 * 60 * 60 * 1000);

    res.json({ url: session.url });
  } catch (err) {
    console.error("Landing checkout error:", err);
    res.status(500).json({ message: "建立付款連結失敗" });
  }
});

router.get("/stripe/products", async (_req, res) => {
  try {
    const stripe = getStripeClient();
    const products = await stripe.products.list({ active: true, limit: 10 });

    const courseProducts = products.data.filter(
      (p) => p.metadata?.type === "course",
    );

    const productsWithPrices = await Promise.all(
      courseProducts.map(async (product) => {
        const prices = await stripe.prices.list({
          product: product.id,
          active: true,
          limit: 5,
        });
        return {
          id: product.id,
          name: product.name,
          description: product.description,
          metadata: product.metadata,
          prices: prices.data.map((p) => ({
            id: p.id,
            unitAmount: p.unit_amount,
            currency: p.currency,
            recurring: p.recurring,
          })),
        };
      }),
    );

    res.json({ data: productsWithPrices });
  } catch (err) {
    console.error("Error listing products:", err);
    res.status(500).json({ message: "無法取得產品列表" });
  }
});

router.post("/stripe/checkout", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const { priceId } = req.body;
    if (!priceId) {
      res.status(400).json({ message: "缺少 priceId" });
      return;
    }

    const stripe = getStripeClient();
    const price = await stripe.prices.retrieve(priceId);
    if (!price || !price.active) {
      res.status(400).json({ message: "無效的價格方案" });
      return;
    }
    const product = await stripe.products.retrieve(price.product as string);
    if (!product || !product.active || product.metadata?.type !== "course") {
      res.status(400).json({ message: "無效的產品" });
      return;
    }

    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (!user) {
      res.status(404).json({ message: "使用者不存在" });
      return;
    }

    let customerId = user.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.name,
        metadata: { userId: String(user.id) },
      });
      customerId = customer.id;

      await db
        .update(usersTable)
        .set({ stripeCustomerId: customerId })
        .where(eq(usersTable.id, userId));
    }

    const baseUrl = `https://${process.env.REPLIT_DOMAINS?.split(",")[0] || req.get("host")}`;
    const studentPortalBase = `${baseUrl}/student-portal`;

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: "payment",
      success_url: `${studentPortalBase}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${studentPortalBase}/checkout/cancel`,
      metadata: {
        userId: String(user.id),
      },
    });

    await db.insert(purchasesTable).values({
      userId: user.id,
      stripeCheckoutSessionId: session.id,
      productName: COURSE_PRODUCT_NAME,
      amount: 0,
      currency: "usd",
      status: "pending",
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error("Checkout error:", err);
    res.status(500).json({ message: "建立結帳失敗" });
  }
});

router.get("/stripe/purchase-status", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const purchases = await db
      .select()
      .from(purchasesTable)
      .where(eq(purchasesTable.userId, userId));

    const hasPurchased = purchases.some((p) => p.status === "completed");

    res.json({
      purchased: hasPurchased,
      purchases: purchases.map((p) => ({
        id: p.id,
        productName: p.productName,
        amount: p.amount,
        currency: p.currency,
        status: p.status,
        createdAt: p.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("Purchase status error:", err);
    res.status(500).json({ message: "無法查詢購買狀態" });
  }
});

router.get("/stripe/checkout-session", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const sessionId = req.query.session_id as string;
  if (!sessionId) {
    res.status(400).json({ message: "缺少 session_id" });
    return;
  }

  try {
    const stripe = getStripeClient();
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.metadata?.userId !== String(userId)) {
      res.status(403).json({ message: "無權限查詢此結帳" });
      return;
    }

    res.json({
      status: session.payment_status,
    });
  } catch (err) {
    console.error("Checkout session query error:", err);
    res.status(500).json({ message: "無法查詢結帳狀態" });
  }
});

router.get("/stripe/landing-purchase-info", async (req, res) => {
  const sessionId = req.query.session_id as string;
  if (!sessionId) {
    res.status(400).json({ message: "缺少 session_id" });
    return;
  }

  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.metadata?.type !== "landing_purchase") {
      res.status(404).json({ message: "找不到此訂單" });
      return;
    }

    res.json({
      status: session.payment_status,
      email: session.metadata?.customerEmail || session.customer_email || "",
      name: session.metadata?.customerName || "",
      amount: session.metadata?.amount || "",
      currency: "TWD",
      sessionId: session.id,
      plan: session.metadata?.plan || "",
      productName: "AI一人公司｜打造你的自動賺錢系統",
    });
  } catch (err) {
    console.error("Landing purchase info error:", err);
    res.status(500).json({ message: "無法查詢訂單" });
  }
});

export default router;
