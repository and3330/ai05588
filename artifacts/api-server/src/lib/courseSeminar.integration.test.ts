import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import express from "express";
import session from "express-session";

const hasDb = Boolean(process.env.DATABASE_URL);
const cleanup: Array<() => Promise<unknown>> = [];
after(async () => { for (const fn of cleanup.reverse()) await fn().catch(() => undefined); });

test("a course switches between direct purchase and its own SellCase live room", async (t) => {
  if (!hasDb || process.env.NODE_ENV === "production") { t.skip("DATABASE_URL (development) is required for integration coverage"); return; }
  const SITE = "https://noncodingai.com";
  const restore: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries({ CORS_ORIGIN: SITE, SELLCASE_EXTERNAL_SECRET: "fixture-only",
    SELLCASE_TOKEN_ENCRYPTION_KEY: randomBytes(32).toString("hex") })) { restore[key] = process.env[key]; process.env[key] = value; }
  cleanup.push(async () => { for (const [key, value] of Object.entries(restore)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } });
  const [{ pool }, { default: seminars }, { default: handoffs }] = await Promise.all([
    import("@workspace/db"), import("../routes/course-seminars"), import("../routes/sellcase-handoff"),
  ]);
  cleanup.push(() => pool.end());

  // ---------- fixtures ----------
  const tag = randomUUID();
  const person = async (label: string, role: string) => (await pool.query(
    "INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,'not-login',$3) RETURNING id", [label, `${label}-${tag}@example.invalid`, role])).rows[0].id as number;
  const [admin, subAdmin, student] = [await person("admin", "admin"), await person("sub", "sub_admin"), await person("amy", "student")];
  const SLUG = "ai-starter", OTHER = `seminar-other-${tag}`;
  const hadCourse = (await pool.query("SELECT 1 FROM courses WHERE slug=$1", [SLUG])).rowCount! > 0;
  if (!hadCourse) await pool.query("INSERT INTO courses(slug,title) VALUES($1,'Seminar fixture')", [SLUG]);
  await pool.query("INSERT INTO courses(slug,title) VALUES($1,'Other fixture')", [OTHER]);
  const previous = (await pool.query("SELECT * FROM course_seminars WHERE course_slug=$1", [SLUG])).rows[0];
  await pool.query("DELETE FROM course_seminars WHERE course_slug=$1", [SLUG]);
  const digests: string[] = [];
  cleanup.push(async () => {
    await pool.query("DELETE FROM sellcase_handoffs WHERE digest=ANY($1)", [digests]);
    await pool.query("DELETE FROM course_seminars WHERE course_slug=ANY($1)", [[SLUG, OTHER]]);
    if (previous) await pool.query("INSERT INTO course_seminars(course_slug,mode,webinar_id,title,updated_by,updated_at) VALUES($1,$2,$3,$4,$5,$6)",
      [previous.course_slug, previous.mode, previous.webinar_id, previous.title, previous.updated_by, previous.updated_at]);
    await pool.query("DELETE FROM integration_audit WHERE user_id=ANY($1)", [[admin, subAdmin, student]]);
    await pool.query("DELETE FROM courses WHERE slug=ANY($1)", [hadCourse ? [OTHER] : [SLUG, OTHER]]);
    await pool.query("DELETE FROM users WHERE id=ANY($1)", [[admin, subAdmin, student]]);
  });

  // ---------- app with a stand-in for the login session ----------
  const app = express();
  app.use(session({ secret: "fixture-only-session", resave: false, saveUninitialized: false }));
  app.use(express.json());
  app.use((req, _res, next) => { const who = req.get("x-test-user"); if (who) req.session.userId = Number(who); next(); });
  app.use("/api", seminars); app.use("/api", handoffs);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  cleanup.push(() => new Promise<void>(resolve => server.close(() => resolve())));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;

  const ROOM = "0b6f6c1e-3a52-4c1d-9a44-5f1f2f8f7a10", STRANGER = "9c1d2e3f-4a5b-4c6d-8e7f-001122334455";
  const realFetch = globalThis.fetch;
  let providerCalls = 0, providerRoom = ROOM;
  globalThis.fetch = (async (url: any, options: any) => {
    if (String(url).startsWith(base)) return realFetch(url, options);
    providerCalls++;
    return new Response(JSON.stringify({ registrationId: `reg-${providerCalls}`, webinarId: providerRoom, selectedSession: "2030-01-05T11:00:00Z",
      watchUrl: `/webinar/${providerRoom}?watchToken=synthetic`, contact: { email: "discard@example.invalid" } }));
  }) as typeof fetch;
  cleanup.push(async () => { globalThis.fetch = realFetch; });

  const call = async (method: string, path: string, { user, body, origin = SITE, cookie }: { user?: number; body?: unknown; origin?: string | null; cookie?: string } = {}) => {
    const response = await realFetch(`${base}${path}`, { method, headers: {
      ...(user ? { "x-test-user": String(user) } : {}), ...(origin ? { Origin: origin } : {}), ...(cookie ? { Cookie: cookie } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, json: await response.json().catch(() => ({})) as any, cookie: response.headers.get("set-cookie")?.split(";")[0] };
  };
  const put = (slug: string, user: number | undefined, body: unknown, origin: string | null = SITE) => call("PUT", `/admin/course-seminars/${slug}`, { user, body, origin });
  const seminar = { mode: "seminar", webinar: `https://icta-webinar.com/form/${ROOM}`, title: "幼幼班免費說明會" };

  // ---------- a course with no setting sells directly ----------
  assert.deepEqual((await call("GET", `/course-seminars/${SLUG}`)).json, { mode: "purchase", webinarId: null, title: null });
  assert.deepEqual((await call("GET", `/course-seminars/never-heard-of-it`)).json, { mode: "purchase", webinarId: null, title: null });
  assert.equal((await call("GET", `/course-seminars/Bad%20Slug`)).status, 400);

  // ---------- only a full admin, from this site, can change it ----------
  assert.equal((await put(SLUG, undefined, seminar)).status, 401);
  assert.equal((await put(SLUG, student, seminar)).status, 403);
  assert.equal((await put(SLUG, subAdmin, seminar)).status, 403);
  assert.equal((await put(SLUG, admin, seminar, "https://evil.example")).status, 403);
  assert.equal((await put(SLUG, admin, seminar, null)).status, 403);
  assert.equal((await call("GET", `/admin/course-seminars/${SLUG}`, { user: subAdmin })).status, 403);
  assert.equal((await put(SLUG, admin, { ...seminar, webinar: `https://evil.example/form/${ROOM}` })).status, 400);
  assert.equal((await put(SLUG, admin, { ...seminar, title: "" })).status, 400);
  assert.equal((await put(`missing-${tag}`, admin, seminar)).status, 404);
  assert.equal((await put(OTHER, admin, seminar)).status, 409, "a page that was never wired up cannot be switched");
  assert.deepEqual((await call("GET", `/course-seminars/${SLUG}`)).json, { mode: "purchase", webinarId: null, title: null }, "refused writes change nothing");

  // ---------- before the switch there is no live room to verify against ----------
  const early = await call("POST", `/sellcase/handoff/session?funnel=course:${SLUG}`, { body: {} });
  const earlyHandoff = `early-${tag}`; digests.push(createHash("sha256").update(earlyHandoff).digest("hex"));
  assert.equal((await call("POST", `/sellcase/handoff/exchange?funnel=course:${SLUG}`, { body: { handoff: earlyHandoff }, cookie: early.cookie })).status, 503);
  assert.equal(providerCalls, 0, "an unverifiable sign-up is never sent to the provider");

  // ---------- switch to the seminar ----------
  const saved = await put(SLUG, admin, seminar);
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.json, { mode: "seminar", webinarId: ROOM, title: "幼幼班免費說明會", supported: true,
    embedUrl: `https://icta-webinar.com/embed/register/${ROOM}`, thanksUrl: `${SITE}/seminar-thanks/${SLUG}` });
  assert.deepEqual((await call("GET", `/course-seminars/${SLUG}`)).json, { mode: "seminar", webinarId: ROOM, title: "幼幼班免費說明會" });
  assert.equal((await call("GET", `/admin/course-seminars/${OTHER}`, { user: admin })).json.supported, false);

  // ---------- a finished sign-up is verified against this course's live room only ----------
  const browser = await call("POST", `/sellcase/handoff/session?funnel=course:${SLUG}`, { body: {} });
  assert.equal(browser.status, 200);
  const good = `good-${tag}`; digests.push(createHash("sha256").update(good).digest("hex"));
  const exchanged = await call("POST", `/sellcase/handoff/exchange?funnel=course:${SLUG}`, { body: { handoff: good }, cookie: browser.cookie });
  assert.equal(exchanged.status, 200);
  assert.deepEqual(exchanged.json, { kind: "scheduled", registrationId: "reg-1", webinarId: ROOM, title: "幼幼班免費說明會",
    startsAt: "2030-01-05T11:00:00.000Z", watchUrl: `https://icta-webinar.com/webinar/${ROOM}?watchToken=synthetic` });
  assert.equal((await call("GET", `/sellcase/handoff/result?funnel=course:${SLUG}`, { cookie: browser.cookie })).json.registrationId, "reg-1");
  assert.equal((await call("GET", `/sellcase/handoff/result?funnel=staff`, { cookie: browser.cookie })).status, 404, "the 主理人 page cannot read it");
  assert.equal((await call("GET", `/sellcase/handoff/result?funnel=entrepreneur`, { cookie: browser.cookie })).status, 404);
  assert.equal((await call("GET", `/sellcase/handoff/result?funnel=course:${OTHER}`, { cookie: browser.cookie })).status, 404);
  assert.equal((await call("GET", `/sellcase/handoff/result?funnel=course:${SLUG}`)).status, 404, "another browser cannot read it");
  assert.equal((await call("GET", `/sellcase/handoff/result?funnel=course:Bad`, { cookie: browser.cookie })).status, 400);

  // A sign-up for some other live room is refused even though the provider vouches for it.
  providerRoom = STRANGER;
  const wrong = `wrong-${tag}`; digests.push(createHash("sha256").update(wrong).digest("hex"));
  const second = await call("POST", `/sellcase/handoff/session?funnel=course:${SLUG}`, { body: {} });
  assert.equal((await call("POST", `/sellcase/handoff/exchange?funnel=course:${SLUG}`, { body: { handoff: wrong }, cookie: second.cookie })).status, 502);
  assert.equal((await call("GET", `/sellcase/handoff/result?funnel=course:${SLUG}`, { cookie: second.cookie })).status, 404);
  providerRoom = ROOM;

  // ---------- switch back: buy buttons return, the live room stays on file ----------
  const back = await put(SLUG, admin, { mode: "purchase" });
  assert.equal(back.status, 200);
  assert.equal(back.json.mode, "purchase"); assert.equal(back.json.webinarId, ROOM); assert.equal(back.json.title, "幼幼班免費說明會");
  assert.deepEqual((await call("GET", `/course-seminars/${SLUG}`)).json, { mode: "purchase", webinarId: null, title: null });
  const late = `late-${tag}`; digests.push(createHash("sha256").update(late).digest("hex"));
  const before = providerCalls;
  assert.equal((await call("POST", `/sellcase/handoff/exchange?funnel=course:${SLUG}`, { body: { handoff: late }, cookie: browser.cookie })).status, 503);
  assert.equal(providerCalls, before);
});
