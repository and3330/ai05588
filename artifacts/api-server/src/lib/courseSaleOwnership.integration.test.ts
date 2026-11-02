import test,{after} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {db,pool} from "@workspace/db";
import * as s from "@workspace/db/schema";
import {eq} from "drizzle-orm";
import {getUserOwnedCourseSlugs,getUserEnrolledCourseSlugs,grantCourse} from "./courseAccess";
import {evaluateCrossCourseUpsellEligibility} from "./crossCourseUpsellPolicy";
after(async()=>pool.end());
test("monthly gift preserves learning access without blocking staff purchase; main rights block duplicates",async()=>{
  assert.notEqual(process.env.NODE_ENV,"production");assert.notEqual(process.env.REPLIT_DEPLOYMENT,"1");
  const rollback=Symbol();
  try{await db.transaction(async tx=>{
    const [user]=await tx.insert(s.usersTable).values({name:"Fixture",email:`${randomUUID()}@example.invalid`,passwordHash:"no-login"}).returning();
    const [staff]=await tx.select().from(s.coursesTable).where(eq(s.coursesTable.slug,"ai-staff-gorkbot"));
    await grantCourse({userId:user.id,courseSlug:"vibecoding",source:"admin_single_grant"},tx);
    assert.equal((await getUserEnrolledCourseSlugs(user.id,false,tx)).has(staff.slug),true);
    const owned=await getUserOwnedCourseSlugs(user.id,tx);
    assert.equal(owned.has(staff.slug),false);assert.equal(owned.has("vibecoding"),true);
    const eligibility=(slugs:Set<string>)=>evaluateCrossCourseUpsellEligibility({userId:user.id,courseSlug:staff.slug,
      course:{isActive:true,upsellPriceUsd:99,crossCourseUpsellEnabled:true},enrolledSlugs:slugs});
    assert.equal(eligibility(owned).ok,true);
    await tx.insert(s.timedCourseAccessTable).values({id:randomUUID(),userId:user.id,courseId:staff.id,kind:"recordings",
      sourceKey:randomUUID(),planCode:"fixture",startsAt:new Date(Date.now()-1000),expiresAt:new Date(Date.now()+86400000)});
    assert.equal(eligibility(await getUserOwnedCourseSlugs(user.id,tx)).ok,false);
    await tx.update(s.timedCourseAccessTable).set({expiresAt:new Date(Date.now()-1000)}).where(eq(s.timedCourseAccessTable.userId,user.id));
    assert.equal((await getUserOwnedCourseSlugs(user.id,tx)).has(staff.slug),false);
    await grantCourse({userId:user.id,courseSlug:staff.slug,source:"admin_single_grant"},tx);
    assert.equal(eligibility(await getUserOwnedCourseSlugs(user.id,tx)).ok,false);
    await tx.update(s.usersTable).set({role:"sub_admin"}).where(eq(s.usersTable.id,user.id));
    assert.equal((await getUserOwnedCourseSlugs(user.id,tx)).has(staff.slug),true);
    throw rollback;
  });}catch(e){if(e!==rollback)throw e;}
});
