import express, { type Express } from "express";
import cors from "cors";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { db, pool } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { isBlockedTestAccount } from "./lib/blockedTestAccounts";
import type { Pool as PgPool } from "pg";
import router from "./routes";
import articleShareRouter from "./routes/article-share";
import { handleStripeWebhook } from "./webhookHandler";
import { handleAirwallexWebhook } from "./airwallexWebhookHandler";
import { handleLineWebhook } from "./lineWebhookHandler";
import { handlePay4uWebhook } from "./pay4uWebhookHandler";
import { handleBunnyUpload } from "./routes/bunny-upload-handler";
import { handleShowcaseImageUpload } from "./routes/showcase-image-upload-handler";
import mcpOAuthRouter from "./routes/mcp-oauth";
import mcpRouter from "./routes/mcp";
import adminIntegrationsRouter from "./routes/admin-integrations";
import { requireAdmin } from "./routes/admin";
import { handleArticleImageUpload } from "./routes/article-image-upload-handler";
import { isProtocolPath, protocolCors } from "./lib/integrations/protocolCors";
import { csrfGuard } from "./lib/csrf-guard";

declare module "express-session" {
  interface SessionData {
    userId: number;
  }
}

const PgStore = connectPgSimple(session);

const isProduction = process.env.NODE_ENV === "production";

if (!process.env.SESSION_SECRET) {
  if (isProduction) {
    throw new Error("SESSION_SECRET environment variable is required in production");
  }
  console.warn("WARNING: SESSION_SECRET not set, using development fallback");
}

const app: Express = express();

app.set("trust proxy", 1);

app.use(protocolCors);
const existingCors = cors({
    origin: isProduction
      ? process.env.CORS_ORIGIN || false
      : true,
    credentials: true,
  });
app.use((req, res, next) => {
  if (isProtocolPath(req.path)) { next(); return; }
  existingCors(req, res, next);
});

app.use(articleShareRouter);

app.post(
  "/api/stripe/webhook",
  express.raw({ type: "application/json" }),
  handleStripeWebhook,
);

app.post(
  "/api/airwallex/webhook",
  express.raw({ type: "application/json" }),
  handleAirwallexWebhook,
);

app.post(
  "/api/line/webhook",
  express.raw({ type: "application/json" }),
  handleLineWebhook,
);

app.post(
  "/api/pay4u/webhook",
  express.raw({ type: "application/json" }),
  handlePay4uWebhook,
);

app.use(
  session({
    store: new PgStore({
      pool: pool as unknown as PgPool,
      createTableIfMissing: true,
    }),
    secret: process.env.SESSION_SECRET || "dev-only-fallback-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      // The app is always served through the Replit HTTPS proxy (dev preview,
      // canvas iframe, and production), and `trust proxy` is set above. Embedded
      // iframes are a third-party context, so the session cookie must be
      // SameSite=None; Secure or the browser drops it and login never sticks.
      secure: true,
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: "none",
    },
  }),
);

// Also reject existing sessions and alternate login paths for bootstrap users.
app.use(async (req, res, next) => {
  if (!(isProduction || process.env.REPLIT_DEPLOYMENT === "1") || !req.session.userId) { next(); return; }
  try {
    const [user] = await db.select({ email: usersTable.email }).from(usersTable).where(eq(usersTable.id, req.session.userId)).limit(1);
    if (user && isBlockedTestAccount(user.email)) {
      req.session.destroy(() => {});
      res.status(403).json({ message: "此測試帳號不可使用正式站。" }); return;
    }
    next();
  } catch (error) { next(error); }
});

// Logged-in writes must come from this site (the session cookie is SameSite=None).
app.use(csrfGuard);

app.post(
  "/api/storage/bunny/upload",
  express.raw({ type: () => true, limit: "200mb" }),
  handleBunnyUpload,
);

app.post(
  "/api/showcase-websites/upload-image",
  express.raw({ type: () => true, limit: "12mb" }),
  handleShowcaseImageUpload,
);

// New protocol endpoints never need the large media payload allowance.
app.post("/api/admin/announcements/images", requireAdmin, express.raw({type: () => true, limit:"5mb"}), handleArticleImageUpload);
app.use(["/mcp", "/oauth"], express.json({ limit: "64kb" }), express.urlencoded({ extended: false, limit: "64kb" }));
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

app.use("/api", router);
app.use(mcpOAuthRouter);
app.use(mcpRouter);
app.use("/api", adminIntegrationsRouter);

export default app;
