import test,{after} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {db,pool} from "@workspace/db";
import {eq,and} from "drizzle-orm";
import * as s from "@workspace/db/schema";
import {manageUserTimedRights} from "./adminTimedRights";
import {grantCourse,getUserCourseAccess} from "./courseAccess";
after(async()=>pool.end());
test("admin timed grant is idempotent; revoke retains history, audits and independent full course rights",async()=>{
  assert.notEqual(process.env.REPLIT_DEPLOYMENT,"1");assert.notEqual(process.env.NODE_ENV,"production");
  const rollback=Symbol();
  try{await db.transaction(async tx=>{
    const [user]=await tx.insert(s.usersTable).values({name:"Rights fixture",email:`${randomUUID()}@example.invalid`,passwordHash:"not-login"}).returning();
    const [course]=await tx.select().from(s.coursesTable).where(eq(s.coursesTable.slug,"ai-staff-gorkbot"));
    await grantCourse({userId:user.id,courseSlug:course.slug,source:"admin_single_grant",strictTarget:true},tx);
    const input={userId:user.id,actorId:user.id,action:"grant_monthly_year" as const,reason:"補發測試",requestKey:randomUUID()};
    await manageUserTimedRights(tx,input);await manageUserTimedRights(tx,input);
    const rows=await tx.select().from(s.timedCourseAccessTable).where(and(eq(s.timedCourseAccessTable.userId,user.id),
      eq(s.timedCourseAccessTable.sourceKey,`admin_monthly:${user.id}:${input.requestKey}`)));
    assert.equal(rows.length,2);assert.ok(rows.every(r=>r.kind==="monthly_live"));
    const before=await getUserCourseAccess(user.id,course.id,tx);
    await manageUserTimedRights(tx,{...input,action:"revoke",rightId:rows[0].id});
    await manageUserTimedRights(tx,{...input,action:"revoke",rightId:rows[0].id});
    const [revoked]=await tx.select().from(s.timedCourseAccessTable).where(eq(s.timedCourseAccessTable.id,rows[0].id));
    assert.ok(revoked.expiresAt<=new Date());
    const [other]=await tx.select().from(s.timedCourseAccessTable).where(eq(s.timedCourseAccessTable.id,rows[1].id));
    assert.equal(other.expiresAt.toISOString(),rows[1].expiresAt.toISOString());
    const after=await getUserCourseAccess(user.id,course.id,tx);
    assert.equal(after.enrolled,before.enrolled);assert.equal(after.legacyTier,before.legacyTier);
    assert.equal((await tx.select().from(s.userNotesTable).where(eq(s.userNotesTable.userId,user.id))).length,2);
    await assert.rejects(manageUserTimedRights(tx,{...input,action:"revoke",userId:-1,rightId:rows[1].id}),/找不到/);
    throw rollback;
  });}catch(e){if(e!==rollback)throw e;}
});
