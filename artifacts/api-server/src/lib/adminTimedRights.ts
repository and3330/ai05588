import { and,eq,sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { timedCourseAccessTable as rights,userNotesTable } from "@workspace/db/schema";
import { fulfillTimedContent,timedSnapshot } from "./timedCourseAccess";
import { recordUserEvent } from "./userEvents";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function manageUserTimedRights(tx:Tx,input:{
  userId:number;actorId:number;action:"grant_monthly_year"|"revoke";reason:string;requestKey?:string;rightId?:string;
}){
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`timed-content:${input.userId}`},0))`);
  if(input.action==="grant_monthly_year"){
    const sourceKey=`admin_monthly:${input.userId}:${input.requestKey}`;
    const [existing]=await tx.select({id:rights.id}).from(rights).where(and(eq(rights.userId,input.userId),eq(rights.sourceKey,sourceKey)));
    if(existing)return;
    const snapshot=await timedSnapshot(tx,"admin-monthly-live-year","monthly_live");
    await fulfillTimedContent(tx,input.userId,snapshot,sourceKey);
    await tx.insert(userNotesTable).values({userId:input.userId,authorId:input.actorId,body:`補發每月直播一年：${input.reason}`});
    await recordUserEvent({userId:input.userId,actorUserId:input.actorId,eventType:"note_added",
      payload:{action:"grant_monthly_year",reason:input.reason,sourceKey}},tx);
  }else{
    const [row]=await tx.select().from(rights).where(and(eq(rights.id,input.rightId!),eq(rights.userId,input.userId))).for("update");
    if(!row)throw new Error("找不到此學員的期間權益");
    const now=new Date();
    if(row.expiresAt<=now)return;
    await tx.update(rights).set({expiresAt:now}).where(eq(rights.id,row.id));
    await tx.insert(userNotesTable).values({userId:input.userId,authorId:input.actorId,
      body:`收回${row.kind==="monthly_live"?"每月直播":"回放"}期間權益（課程 #${row.courseId}，原到期 ${row.expiresAt.toISOString()}）：${input.reason}`});
    await recordUserEvent({userId:input.userId,actorUserId:input.actorId,eventType:"note_added",
      payload:{action:"revoke_timed_right",rightId:row.id,kind:row.kind,courseId:row.courseId,reason:input.reason,previousExpiresAt:row.expiresAt.toISOString()}},tx);
  }
}
