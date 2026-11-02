import { Router } from "express";
import { and, eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { coursesTable, timedCourseAccessTable as rights, usersTable } from "@workspace/db/schema";
import { requireSameOrigin } from "../lib/require-same-origin";
import { manageUserTimedRights } from "../lib/adminTimedRights";

const router = Router({mergeParams:true});
// Mounted behind requireAdminOrSubAdmin; enforce target permissions for reads/writes.
router.use(async(req,res,next)=>{
  const userId=Number(req.params.id);
  if(!Number.isSafeInteger(userId)||userId<=0){res.status(400).json({message:"學員編號無效"});return;}
  try {
    const [target]=await db.select({role:usersTable.role}).from(usersTable).where(eq(usersTable.id,userId));
    const [actor]=await db.select({role:usersTable.role}).from(usersTable).where(eq(usersTable.id,req.session.userId!));
    if(!target){res.status(404).json({message:"找不到學員"});return;}
    if(!actor || !["admin","sub_admin"].includes(actor.role) || (req.method!=="GET" && (target.role!=="student"))){
      res.status(403).json({message:"此操作僅能管理學員帳號"});return;
    }
    next();
  }catch(e){next(e);}
});
router.get<{id:string}>("/",async(req,res,next)=>{
  try {
    const rows=await db.select({id:rights.id,courseId:rights.courseId,title:coursesTable.title,kind:rights.kind,
      startsAt:rights.startsAt,expiresAt:rights.expiresAt,planCode:rights.planCode})
      .from(rights).innerJoin(coursesTable,eq(coursesTable.id,rights.courseId)).where(eq(rights.userId,Number(req.params.id)));
    const now=Date.now();
    res.json({rights:rows.map(r=>({...r,status:r.expiresAt.getTime()<=now?"expired":r.startsAt.getTime()>now?"scheduled":"active"}))});
  }catch(e){next(e);}
});
router.post<{id:string}>("/",requireSameOrigin,async(req,res,next)=>{
  const {action,reason,requestKey,rightId}=req.body??{};
  if(!["grant_monthly_year","revoke"].includes(action) || typeof reason!=="string" || !reason.trim() || reason.length>500 ||
    (action==="grant_monthly_year" && (typeof requestKey!=="string" || !/^[a-zA-Z0-9-]{16,80}$/.test(requestKey))) ||
    (action==="revoke" && typeof rightId!=="string")){
    res.status(400).json({message:"請確認操作並填寫原因（最多 500 字）"});return;
  }
  try{
    await db.transaction(tx=>manageUserTimedRights(tx,{userId:Number(req.params.id),actorId:req.session.userId!,
      action,reason:reason.trim(),requestKey,rightId}));
    res.json({success:true});
  }catch(e){next(e);}
});
export default router;
