import { Router, type IRouter, type NextFunction, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { db } from "@workspace/db";
import { loginEmailCodesTable, userIdentitiesTable, usersTable, type User } from "@workspace/db/schema";
import { and, asc, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { generateUniqueReferralCode } from "./referral";
import { getBaseUrl } from "../lib/base-url";
import { isBlockedTestAccount } from "../lib/blockedTestAccounts";
import { isCrossSiteWrite } from "../lib/csrf-guard";
import { sendLoginCodeEmail, sendSocialLinkedEmail } from "../lib/email";
import { isPaidMember } from "../lib/memberAccess";
import { revokeUserSessions } from "../lib/revoke-sessions";
import { SignupLimiter } from "../lib/signupLimit";
import {
  CODE_ATTEMPTS, CODE_MS, DASHBOARD, PROVIDERS, TRIP_MS, authorizeUrl, credentials, fetchProfile, hashCode,
  isProvider, isRetryState, newCode, newTrip, openTrip, safeReturnTo, sealTrip, type Provider, type SocialProfile,
} from "../lib/socialLogin";

/**
 * Google and LINE sign-in for students.
 *
 * A known Google/LINE account signs straight in. An unknown one is only ever attached to an
 * existing account by proof that the person owns its email address: either Google vouches for
 * the address, or they enter a code sent to it. Staff accounts keep password sign-in only.
 */

/** Someone who came back from Google/LINE but has no account attached yet. */
type PendingSocial = SocialProfile & { returnTo: string; expiresAt: number; codeId?: number; codeEmail?: string; verifiedEmail?: string };

declare module "express-session" {
  interface SessionData {
    pendingSocial?: PendingSocial;
  }
}

const router: IRouter = Router();
const LOGIN_PAGE = "/student-portal/login";
const CONNECT_PAGE = "/student-portal/login/connect";
const PROVIDER_NAMES: Record<Provider, string> = { google: "Google", line: "LINE" };
const cookieName = (provider: Provider) => `social_${provider}`;

// Per address, wide enough for a full classroom behind one Wi-Fi. Each mailbox has its own limit below.
const codeLimiter = new SignupLimiter(100, 60 * 60_000);
const createLimiter = new SignupLimiter(60, 60 * 60_000);
const CODES_PER_EMAIL_PER_HOUR = 5;

class Refused extends Error {
  constructor(public status: number, message: string, public code: string) { super(message); }
}

const setTrip = (res: Response, provider: Provider, returnTo: string, retry = false) => {
  const trip = newTrip(provider, returnTo, retry);
  res.cookie(cookieName(provider), sealTrip(trip), { httpOnly: true, secure: true, sameSite: "lax", path: "/api/auth", maxAge: TRIP_MS });
  return authorizeUrl(trip);
};

const readCookie = (req: Request, name: string) =>
  (req.headers.cookie ?? "").split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1);

const saveSession = (req: Request) => new Promise<void>((resolve, reject) => req.session.save((err) => (err ? reject(err) : resolve())));

async function signIn(req: Request, userId: number) {
  await new Promise<void>((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())));
  req.session.userId = userId;
  await saveSession(req);
}

/** The same people the password login turns away, plus staff. */
function assertMaySignIn(user: Pick<User, "email" | "role" | "isActive">) {
  if (user.role !== "student") throw new Refused(403, "管理帳號請用 Email 和密碼登入。", "staff");
  if (isBlockedTestAccount(user.email)) throw new Refused(403, "此測試帳號不可登入正式站。", "blocked");
  if (!user.isActive) throw new Refused(403, "您的帳號尚未啟用，請等待付款完成或聯繫客服。", "inactive");
}

/** Addresses were not always stored in lower case, so one address can have two accounts: prefer staff (refused), then the one with courses. */
async function findByEmail(email: string): Promise<User | null> {
  const users = await db.select().from(usersTable).where(sql`lower(${usersTable.email}) = ${email}`).orderBy(asc(usersTable.id));
  if (users.length < 2) return users[0] ?? null;
  const staff = users.find((user) => user.role !== "student");
  if (staff) return staff;
  for (const user of users) if (await isPaidMember(user.id)) return user;
  return users[0];
}

async function findByIdentity(profile: SocialProfile): Promise<User | null> {
  const [row] = await db.select({ user: usersTable }).from(userIdentitiesTable)
    .innerJoin(usersTable, eq(usersTable.id, userIdentitiesTable.userId))
    .where(and(eq(userIdentitiesTable.provider, profile.provider), eq(userIdentitiesTable.subject, profile.subject)))
    .limit(1);
  return row?.user ?? null;
}

const unusablePassword = () => bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);

/** Attaches the Google/LINE account. The caller has already proved the person owns the user's email address. */
async function attach(user: User, profile: SocialProfile) {
  assertMaySignIn(user);
  const [existing] = await db.select({ id: userIdentitiesTable.id }).from(userIdentitiesTable).where(eq(userIdentitiesTable.userId, user.id)).limit(1);
  // Free registration never checked the address, so whoever chose this password may not be
  // the owner. A buyer received their order at the address, so theirs is left alone.
  const passwordDisabled = !existing && !(await isPaidMember(user.id));
  const passwordHash = passwordDisabled ? await unusablePassword() : null;
  await db.transaction(async (tx) => {
    const added = await tx.insert(userIdentitiesTable).values({ userId: user.id, provider: profile.provider, subject: profile.subject })
      .onConflictDoNothing().returning({ id: userIdentitiesTable.id });
    if (!added.length) {
      const [owner] = await tx.select({ userId: userIdentitiesTable.userId }).from(userIdentitiesTable)
        .where(and(eq(userIdentitiesTable.provider, profile.provider), eq(userIdentitiesTable.subject, profile.subject))).limit(1);
      if (owner?.userId !== user.id) throw new Refused(409, `這個 ${PROVIDER_NAMES[profile.provider]} 已連結另一個帳號，請重新登入。`, "taken");
    }
    if (passwordHash) await tx.update(usersTable).set({ passwordHash, resetToken: null, resetTokenExpiresAt: null }).where(eq(usersTable.id, user.id));
  });
  if (passwordDisabled) await revokeUserSessions(user.id);
  sendSocialLinkedEmail({ to: user.email, name: user.name, providerName: PROVIDER_NAMES[profile.provider], passwordDisabled })
    .catch((err) => console.error("Social link email error:", err instanceof Error ? err.message : "unknown"));
}

// Same starting point as /auth/register: a free student with no course and no points.
async function createUser(profile: SocialProfile, email: string, name: string): Promise<User> {
  const passwordHash = await unusablePassword();
  const referralCode = await generateUniqueReferralCode();
  return db.transaction(async (tx) => {
    const [user] = await tx.insert(usersTable).values({ name, email, passwordHash, role: "student", referralCode, isActive: true }).returning();
    await tx.insert(userIdentitiesTable).values({ userId: user.id, provider: profile.provider, subject: profile.subject });
    return user;
  });
}

const route = (handler: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response) => {
  try {
    await handler(req, res);
  } catch (err) {
    if (err instanceof Refused) { res.status(err.status).json({ message: err.message, code: err.code }); return; }
    console.error(`Social login error on ${req.path}:`, err instanceof Error ? err.message : "unknown");
    res.status(500).json({ message: "伺服器錯誤，請再試一次。" });
  }
};

router.get("/auth/social/providers", (_req, res) => {
  res.json(Object.fromEntries(PROVIDERS.map((provider) => [provider, Boolean(credentials(provider))])));
});

// iPhones open the LINE app only from a real link to LINE, so the login page asks for the address first.
router.get("/auth/line/url", (req, res) => {
  if (!credentials("line")) { res.status(404).json({ message: "LINE 登入尚未開放。" }); return; }
  res.set("Cache-Control", "no-store").json({ url: setTrip(res, "line", safeReturnTo(req.query.returnTo)) });
});

router.get("/auth/:provider/start", (req, res, next) => {
  const { provider } = req.params;
  if (!isProvider(provider)) { next(); return; }
  if (!credentials(provider)) { res.redirect(`${LOGIN_PAGE}?social=unavailable`); return; }
  res.set("Cache-Control", "no-store").redirect(setTrip(res, provider, safeReturnTo(req.query.returnTo)));
});

router.get("/auth/:provider/callback", async (req, res, next) => {
  const { provider } = req.params;
  if (!isProvider(provider)) { next(); return; }
  res.set("Cache-Control", "no-store");
  const fail = (reason: string) => res.redirect(`${LOGIN_PAGE}?social=${reason}`);
  if (!credentials(provider)) { fail("unavailable"); return; }
  try {
    const trip = openTrip(readCookie(req, cookieName(provider)), provider, req.query.state);
    if (!trip) {
      // Usually LINE came back in another browser, or a second tab replaced the cookie. Try once more here.
      if (isRetryState(req.query.state)) { fail("failed"); return; }
      res.redirect(setTrip(res, provider, DASHBOARD, true));
      return;
    }
    res.clearCookie(cookieName(provider), { path: "/api/auth", secure: true, sameSite: "lax", httpOnly: true });
    if (typeof req.query.code !== "string") { fail(req.query.error === "access_denied" ? "cancelled" : "failed"); return; }

    const profile = await fetchProfile(trip, req.query.code);
    let user = await findByIdentity(profile);
    if (user) {
      assertMaySignIn(user);
      await db.update(userIdentitiesTable).set({ lastLoginAt: new Date() })
        .where(and(eq(userIdentitiesTable.provider, provider), eq(userIdentitiesTable.subject, profile.subject)));
    } else if (profile.trustedEmail) {
      user = await findByEmail(profile.trustedEmail);
      if (user) await attach(user, profile);
    }
    if (user) {
      await signIn(req, user.id);
      res.redirect(trip.returnTo);
      return;
    }
    req.session.pendingSocial = { ...profile, returnTo: trip.returnTo, expiresAt: Date.now() + 30 * 60_000 };
    await saveSession(req);
    res.redirect(CONNECT_PAGE);
  } catch (err) {
    if (err instanceof Refused) { fail(err.code); return; }
    console.error(`${provider} login failed:`, err instanceof Error ? err.message : "unknown");
    fail("failed");
  }
});

function pendingOf(req: Request): PendingSocial {
  const pending = req.session.pendingSocial;
  if (!pending || pending.expiresAt < Date.now()) throw new Refused(410, "登入已逾時，請回登入頁重新操作。", "expired");
  return pending;
}

/** These requests have no signed-in session yet, so the site-wide guard does not cover them. */
function sameSiteOnly(req: Request, res: Response, next: NextFunction) {
  const refused = isCrossSiteWrite({
    method: req.method, path: req.path, hasSession: true, origin: req.get("origin"), referer: req.get("referer"),
    host: req.get("x-forwarded-host")?.split(",")[0]?.trim() || req.get("host"),
    allowedOrigins: [getBaseUrl(), process.env.CORS_ORIGIN],
  });
  if (refused) { res.status(403).json({ message: "拒絕跨站請求，請重新整理頁面後再試" }); return; }
  next();
}

router.get("/auth/social/pending", route(async (req, res) => {
  const pending = pendingOf(req);
  res.set("Cache-Control", "no-store").json({ provider: pending.provider, name: pending.name, email: pending.verifiedEmail ?? pending.trustedEmail });
}));

router.post("/auth/social/code", sameSiteOnly, route(async (req, res) => {
  const pending = pendingOf(req);
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(email)) throw new Refused(400, "請輸入正確的 Email。", "email");
  if (!codeLimiter.allow(req.ip ?? "unknown")) throw new Refused(429, "寄送次數過多，請稍後再試。", "limit");

  await db.delete(loginEmailCodesTable).where(lt(loginEmailCodesTable.createdAt, new Date(Date.now() - 24 * 60 * 60_000)));
  const code = newCode();
  const row = await db.transaction(async (tx) => {
    // One at a time per mailbox, so that parallel requests cannot slip past the count.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`login-code:${email}`}))`);
    const [{ sent }] = await tx.select({ sent: sql<number>`count(*)::int` }).from(loginEmailCodesTable)
      .where(and(eq(loginEmailCodesTable.email, email), gt(loginEmailCodesTable.createdAt, new Date(Date.now() - 60 * 60_000))));
    if (sent >= CODES_PER_EMAIL_PER_HOUR) throw new Refused(429, "這個 Email 寄送次數過多，請一小時後再試。", "limit");
    const [added] = await tx.insert(loginEmailCodesTable)
      .values({ email, codeHash: hashCode(email, code), expiresAt: new Date(Date.now() + CODE_MS) }).returning({ id: loginEmailCodesTable.id });
    return added;
  });
  if (!(await sendLoginCodeEmail({ to: email, code }))) throw new Refused(502, "驗證碼寄不出去，請稍後再試或聯繫客服。", "send");
  req.session.pendingSocial = { ...pending, codeId: row.id, codeEmail: email, verifiedEmail: undefined };
  await saveSession(req);
  res.json({ message: "驗證碼已寄出" });
}));

router.post("/auth/social/verify", sameSiteOnly, route(async (req, res) => {
  const pending = pendingOf(req);
  const code = typeof req.body?.code === "string" ? req.body.code.replace(/\D/g, "") : "";
  if (!pending.codeId || !pending.codeEmail) throw new Refused(400, "請先寄送驗證碼。", "code");
  if (code.length !== 6) throw new Refused(400, "請輸入 6 位數驗證碼。", "code");

  // Counting happens in the same statement as the check, so guesses sent in parallel all count.
  const [row] = await db.update(loginEmailCodesTable).set({ attempts: sql`${loginEmailCodesTable.attempts} + 1` })
    .where(and(eq(loginEmailCodesTable.id, pending.codeId), isNull(loginEmailCodesTable.usedAt),
      lt(loginEmailCodesTable.attempts, CODE_ATTEMPTS), gt(loginEmailCodesTable.expiresAt, new Date())))
    .returning({ codeHash: loginEmailCodesTable.codeHash });
  if (!row) throw new Refused(400, "驗證碼已失效，請重新寄送。", "code_expired");
  if (!crypto.timingSafeEqual(Buffer.from(row.codeHash), Buffer.from(hashCode(pending.codeEmail, code)))) throw new Refused(400, "驗證碼不正確，請再看一次信件。", "code");
  const used = await db.update(loginEmailCodesTable).set({ usedAt: new Date() })
    .where(and(eq(loginEmailCodesTable.id, pending.codeId), isNull(loginEmailCodesTable.usedAt))).returning({ id: loginEmailCodesTable.id });
  if (!used.length) throw new Refused(400, "驗證碼已失效，請重新寄送。", "code_expired");

  const user = await findByEmail(pending.codeEmail);
  if (user) {
    await attach(user, pending);
    await signIn(req, user.id);
    res.json({ status: "signed_in", returnTo: pending.returnTo });
    return;
  }
  req.session.pendingSocial = { ...pending, codeId: undefined, codeEmail: undefined, verifiedEmail: pending.codeEmail };
  await saveSession(req);
  res.json({ status: "no_account", email: pending.codeEmail });
}));

router.post("/auth/social/create", sameSiteOnly, route(async (req, res) => {
  const pending = pendingOf(req);
  const email = pending.verifiedEmail ?? pending.trustedEmail;
  if (!email) throw new Refused(400, "請先驗證 Email。", "email");
  const name = (typeof req.body?.name === "string" ? req.body.name.trim() : "").slice(0, 80);
  if (!name) throw new Refused(400, "請輸入姓名。", "name");

  // The account may have appeared meanwhile, for example by paying in another tab.
  let user = await findByEmail(email);
  if (user) {
    await attach(user, pending);
  } else {
    if (!createLimiter.allow(req.ip ?? "unknown")) throw new Refused(429, "註冊次數過多，請稍後再試。", "limit");
    try {
      user = await createUser(pending, email, name);
    } catch (err) {
      const unique = [err, (err as { cause?: unknown })?.cause].some((e) => (e as { code?: string } | undefined)?.code === "23505");
      if (unique) throw new Refused(409, "這個帳號剛剛已建立，請重新登入。", "taken");
      throw err;
    }
  }
  await signIn(req, user.id);
  res.json({ status: "signed_in", returnTo: pending.returnTo });
}));

export default router;
