import assert from "node:assert/strict";
import crypto from "node:crypto";
import test, { after, before } from "node:test";
import type { Server } from "node:http";
import bcrypt from "bcryptjs";
import express from "express";
import session from "express-session";
import { eq, like, sql } from "drizzle-orm";
import { db, pool } from "@workspace/db";
import * as s from "@workspace/db/schema";

// Google, LINE and the mail service are replaced by the stub below; nothing leaves this computer.
const tag = crypto.randomBytes(5).toString("hex");
const mail = (name: string) => `${name}-${tag}@example.invalid`;
const realFetch = globalThis.fetch;
let base = "", server: Server;
let claims: Record<string, unknown> = {};
const mails: { to: string; subject: string; html: string }[] = [];
let mailDown = false;

before(async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  assert.notEqual(process.env.REPLIT_DEPLOYMENT, "1");
  Object.assign(process.env, { GOOGLE_LOGIN_CLIENT_ID: "g-app", GOOGLE_LOGIN_CLIENT_SECRET: "x", LINE_LOGIN_CHANNEL_ID: "l-app", LINE_LOGIN_CHANNEL_SECRET: "x", RESEND_API_KEY: "re_test" });
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith(base)) return realFetch(input, init);
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    if (url.startsWith("https://api.resend.com/")) {
      if (mailDown) return json({ name: "error", message: "down" }, 500);
      const body = JSON.parse(String(init?.body)); mails.push({ to: [body.to].flat()[0], subject: body.subject, html: body.html });
      return json({ id: "1" });
    }
    if (url === "https://oauth2.googleapis.com/token") return json({ id_token: `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s` });
    if (url === "https://api.line.me/oauth2/v2.1/token") return json({ id_token: "t" });
    if (url === "https://api.line.me/oauth2/v2.1/verify") return json(claims);
    throw new Error(`unexpected request to ${url}`);
  }) as typeof fetch;
  const { default: router } = await import("../routes/social-auth");
  const app = express();
  app.use(session({ secret: "t", resave: false, saveUninitialized: false }), express.json());
  app.get("/api/me", (req, res) => { res.json({ id: req.session.userId ?? null }); });
  app.use("/api", router);
  await new Promise<void>((resolve) => { server = app.listen(0, "127.0.0.1", () => resolve()); });
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});

after(async () => {
  globalThis.fetch = realFetch;
  server?.close();
  await db.delete(s.loginEmailCodesTable).where(like(s.loginEmailCodesTable.email, `%${tag}%`));
  const ids = (await db.select({ id: s.usersTable.id }).from(s.usersTable).where(sql`${s.usersTable.email} ilike ${`%${tag}%`}`)).map((u) => u.id);
  for (const id of ids) {
    await db.delete(s.courseEnrollmentsTable).where(eq(s.courseEnrollmentsTable.userId, id));
    await db.delete(s.usersTable).where(eq(s.usersTable.id, id));
  }
  await pool.end();
});

class Browser {
  jar = new Map<string, string>();
  async get(path: string, init: RequestInit = {}) {
    const res = await fetch(base + path, { ...init, redirect: "manual", headers: { origin: base, cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join("; "), ...init.headers } });
    for (const line of res.headers.getSetCookie()) { const [pair] = line.split(";"); const at = pair.indexOf("="); this.jar.set(pair.slice(0, at), decodeURIComponent(pair.slice(at + 1))); }
    return res;
  }
  async post(path: string, body: object, headers: Record<string, string> = {}) {
    const res = await this.get(`/api/auth/social/${path}`, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json", ...headers } });
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  }
  async me() { return ((await (await this.get("/api/me")).json()) as { id: number | null }).id; }
  /** Goes to the provider and back as the given person; returns where the site sends them. */
  async via(provider: "google" | "line", person: { sub: string; email?: string; name?: string }, returnTo = "") {
    const out = new URL((await this.get(`/api/auth/${provider}/start${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`)).headers.get("location")!);
    claims = { iss: provider === "google" ? "https://accounts.google.com" : "https://access.line.me", aud: provider === "google" ? "g-app" : "l-app", exp: Date.now() / 1000 + 60, nonce: out.searchParams.get("nonce"), name: "測試", email_verified: true, ...person, sub: `${person.sub}-${tag}` };
    return (await this.get(`/api/auth/${provider}/callback?code=c&state=${out.searchParams.get("state")}`)).headers.get("location");
  }
  async code(email: string) { const r = await this.post("code", { email }); assert.equal(r.status, 200, JSON.stringify(r.body)); return mails.filter((m) => m.to === email.toLowerCase() && m.subject.includes("驗證碼")).at(-1)!.subject.match(/\d{6}/)![0]; }
}
const DASH = "/student-portal/dashboard", CONNECT = "/student-portal/login/connect";
const addUser = async (name: string, over: Partial<typeof s.usersTable.$inferInsert> = {}) =>
  (await db.insert(s.usersTable).values({ name, email: mail(name), passwordHash: await bcrypt.hash("old-password", 4), isActive: true, ...over }).returning())[0];
const reload = async (id: number) => (await db.select().from(s.usersTable).where(eq(s.usersTable.id, id)))[0];
const linked = async (id: number) => (await db.select().from(s.userIdentitiesTable).where(eq(s.userIdentitiesTable.userId, id))).length;

test("a buyer's Gmail finds their own account and keeps the password", async () => {
  const user = await addUser("buyer", { email: `Buyer-${tag}@Gmail.com`, courseTier: "full" });
  const b = new Browser();
  assert.equal(await b.via("google", { sub: "buyer", email: `buyer-${tag}@gmail.com` }, "/physical-classes/checkout?x=1"), "/physical-classes/checkout?x=1");
  assert.equal(await b.me(), user.id);
  assert.ok(await bcrypt.compare("old-password", (await reload(user.id)).passwordHash));
  // Next time it is recognised by Google's id, even after the address changed.
  const again = new Browser();
  assert.equal(await again.via("google", { sub: "buyer", email: "changed@gmail.com" }), DASH);
  assert.equal(await again.me(), user.id);
});

test("a never-verified free account loses its old password once, and is told", async () => {
  const user = await addUser("free", { email: `free-${tag}@gmail.com` });
  const b = new Browser();
  assert.equal(await b.via("google", { sub: "free", email: user.email }), DASH);
  assert.equal(await bcrypt.compare("old-password", (await reload(user.id)).passwordHash), false);
  await new Promise((r) => setTimeout(r, 100));
  assert.match(mails.filter((m) => m.to === user.email).at(-1)!.html, /密碼已停用/);
  // The owner sets a new password by mail; adding LINE later must not remove it again.
  await db.update(s.usersTable).set({ passwordHash: await bcrypt.hash("new-password", 4) }).where(eq(s.usersTable.id, user.id));
  const l = new Browser(); await l.via("line", { sub: "free" });
  assert.equal((await l.post("verify", { code: await l.code(user.email) })).body.status, "signed_in");
  assert.ok(await bcrypt.compare("new-password", (await reload(user.id)).passwordHash));
});

test("a Google address Google does not run is never attached without a code", async () => {
  const user = await addUser("yahoo", { courseTier: "full" });
  const b = new Browser();
  assert.equal(await b.via("google", { sub: "yahoo", email: user.email }), CONNECT);
  assert.equal(await b.me(), null);
  assert.equal(await linked(user.id), 0);
  assert.equal((await b.post("create", { name: "x" })).status, 400);
});

test("LINE: first time by code, afterwards in one tap", async () => {
  const user = await addUser("line", { courseTier: "full" });
  const b = new Browser();
  assert.equal(await b.via("line", { sub: "line", email: user.email }), CONNECT);
  const code = await b.code(user.email.toUpperCase());
  assert.equal((await b.post("verify", { code: code === "000000" ? "111111" : "000000" })).status, 400);
  assert.equal(await b.me(), null);
  assert.deepEqual((await b.post("verify", { code })).body, { status: "signed_in", returnTo: DASH });
  assert.equal(await b.me(), user.id);
  const again = new Browser();
  assert.equal(await again.via("line", { sub: "line" }), DASH);
  assert.equal(await again.me(), user.id);
});

test("a new student gets a new account only after proving the address", async () => {
  const b = new Browser(), email = mail("new");
  await b.via("line", { sub: "new" });
  assert.deepEqual((await b.post("verify", { code: await b.code(email) })).body, { status: "no_account", email });
  assert.equal((await b.post("create", { name: " " })).status, 400);
  assert.equal((await b.post("create", { name: "新同學", role: "admin", email: mail("other") })).status, 200);
  const user = await reload((await b.me())!);
  assert.deepEqual([user.email, user.name, user.role, user.isActive, user.credits, user.courseTier], [email, "新同學", "student", true, 0, "none"]);
});

test("a new Gmail user is asked first, and an account that appeared meanwhile is used", async () => {
  const b = new Browser(), email = `late-${tag}@gmail.com`;
  assert.equal(await b.via("google", { sub: "late", email }), CONNECT);
  const user = await addUser("late", { email, courseTier: "full" });
  assert.equal((await b.post("create", { name: "晚到" })).status, 200);
  assert.equal(await b.me(), user.id);
});

test("staff and disabled accounts are never attached or signed in", async () => {
  const admin = await addUser("admin", { email: `boss-${tag}@gmail.com`, role: "admin" });
  const helper = await addUser("helper", { role: "sub_admin" });
  const off = await addUser("off", { isActive: false });
  const b = new Browser();
  assert.match((await b.via("google", { sub: "admin", email: admin.email }))!, /social=staff/);
  for (const [user, code] of [[helper, "staff"], [off, "inactive"]] as const) {
    const l = new Browser(); await l.via("line", { sub: user.name });
    const r = await l.post("verify", { code: await l.code(user.email) });
    assert.deepEqual([r.status, r.body.code, await l.me()], [403, code, null]);
  }
  for (const user of [admin, helper, off]) { assert.equal(await linked(user.id), 0); assert.ok(await bcrypt.compare("old-password", (await reload(user.id)).passwordHash)); }
  // A student who becomes staff can no longer use the button.
  const up = await addUser("promoted", { courseTier: "full", email: `promoted-${tag}@gmail.com` });
  const p = new Browser(); assert.equal(await p.via("google", { sub: "promoted", email: up.email }), DASH);
  await db.update(s.usersTable).set({ role: "admin" }).where(eq(s.usersTable.id, up.id));
  const q = new Browser(); assert.match((await q.via("google", { sub: "promoted", email: up.email }))!, /social=staff/); assert.equal(await q.me(), null);
});

test("guessing is capped even in parallel, codes work once, and mail per address is limited", async () => {
  const user = await addUser("guess", { courseTier: "full" });
  const b = new Browser(); await b.via("line", { sub: "guess" });
  const code = await b.code(user.email), wrong = code === "123456" ? "654321" : "123456";
  await Promise.all(Array.from({ length: 12 }, () => b.post("verify", { code: wrong })));
  const [row] = await db.select().from(s.loginEmailCodesTable).where(eq(s.loginEmailCodesTable.email, user.email));
  assert.equal(row.attempts, 5);
  assert.equal((await b.post("verify", { code })).status, 400);
  const fresh = await b.code(user.email);
  assert.notEqual(row.codeHash, fresh);
  const twice = await Promise.all([b.post("verify", { code: fresh }), b.post("verify", { code: fresh })]);
  assert.equal(twice.filter((r) => r.status === 200).length, 1);
  const c = new Browser(); await c.via("line", { sub: "flood" });
  const sent = []; for (let i = 0; i < 6; i++) sent.push((await c.post("code", { email: mail("flood") })).status);
  assert.deepEqual(sent, [200, 200, 200, 200, 200, 429]);
});

test("a lost cookie retries once and then stops; cancelling and forged states do not sign in", async () => {
  const b = new Browser();
  const retry = new URL((await b.get("/api/auth/line/callback?code=c&state=forged")).headers.get("location")!);
  assert.equal(retry.host, "access.line.me");
  assert.equal(retry.searchParams.get("disable_auto_login"), "true");
  const none = new Browser();
  assert.match((await none.get(`/api/auth/line/callback?code=c&state=${retry.searchParams.get("state")}`)).headers.get("location")!, /social=failed/);
  const out = new URL((await b.get("/api/auth/google/start")).headers.get("location")!);
  assert.match((await b.get(`/api/auth/google/callback?error=access_denied&state=${out.searchParams.get("state")}`)).headers.get("location")!, /social=cancelled/);
  assert.equal(await b.me(), null);
});

test("other sites, missing sessions, failed mail and unknown providers are refused", async () => {
  const b = new Browser(); await b.via("line", { sub: "misc" });
  assert.equal((await b.post("code", { email: mail("misc") }, { origin: "https://evil.example" })).status, 403);
  assert.equal((await b.post("code", { email: "a@b.com, c@d.com" })).status, 400);
  assert.equal((await new Browser().post("code", { email: mail("misc") })).status, 410);
  mailDown = true; assert.equal((await b.post("code", { email: mail("misc") })).status, 502); mailDown = false;
  assert.equal((await b.get("/api/auth/facebook/start")).status, 404);
});
