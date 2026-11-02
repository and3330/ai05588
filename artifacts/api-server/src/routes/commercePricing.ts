import { Router } from "express";
import { db } from "@workspace/db";
import { eq } from "drizzle-orm";
import { usersTable } from "@workspace/db/schema";
import { readCommercePricing, saveCommercePricing, PricingError, PRICING_CODES } from "../lib/commercePricing";
import { requireSameOrigin } from "../lib/require-same-origin";
import { hasStudentHistory } from "../lib/timedCourseAccess";
import { validatePartnerCode } from "./partner";
const router = Router();
router.get("/commerce-pricing", async (_req,res,next) => {
  try { res.setHeader("Cache-Control","no-store"); res.json(await readCommercePricing()); } catch(e) { next(e); }
});
router.get("/commerce-pricing/discount", async (req,res,next) => {
  try {
    const p = await readCommercePricing();
    const alumni = req.session.userId ? await hasStudentHistory(req.session.userId) : false;
    const offer = String(req.query.offerCode ?? ""), code = String(req.query.code ?? "").trim();
    const isStaff = offer === PRICING_CODES.physical || offer === PRICING_CODES.live;
    let price: number | null = null;
    if (isStaff && p.staff.isActive) price = alumni ? (offer === PRICING_CODES.physical ? p.staff.physicalAlumniPriceTwd : p.staff.liveAlumniPriceTwd) : (offer === PRICING_CODES.physical ? p.staff.priceTwd : p.staff.livePriceTwd);
    if (["entrepreneur-staff-physical","entrepreneur-staff-live"].includes(offer) && p.bundle.enabled) price=p.bundle.priceTwd;
    if (offer === PRICING_CODES.monthlyLive && p.monthlyLive.isActive) price=p.monthlyLive.priceTwd;
    if (isStaff && alumni && !p.discounts.allowAlumniCouponStack) {
      res.json({valid:false,message:"已套用舊生價，不可再併用優惠碼"}); return;
    }
    if (!price || !code || code.length>100) { res.json({valid:false,message:"方案或優惠碼無效"}); return; }
    const applied = await validatePartnerCode(code,price,offer);
    res.setHeader("Cache-Control","no-store");
    res.json(applied ? {valid:true,...applied} : {valid:false,message:"優惠碼無效、已到期或不適用此方案"});
  } catch(e) { next(e); }
});
router.use("/admin/commerce-pricing", async (req,res,next) => {
  if (!req.session.userId) { res.status(401).json({message:"請先登入"}); return; }
  try {
    const [u]=await db.select({role:usersTable.role}).from(usersTable).where(eq(usersTable.id,req.session.userId));
    if(u?.role!=="admin"){res.status(403).json({message:"需要管理員權限"});return;} next();
  } catch(e){next(e);}
});
router.get("/admin/commerce-pricing",async (_req,res,next)=>{
  try {res.setHeader("Cache-Control","no-store");res.json(await readCommercePricing());}catch(e){next(e);}
});
router.put("/admin/commerce-pricing",requireSameOrigin,async(req,res,next)=>{
  try {res.json(await db.transaction(tx=>saveCommercePricing(req.body,tx)));}
  catch(e){if(e instanceof PricingError)res.status(e.status).json({message:e.message});else next(e);}
});
export default router;
