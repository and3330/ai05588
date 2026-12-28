import { guardLocalCheckout, localForm, paymentNotice, withLocalRetry } from "../lib/localCheckoutRetry";
import crypto from "node:crypto";
import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { db } from "@workspace/db";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { usersTable, courseBundlesTable as bundles, commerceSettingsTable, coursesTable, productsTable } from "@workspace/db/schema";
import { CohortCheckoutError } from "../lib/cohortCommerce";
import { partyOrderSummary, revokePartyOrder, reserveCourseBundle, validateBundleInput, readDualCourseOffer, readSeminarOffer, seminarGiftPlan, middleStaffGift, multiCourseDiscountTwd, MAX_ORDER_COURSES, refreshBundle, attachBundleCheckout, failBundleCheckout, type Bundle } from "../lib/courseBundleCommerce";
import { starterAddonTerms } from "../lib/multiCoursePricing";
import { SEMINAR_OFFER_KEY, SEMINAR_GIFT_COURSES, SEMINAR_PLAN_TITLES, MIDDLE_COURSE, type SeminarCard, validSeminarPrice, validSeminarGifts, validSeminarHidden } from "../lib/seminarOffer";
import { STARTER_COURSE } from "../lib/multiCoursePricing";
import { createCohortGatewayCheckout } from "../lib/cohortGateways";
import { requireSameOrigin } from "../lib/require-same-origin";
import { getBaseUrl } from "../lib/base-url";
import { generateUniqueReferralCode } from "./referral";

const router: IRouter = Router();
const hash = (s:string) => crypto.createHash("sha256").update(s).digest("hex");
function serialize(row:Bundle) {
  return { id:row.id,bundleId:row.id,status:row.status,paymentStatus:row.paymentStatus,localPayment:localForm(row.gateway),amountTwd:row.amountTwd,currency:row.currency,
    items:row.items.map(({grant,...item}) => item),discountTwd:row.discountTwd,expiresAt:row.expiresAt,needsReview:row.needsReview,
    reviewReason:row.reviewReason,paidAt:row.paidAt,createdAt:row.createdAt };
}
const run = (fn:(req:Request,res:Response)=>Promise<unknown>) => async (req:Request,res:Response) => {
  try { await fn(req,res); } catch(error) {
    if (!(error instanceof CohortCheckoutError)) console.error("Course bundle request failed", error instanceof Error ? error.name : "unknown");
    res.status(error instanceof CohortCheckoutError ? error.status : 503).json({message:error instanceof CohortCheckoutError ? error.message : "無法處理課程訂單，請稍後重試或聯絡客服"});
  }
};
async function admin(req:Request,res:Response,next:NextFunction) {
  if (!req.session.userId) { res.status(401).json({message:"未登入"}); return; }
  try {
    const [user] = await db.select({role:usersTable.role}).from(usersTable).where(eq(usersTable.id,req.session.userId));
    if (user?.role !== "admin") { res.status(403).json({message:"沒有管理員權限"}); return; }
    next();
  } catch { res.status(503).json({message:"無法驗證管理員權限"}); }
}
// The offer as the pages need it: the two-course amount as before, plus what three courses take off and the order's limit.
async function offerPayload() {
  const offer = await readDualCourseOffer();
  const starter = starterAddonTerms(offer);
  return { enabled: offer.enabled, discountTwd: offer.discountTwd, tripleDiscountTwd: multiCourseDiscountTwd(offer, 3), quadDiscountTwd: multiCourseDiscountTwd(offer, 4), maxCourses: MAX_ORDER_COURSES,
    starterAddonPriceTwd: starter.addonPriceTwd, starterFreeFromCourses: starter.freeFromCourses };
}
router.get("/course-bundles/offer",run(async (_req,res) => { res.setHeader("Cache-Control","no-store"); res.json(await offerPayload()); }));
router.get("/admin/dual-course-offer",admin,run(async (_req,res) => { res.setHeader("Cache-Control","no-store"); res.json(await offerPayload()); }));
router.put("/admin/dual-course-offer",requireSameOrigin,admin,run(async (req,res) => {
  const {enabled,discountTwd,tripleDiscountTwd,quadDiscountTwd,starterAddonPriceTwd,starterFreeFromCourses} = req.body ?? {};
  if (typeof enabled !== "boolean" || !Number.isSafeInteger(discountTwd) || discountTwd < 0) throw new CohortCheckoutError("請提供啟用狀態與非負整數折扣金額");
  for (const tier of [tripleDiscountTwd,quadDiscountTwd]) {
    if (tier !== undefined && (!Number.isSafeInteger(tier) || tier < 0)) throw new CohortCheckoutError("三門與四門以上的折扣須為非負整數");
  }
  if (starterAddonPriceTwd !== undefined && (!Number.isSafeInteger(starterAddonPriceTwd) || starterAddonPriceTwd < 0)) throw new CohortCheckoutError("AI 小學加購價須為非負整數");
  if (starterFreeFromCourses !== undefined && (!Number.isSafeInteger(starterFreeFromCourses) || starterFreeFromCourses < 2 || starterFreeFromCourses > MAX_ORDER_COURSES)) throw new CohortCheckoutError(`AI 小學免費的門數須為 2 到 ${MAX_ORDER_COURSES} 的整數`);
  // A tier left out of the request keeps whatever was stored before.
  const previous = await readDualCourseOffer() as { tripleDiscountTwd?: unknown; quadDiscountTwd?: unknown; starterAddonPriceTwd?: unknown; starterFreeFromCourses?: unknown };
  const keep = (sent: unknown, stored: unknown) => sent ?? (Number.isSafeInteger(stored) ? stored : undefined);
  const triple = keep(tripleDiscountTwd, previous.tripleDiscountTwd), quad = keep(quadDiscountTwd, previous.quadDiscountTwd);
  const addon = keep(starterAddonPriceTwd, previous.starterAddonPriceTwd), freeFrom = keep(starterFreeFromCourses, previous.starterFreeFromCourses);
  const value = {enabled,discountTwd,...(triple === undefined ? {} : {tripleDiscountTwd: triple}),...(quad === undefined ? {} : {quadDiscountTwd: quad}),
    ...(addon === undefined ? {} : {starterAddonPriceTwd: addon}),...(freeFrom === undefined ? {} : {starterFreeFromCourses: freeFrom})} as {enabled:boolean;discountTwd:number};
  await db.insert(commerceSettingsTable).values({key:"dual_course_offer",value}).onConflictDoUpdate({
    target:commerceSettingsTable.key,set:{value,updatedAt:new Date()},
  });
  res.json(await offerPayload());
}));
// The after-seminar prices (說明會限定方案), shown on /seminar-offer and charged only to orders that ask for them.
async function seminarOfferPayload() {
  const offer = await readSeminarOffer();
  const courses = await db.select({slug:coursesTable.slug,title:coursesTable.title}).from(coursesTable).where(inArray(coursesTable.slug,[...SEMINAR_GIFT_COURSES]));
  const title = (slug:string) => courses.find(c => c.slug === slug)?.title ?? slug;
  // voucherMode: the gift comes with one class voucher of that mode (null = course access only).
  const gifts = await Promise.all(offer.giftCourseSlugs.map(async slug => ({slug,title:title(slug),voucherMode:(await seminarGiftPlan(db,slug)).voucherMode})));
  // 小學班 and 中學班: each sold as its course's class-voucher plan. Not on sale (or no voucher plan) = card closed.
  const single = async (slug:string,name:string) => {
    const s = await seminarGiftPlan(db,slug);
    const [product] = s.plan ? await db.select({isActive:productsTable.isActive,currency:productsTable.currency}).from(productsTable).where(eq(productsTable.id,s.plan.productId)) : [];
    return { planCode: s.plan?.code ?? null, title: s.course?.title ?? name, voucherMode: s.voucherMode,
      available: !!(s.course && s.plan && s.voucherMode && s.plan.isActive && product?.isActive && product.currency.toUpperCase() === "TWD") };
  };
  const [starter,middle] = [await single(STARTER_COURSE,"AI 大學小學班"),await single(MIDDLE_COURSE,"AI 大學中學班")];
  const staffReady = middle.available && await middleStaffGift(db).then(Boolean).catch((error) => {
    console.error("Middle offer staff configuration unavailable", error instanceof Error ? error.name : "error");
    return false;
  });
  return { ...offer, gifts, starter,
    // 中學班 includes 小學班, so it is closed too while 小學班's course cannot be given.
    middle: {...middle, available: middle.available && !!starter.voucherMode && staffReady},
    giftChoices: SEMINAR_GIFT_COURSES.map(slug => ({slug,title:title(slug)})) };
}
router.get("/seminar-offer",run(async (_req,res) => { res.setHeader("Cache-Control","no-store"); res.json(await seminarOfferPayload()); }));
router.get("/admin/seminar-offer",admin,run(async (_req,res) => { res.setHeader("Cache-Control","no-store"); res.json(await seminarOfferPayload()); }));
router.put("/admin/seminar-offer",requireSameOrigin,admin,run(async (req,res) => {
  const current = await readSeminarOffer();
  // An older admin page does not send the newer fields; they then stay as they are.
  const {enabled,entrepreneurPriceTwd,staffPriceTwd,bundlePriceTwd,giftCourseSlugs,starterPriceTwd = current.starterPriceTwd,middlePriceTwd = current.middlePriceTwd,hiddenCards = current.hiddenCards} = req.body ?? {};
  if (typeof enabled !== "boolean" || ![starterPriceTwd,middlePriceTwd,entrepreneurPriceTwd,staffPriceTwd,bundlePriceTwd].every(validSeminarPrice)) throw new CohortCheckoutError("請提供啟用狀態與每個方案的正整數價格");
  if (!validSeminarGifts(giftCourseSlugs)) throw new CohortCheckoutError("贈送課程選項無效");
  if (!validSeminarHidden(hiddenCards)) throw new CohortCheckoutError("隱藏的方案選項無效");
  const value = {enabled,starterPriceTwd,middlePriceTwd,entrepreneurPriceTwd,staffPriceTwd,bundlePriceTwd,giftCourseSlugs,hiddenCards} as unknown as {enabled:boolean;discountTwd:number};
  await db.insert(commerceSettingsTable).values({key:SEMINAR_OFFER_KEY,value}).onConflictDoUpdate({
    target:commerceSettingsTable.key,set:{value,updatedAt:new Date()},
  });
  res.json(await seminarOfferPayload());
}));
// A seminar plan lists up to five courses; the payment page gets the plan's name instead of all of them.
function gatewayTitle(row:Bundle) {
  const plan = SEMINAR_PLAN_TITLES[row.checkoutData.seminarOffer as SeminarCard];
  return plan ? (plan.startsWith("AI 大學") ? plan : `AI大學 ${plan}`) : row.items.map(i=>`${i.courseTitle} · ${i.planTitle}`).join(" + ");
}
router.post("/course-bundles/checkout",requireSameOrigin,run(async (req,res) => {
  let bundleId:string|undefined;
  try {
    const b = req.body ?? {};
    for (const key of ["attendancePolicyVersion","bundleOfferCode","seminarOfferCode","paymentMethod","name","email","phone","password","contractVersion","partnerCode","coupon","couponCode","discountCode","referralCode","source"]) {
      if (b[key] !== undefined && (typeof b[key] !== "string" || b[key].length > 500)) throw new CohortCheckoutError("結帳欄位格式無效");
    }
    validateBundleInput(b);
    let passwordHash:string|undefined;
    const email = b.email?.trim().toLowerCase();
    if (!req.session.userId) {
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !b.name?.trim() || !b.phone?.trim() || !b.password || b.password.length < 6) throw new CohortCheckoutError("請完成姓名、Email、手機與密碼");
      passwordHash = await (await import("bcryptjs")).hash(b.password,10);
    }
    const statusToken = crypto.randomBytes(32).toString("hex");
    const row = await withLocalRetry(() => db.transaction(async tx => {
      let userId = req.session.userId;
      if (!userId) {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${email},0))`);
        const [existing] = await tx.select().from(usersTable).where(sql`lower(${usersTable.email}) = ${email}`);
        if (existing) {
          if (existing.isActive || !await (await import("bcryptjs")).compare(b.password,existing.passwordHash)) throw new CohortCheckoutError("此 Email 已有帳號，請先登入；未付款帳號請輸入原密碼",401);
          userId = existing.id;
        } else {
          const [referrer] = b.referralCode ? await tx.select({id:usersTable.id}).from(usersTable).where(eq(usersTable.referralCode,b.referralCode.trim().toUpperCase())) : [];
          const [user] = await tx.insert(usersTable).values({email,name:b.name.trim(),phone:b.phone.trim(),passwordHash:passwordHash!,
            referralCode:await generateUniqueReferralCode(),referredBy:referrer?.id ?? null,isActive:false}).returning();
          userId = user.id;
        }
      }
      if (req.session.userId && b.referralCode?.trim()) {
        const [referrer] = await tx.select({id:usersTable.id}).from(usersTable).where(eq(usersTable.referralCode,b.referralCode.trim().toUpperCase()));
        if (referrer && referrer.id !== userId) await tx.update(usersTable).set({referredBy:referrer.id}).where(and(eq(usersTable.id,userId),sql`${usersTable.referredBy} IS NULL`));
      }
      await guardLocalCheckout(tx, userId, b);
      return reserveCourseBundle(tx,{...b,userId,statusTokenHash:hash(statusToken),ipAddress:req.ip ?? null});
    }));
    const previous = row.checkoutData.checkout;
    if (previous && typeof previous === "object") {
      if (localForm(row.gateway)) throw new CohortCheckoutError("原訂單付款狀態待確認，請勿重複付款。",409);
      res.json({bundleId:row.id,registrationId:row.id,statusToken,expiresAt:row.expiresAt,amountTwd:row.amountTwd,resumed:true,...previous,checkout:previous}); return;
    }
    bundleId = row.id;
    const returnUrl = `${getBaseUrl()}/physical-class/status?bundleId=${encodeURIComponent(row.id)}`;
    await db.update(bundles).set({checkoutData:{...row.checkoutData,returnUrl},updatedAt:new Date()}).where(eq(bundles.id,row.id));
    const checkout = await createCohortGatewayCheckout({registrationId:row.id,reference:row.reference,gateway:row.gateway,
      amountTwd:row.amountTwd,title:gatewayTitle(row),
      name:row.name,email:row.email,phone:row.phone ?? "",paymentMethod:b.paymentMethod,installment:b.installment,expiresAt:row.expiresAt,returnUrl});
    await db.transaction(tx => attachBundleCheckout(tx,row.id,checkout));
    res.json({bundleId:row.id,registrationId:row.id,statusToken,expiresAt:row.expiresAt,amountTwd:row.amountTwd,...checkout,checkout});
  } catch(error) {
    if (bundleId) await failBundleCheckout(bundleId).catch(() => console.error("Bundle cleanup failed; holds will expire"));
    throw error;
  }
}));
router.get("/course-bundles/me",run(async (req,res) => {
  if (!req.session.userId) throw new CohortCheckoutError("請先登入",401);
  const rows = await db.select().from(bundles).where(eq(bundles.userId,req.session.userId)).orderBy(desc(bundles.createdAt));
  const current = [];
  for (const row of rows) current.push(await db.transaction(tx => refreshBundle(tx,row)));
  res.setHeader("Cache-Control","no-store");
  res.json({bundles:current.map(serialize)});
}));
router.get("/course-bundles/:id/status",run(async (req,res) => {
  const [row] = await db.select().from(bundles).where(eq(bundles.id,String(req.params.id)));
  const token = typeof req.query.token === "string" && req.query.token.length <= 200 ? req.query.token : "";
  if (!row || (row.userId !== req.session.userId && (!token || !row.statusTokenHash || hash(token) !== row.statusTokenHash))) throw new CohortCheckoutError("找不到訂單",404);
  const current = await db.transaction(tx => refreshBundle(tx,row));
  res.setHeader("Cache-Control","no-store");
  res.json({bundle:serialize(current),paymentNotice:req.query.checkPayment === "1" ? await paymentNotice(current) : undefined,...(!localForm(current.gateway) && current.status === "held" && current.paymentStatus === "pending" && current.expiresAt > new Date() && current.checkoutData.checkout ? {checkout:current.checkoutData.checkout} : {})});
}));
router.get("/admin/orders/:orderId/party",admin,run(async (req,res) => {
  const orderId = Number(req.params.orderId);
  if (!Number.isSafeInteger(orderId) || orderId <= 0) throw new CohortCheckoutError("訂單編號無效");
  res.setHeader("Cache-Control","no-store");
  res.json({party: await partyOrderSummary(orderId)});
}));
router.post("/admin/orders/:orderId/party/revoke",requireSameOrigin,admin,run(async (req,res) => {
  const orderId = Number(req.params.orderId);
  if (!Number.isSafeInteger(orderId) || orderId <= 0) throw new CohortCheckoutError("訂單編號無效");
  if (typeof req.body?.reason !== "string") throw new CohortCheckoutError("請填寫收回原因");
  res.json(await revokePartyOrder(req.session.userId!, orderId, req.body.reason));
}));
export default router;