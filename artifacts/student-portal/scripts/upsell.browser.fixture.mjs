import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";

const baseUrl = (process.env.STUDENT_PORTAL_E2E_URL || "http://127.0.0.1:80/student-portal").replace(/\/+$/, "");
const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || "/repl/tools/bin/chromium";
const screenshotPath = fileURLToPath(new URL("../../../screenshots/upsell-student-mobile.jpg", import.meta.url));
mkdirSync(fileURLToPath(new URL("../../../screenshots/", import.meta.url)), { recursive: true });

const calls = [];
const unexpectedApiCalls = [];
const invalidUpsellCalls = [];
const externalNavigations = [];
const browserConsoleErrors = [];
const browserPageErrors = [];
const browserRequestFailures = [];
let latestPage = null;
const state = {
  mode: "enrolled",
  freeGranted: false,
  paymentAttempts: new Map(),
  returnOutcome: "pending",
};

const course = ({
  id,
  slug,
  title,
  enrolled = false,
  upsellPriceUsd = null,
  upsellEligible = false,
}) => ({
  id,
  slug,
  title,
  subtitle: "Browser regression fixture",
  description: `${title} fixture description`,
  coverImageUrl: null,
  landingUrl: null,
  comingSoon: false,
  comingSoonMessage: null,
  upsellPriceUsd,
  upsellEligible,
  enrolled,
  totalLessons: 12,
  completedLessons: enrolled ? 2 : 0,
  accessLevel: null,
  accessibleLessons: null,
});

const enrolledCourses = [
  course({ id: 101, slug: "fixture-enrolled", title: "已購課程", enrolled: true, upsellEligible: true }),
  course({ id: 102, slug: "fixture-upsell-null", title: "USD99 加購課程", upsellPriceUsd: null }),
  { ...course({ id: 103, slug: "fixture-upsell-168", title: "USD168 加購課程", upsellPriceUsd: 168, enrolled: true }),
    courseOwned:false },
  course({ id: 104, slug: "fixture-upsell-free", title: "免費加購課程", upsellPriceUsd: 0 }),
];

const noEnrollmentCourses = [
  course({ id: 201, slug: "fixture-normal-plans", title: "一般方案課程" }),
];

const inactiveOnlyCourses = [
  course({
    id: 401,
    slug: "fixture-inactive-owner",
    title: "已停用課程擁有者",
    enrolled: false,
    upsellEligible: true,
  }),
  course({
    id: 402,
    slug: "fixture-return-course",
    title: "回站確認課程",
    upsellPriceUsd: null,
    enrolled: false,
  }),
];

const normalProduct = {
  product: {
    slug: "fixture-normal-plans",
    title: "一般方案課程",
    currency: "TWD",
  },
  plans: [
    {
      id: 301,
      code: "normal-basic",
      title: "基礎方案",
      description: "一般購買方案",
      price: 390,
      originalPrice: null,
      badge: null,
      features: [],
      sortOrder: 1,
    },
    {
      id: 302,
      code: "normal-pro",
      title: "完整方案",
      description: "一般購買方案",
      price: 990,
      originalPrice: null,
      badge: "推薦",
      features: [],
      sortOrder: 2,
    },
  ],
};

const json = (request, value, status = 200) => request.respond({
  status,
  contentType: "application/json",
  body: JSON.stringify(value),
});

function fixtureUser() {
  return {
    id: 9001,
    name: "Fixture Student",
    email: "student.fixture@example.test",
    role: "student",
    credits: 99,
    courseTier: "full",
  };
}

function currentCourses() {
  if (state.mode === "no-enrollment") return noEnrollmentCourses;
  if (state.mode === "inactive-only") {
    return inactiveOnlyCourses.map((item) => (
      item.slug === "fixture-return-course" && state.returnOutcome === "confirmed"
        ? { ...item, enrolled: true }
        : { ...item }
    ));
  }
  return enrolledCourses.map((item) => (
    item.slug === "fixture-upsell-free" && state.freeGranted
      ? { ...item, enrolled: true, completedLessons: 0 }
      : { ...item }
  ));
}

function parseBody(request) {
  const rawBody = request.postData();
  if (!rawBody) return undefined;
  try {
    return JSON.parse(rawBody);
  } catch {
    return { __invalidJson: rawBody };
  }
}

async function intercept(request) {
  const requestUrl = new URL(request.url());

  if (requestUrl.origin === "https://checkout.stripe.test") {
    externalNavigations.push(request.url());
    return request.abort();
  }

  if (!requestUrl.pathname.startsWith("/api/")) {
    return request.continue();
  }

  const body = parseBody(request);
  const call = {
    method: request.method(),
    path: requestUrl.pathname,
    query: requestUrl.search,
    body,
  };
  calls.push(call);

  if (requestUrl.pathname === "/api/auth/me" && request.method() === "GET") {
    return json(request, fixtureUser());
  }

  if (requestUrl.pathname === "/api/courses" && request.method() === "GET") {
    return json(request, currentCourses());
  }

  if (requestUrl.pathname === "/api/announcements" && request.method() === "GET") {
    return json(request, []);
  }

  if (requestUrl.pathname === "/api/tax-lookup/availability" && request.method() === "GET") {
    return json(request, { available: false });
  }

  if (requestUrl.pathname === "/api/products/fixture-normal-plans" && request.method() === "GET") {
    return json(request, normalProduct);
  }

  if (requestUrl.pathname === "/api/stripe/cross-course-upsell" && request.method() === "POST") {
    const validSlugs = ["fixture-upsell-null", "fixture-upsell-168", "fixture-upsell-free"];
    if (Object.keys(body || {}).join(",") !== "courseSlug" || !validSlugs.includes(body?.courseSlug)) {
      invalidUpsellCalls.push(call);
      return json(request, { message: "Fixture requires a valid courseSlug-only request" }, 400);
    }

    const attempt = (state.paymentAttempts.get(body.courseSlug) || 0) + 1;
    state.paymentAttempts.set(body.courseSlug, attempt);

    if (body.courseSlug === "fixture-upsell-null" && attempt === 1) {
      return json(request, { message: "模擬付款服務暫時不可用" }, 503);
    }
    if (body.courseSlug === "fixture-upsell-null") {
      return json(request, { url: "https://checkout.stripe.test/session-null" });
    }
    if (body.courseSlug === "fixture-upsell-168") {
      return json(request, { url: "https://checkout.stripe.test/session-168" });
    }
    state.freeGranted = true;
    return json(request, { free: true });
  }

  unexpectedApiCalls.push(call);
  return json(request, { message: `Unexpected fixture endpoint ${request.method()} ${requestUrl.pathname}` }, 404);
}

async function newFixturePage(browser, viewport = { width: 390, height: 844 }) {
  const page = await browser.newPage();
  latestPage = page;
  await page.setViewport(viewport);
  page.on("console", (message) => {
    if (message.type() === "error") {
      browserConsoleErrors.push({ url: page.url(), text: message.text() });
    }
  });
  page.on("pageerror", (error) => {
    browserPageErrors.push({ url: page.url(), text: error.message, stack: error.stack });
  });
  page.on("requestfailed", (request) => {
    const requestUrl = new URL(request.url());
    if (requestUrl.origin !== "https://checkout.stripe.test") {
      browserRequestFailures.push({
        url: request.url(),
        method: request.method(),
        failure: request.failure()?.errorText || "unknown",
      });
    }
  });
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    void intercept(request).catch((error) => {
      if (!request.isInterceptResolutionHandled()) {
        void request.abort();
      }
      console.error(`Fixture request handling failed for ${request.method()} ${request.url()}:`, error);
    });
  });
  return page;
}

async function waitForText(page, text, timeout = 10_000) {
  await page.waitForFunction(
    (expectedText) => document.body.textContent?.includes(expectedText),
    { timeout },
    text,
  );
}

async function hasVisibleText(page, text) {
  return page.evaluate((expectedText) => [...document.querySelectorAll("*")].some((element) => {
    const ownText = [...element.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent || "")
      .join("");
    if (!ownText.includes(expectedText)) return false;
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return rect.width > 0
      && rect.height > 0
      && style.display !== "none"
      && style.visibility !== "hidden";
  }), text);
}

async function clickCourseEntry(page, title) {
  const clicked = await page.evaluate((expectedTitle) => {
    const candidate = [...document.querySelectorAll("button")]
      .find((button) => button.textContent?.includes(expectedTitle));
    if (!candidate) return false;
    candidate.click();
    return true;
  }, title);
  assert.equal(clicked, true, `could not click course entry: ${title}`);
}

async function clickButtonContaining(page, text) {
  const clicked = await page.evaluate((expectedText) => {
    const candidate = [...document.querySelectorAll("button")]
      .find((button) => button.textContent?.trim() === expectedText);
    if (!candidate) return false;
    candidate.click();
    return true;
  }, text);
  assert.equal(clicked, true, `could not click button: ${text}`);
}

async function closeUpsellModal(page) {
  await page.click('button[aria-label="關閉"]');
  await page.waitForFunction(
    () => !document.querySelector('[data-testid="button-cross-course-upsell"]'),
  );
}

async function waitForExternalNavigation(slug) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const matching = externalNavigations.find((url) => url.endsWith(`/session-${slug}`));
    if (matching) return matching;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return undefined;
}

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ["--no-sandbox"],
});

try {
  const myCourses = await newFixturePage(browser);
  await myCourses.goto(`${baseUrl}/my-courses?tab=all`, { waitUntil: "domcontentloaded" });
  await waitForText(myCourses, "USD99 加購課程");
  await waitForText(myCourses, "USD168 加購課程");
  await waitForText(myCourses, "免費加購課程");

  // The mobile tabs expose both all-courses and enrolled-only views.
  await clickButtonContaining(myCourses, "我的課程");
  await myCourses.waitForFunction(() => document.body.textContent?.includes("已購課程"));
  await myCourses.waitForFunction(
    (expectedText) => ![...document.querySelectorAll("*")].some((element) => {
      const ownText = [...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent || "")
        .join("");
      if (!ownText.includes(expectedText)) return false;
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return rect.width > 0
        && rect.height > 0
        && style.display !== "none"
        && style.visibility !== "hidden";
    }),
    { timeout: 10_000 },
    "USD99 加購課程",
  );
  assert.equal(
    await hasVisibleText(myCourses, "USD99 加購課程"),
    false,
    "我的課程 tab must hide unenrolled courses",
  );
  await clickButtonContaining(myCourses, "所有課程");
  await myCourses.waitForFunction(
    (expectedText) => [...document.querySelectorAll("*")].some((element) => {
      const ownText = [...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent || "")
        .join("");
      if (!ownText.includes(expectedText)) return false;
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return rect.width > 0
        && rect.height > 0
        && style.display !== "none"
        && style.visibility !== "hidden";
    }),
    { timeout: 10_000 },
    "USD99 加購課程",
  );

  const productCallsBeforeEnrolledUpsell = calls.filter((call) => call.path.startsWith("/api/products/")).length;

  // Existing enrolled learners get the configured cross-course price and do
  // not load normal product plans. Null defaults to USD99.
  await clickCourseEntry(myCourses, "USD99 加購課程");
  await myCourses.waitForSelector('[data-testid="text-upsell-price"]');
  assert.equal(await myCourses.$eval('[data-testid="text-upsell-price"]', (node) => node.textContent?.trim()), "$99 USD");
  await myCourses.screenshot({ path: screenshotPath, type: "jpeg", quality: 90 });
  await closeUpsellModal(myCourses);

  // A configured USD168 value is shown verbatim, still without a normal-plan
  // request.
  await clickCourseEntry(myCourses, "USD168 加購課程");
  await myCourses.waitForSelector('[data-testid="text-upsell-price"]');
  assert.equal(await myCourses.$eval('[data-testid="text-upsell-price"]', (node) => node.textContent?.trim()), "$168 USD");
  await closeUpsellModal(myCourses);

  assert.equal(
    calls.filter((call) => call.path.startsWith("/api/products/")).length,
    productCallsBeforeEnrolledUpsell,
    "enrolled learners must not fetch normal product plans",
  );

  // A failed payment is visible and the retry uses the exact course slug.
  await clickCourseEntry(myCourses, "USD99 加購課程");
  await myCourses.click('[data-testid="button-cross-course-upsell"]');
  await myCourses.waitForSelector('[data-testid="status-cross-course-upsell-error"]');
  await waitForText(myCourses, "模擬付款服務暫時不可用");
  assert.equal(state.paymentAttempts.get("fixture-upsell-null"), 1);
  await myCourses.waitForFunction(
    () => !document.querySelector('[data-testid="button-cross-course-upsell"]')?.hasAttribute("disabled"),
  );
  await myCourses.click('[data-testid="button-cross-course-upsell"]');
  const nullRedirect = await waitForExternalNavigation("null");
  assert.equal(nullRedirect, "https://checkout.stripe.test/session-null");
  assert.deepEqual(
    calls.filter((call) => call.path === "/api/stripe/cross-course-upsell" && call.body?.courseSlug === "fixture-upsell-null")
      .map((call) => call.body),
    [{ courseSlug: "fixture-upsell-null" }, { courseSlug: "fixture-upsell-null" }],
  );
  // The checkout navigation is intercepted at the network boundary, so
  // Chromium lands on its ERR_FAILED page. Re-open the fixture route before
  // exercising the next navigation case.
  await myCourses.goto(`${baseUrl}/my-courses?tab=all`, { waitUntil: "domcontentloaded" });
  await waitForText(myCourses, "USD168 加購課程");

  // The paid URL for a different configured price is intercepted before it
  // can leave the fixture for a real payment provider.
  await clickCourseEntry(myCourses, "USD168 加購課程");
  await myCourses.click('[data-testid="button-cross-course-upsell"]');
  const paidRedirect = await waitForExternalNavigation("168");
  assert.equal(paidRedirect, "https://checkout.stripe.test/session-168");
  await myCourses.goto(`${baseUrl}/my-courses?tab=all`, { waitUntil: "domcontentloaded" });
  await waitForText(myCourses, "免費加購課程");

  // Zero-priced upsells refresh the catalogue and close the modal.
  const courseCallsBeforeFree = calls.filter((call) => call.path === "/api/courses").length;
  await clickCourseEntry(myCourses, "免費加購課程");
  await myCourses.waitForSelector('[data-testid="text-upsell-price"]');
  assert.equal(await myCourses.$eval('[data-testid="text-upsell-price"]', (node) => node.textContent?.trim()), "免費");
  await myCourses.click('[data-testid="button-cross-course-upsell"]');
  await myCourses.waitForFunction(
    () => !document.querySelector('[data-testid="button-cross-course-upsell"]'),
  );
  assert.equal(state.freeGranted, true);
  assert.ok(
    calls.filter((call) => call.path === "/api/courses").length > courseCallsBeforeFree,
    "free upsell must refresh the course catalogue before closing",
  );

  // Dashboard's mobile academy cards use the same modal and payment fixture.
  const dashboard = await newFixturePage(browser);
  await dashboard.goto(`${baseUrl}/dashboard`, { waitUntil: "domcontentloaded" });
  await waitForText(dashboard, "學院課程");
  await waitForText(dashboard, "USD99 加購課程");
  assert.ok(
    await dashboard.$('a[href$="/my-courses"]'),
    "mobile dashboard must expose the all-courses entry",
  );
  await clickCourseEntry(dashboard, "USD99 加購課程");
  await dashboard.waitForSelector('[data-testid="text-upsell-price"]');
  assert.equal(await dashboard.$eval('[data-testid="text-upsell-price"]', (node) => node.textContent?.trim()), "$99 USD");
  await closeUpsellModal(dashboard);

  // A no-enrollment learner sees the ordinary DB-backed plan prices instead
  // of the cross-course USD price and never calls the upsell endpoint.
  state.mode = "no-enrollment";
  const noEnrollment = await newFixturePage(browser);
  await noEnrollment.goto(`${baseUrl}/my-courses?tab=all`, { waitUntil: "domcontentloaded" });
  await waitForText(noEnrollment, "一般方案課程");
  await clickCourseEntry(noEnrollment, "一般方案課程");
  await noEnrollment.waitForSelector('[role="radiogroup"]');
  const normalPlanText = await noEnrollment.$eval("body", (body) => body.textContent || "");
  assert.match(normalPlanText, /\$390/);
  assert.match(normalPlanText, /\$990/);
  assert.equal(
    calls.filter((call) => call.path === "/api/stripe/cross-course-upsell").some((call) => call.body?.courseSlug === "fixture-normal-plans"),
    false,
    "no-enrollment learner must not call cross-course upsell",
  );
  assert.equal(
    calls.filter((call) => call.path === "/api/products/fixture-normal-plans").length,
    1,
    "no-enrollment learner must load ordinary plans once",
  );
  await noEnrollment.close();

  // An owner of an inactive course has no active enrolled course in the
  // catalogue, but the server-owned upsellEligible signal still grants the
  // cross-course offer. This also exercises the mobile return confirmation
  // wording without treating a return as payment success.
  assert.equal(inactiveOnlyCourses.some((item) => item.enrolled), false);
  assert.equal(
    inactiveOnlyCourses.find((item) => item.slug === "fixture-inactive-owner")?.upsellEligible,
    true,
  );
  state.mode = "inactive-only";
  state.returnOutcome = "pending";
  const inactiveOwner = await newFixturePage(browser);
  await inactiveOwner.goto(`${baseUrl}/my-courses?tab=all`, { waitUntil: "domcontentloaded" });
  await waitForText(inactiveOwner, "已停用課程擁有者");
  await waitForText(inactiveOwner, "回站確認課程");
  await clickCourseEntry(inactiveOwner, "回站確認課程");
  await inactiveOwner.waitForSelector('[data-testid="text-upsell-price"]');
  assert.equal(
    await inactiveOwner.$eval('[data-testid="text-upsell-price"]', (node) => node.textContent?.trim()),
    "$99 USD",
    "upsellEligible owner without active enrollment must receive the cross-course price",
  );
  await closeUpsellModal(inactiveOwner);
  await inactiveOwner.close();

  const pendingReturn = await newFixturePage(browser);
  await pendingReturn.goto(
    `${baseUrl}/my-courses?upsell=success&slug=fixture-return-course`,
    { waitUntil: "domcontentloaded" },
  );
  await pendingReturn.waitForSelector('[data-testid="button-retry-upsell-confirmation"]', { timeout: 12_000 });
  const pendingReturnText = await pendingReturn.$eval("body", (body) => body.textContent || "");
  assert.match(pendingReturnText, /課程權限仍在確認中/);
  assert.doesNotMatch(pendingReturnText, /付款已確認|加購成功|付款成功/);
  assert.equal(await pendingReturn.$('[data-testid="status-course-access-confirmed"]'), null);

  // The same mobile return can be retried once the entitlement appears.
  state.returnOutcome = "confirmed";
  await pendingReturn.click('[data-testid="button-retry-upsell-confirmation"]');
  await pendingReturn.waitForSelector('[data-testid="status-course-access-confirmed"]', { timeout: 5_000 });
  const confirmedReturnText = await pendingReturn.$eval("body", (body) => body.textContent || "");
  assert.match(confirmedReturnText, /課程權限已確認/);
  assert.doesNotMatch(confirmedReturnText, /付款已確認|加購成功|付款成功/);
  await pendingReturn.close();
  await myCourses.close();
  await dashboard.close();

  assert.equal(unexpectedApiCalls.length, 0, `unexpected API calls: ${JSON.stringify(unexpectedApiCalls)}`);
  assert.equal(
    invalidUpsellCalls.length,
    0,
    `cross-course upsell requests must contain only the correct courseSlug: ${JSON.stringify(invalidUpsellCalls)}`,
  );
  const unexpectedConsoleErrors = browserConsoleErrors.filter(
    (entry) => !entry.text.includes("status of 503"),
  );
  assert.equal(unexpectedConsoleErrors.length, 0, `browser console errors: ${JSON.stringify(unexpectedConsoleErrors)}`);
  assert.equal(browserPageErrors.length, 0, `browser page errors: ${JSON.stringify(browserPageErrors)}`);
  assert.equal(browserRequestFailures.length, 0, `browser request failures: ${JSON.stringify(browserRequestFailures)}`);
  console.log(`Browser fixture passed: mobile My Courses tabs, enrolled USD99/168/free upsells, exact slug-only requests, server-error retry, intercepted Stripe redirects, free refresh/close, dashboard entries, no-enrollment normal plan prices, inactive-owner upsellEligible handling, and pending/access-confirmed returns. Screenshot: ${screenshotPath}`);
  console.log(JSON.stringify({
    apiCalls: calls.length,
    upsellCalls: calls.filter((call) => call.path === "/api/stripe/cross-course-upsell").length,
    interceptedStripeNavigations: externalNavigations,
    browserConsoleErrors,
    unexpectedConsoleErrors,
    browserPageErrors,
    browserRequestFailures,
  }, null, 2));
} catch (error) {
  const pageEvidence = latestPage
    ? await latestPage.evaluate(() => ({
      url: window.location.href,
      bodyText: document.body.textContent?.slice(0, 2_000),
      visibleButtons: [...document.querySelectorAll("button")]
        .filter((button) => {
          const rect = button.getBoundingClientRect();
          const style = window.getComputedStyle(button);
          return rect.width > 0 && rect.height > 0 && style.display !== "none";
        })
        .map((button) => button.textContent?.trim())
        .filter(Boolean)
        .slice(0, 80),
      visibleCourseTitles: [...document.querySelectorAll("h3")]
        .filter((heading) => heading.getBoundingClientRect().width > 0)
        .map((heading) => heading.textContent?.trim())
        .filter(Boolean),
    })).catch((diagnosticError) => ({ diagnosticError: diagnosticError.message }))
    : null;
  console.error("Browser fixture failed with evidence:", JSON.stringify({
    error: error instanceof Error ? error.stack : String(error),
    pageEvidence,
    apiCalls: calls,
    unexpectedApiCalls,
    invalidUpsellCalls,
    externalNavigations,
    browserConsoleErrors,
    browserPageErrors,
    browserRequestFailures,
  }, null, 2));
  throw error;
} finally {
  await browser.close();
}