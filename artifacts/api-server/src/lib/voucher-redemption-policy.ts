import { db } from "@workspace/db";
import { commerceSettingsTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
const key=(courseId:number)=>`voucher_redemption:${courseId}`;
export async function lockVoucherPolicy(tx:Tx,courseId:number){
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${key(courseId)}))`);
}
export async function voucherRedemptionEnabled(courseId:number,reader:Tx|typeof db=db){
  const [row]=await reader.select().from(commerceSettingsTable).where(eq(commerceSettingsTable.key,key(courseId)));
  return row?.value.enabled !== false;
}
export async function setVoucherRedemption(tx:Tx,courseId:number,enabled:boolean){
  await lockVoucherPolicy(tx,courseId);
  await tx.insert(commerceSettingsTable).values({key:key(courseId),value:{enabled,discountTwd:0}})
    .onConflictDoUpdate({target:commerceSettingsTable.key,set:{value:{enabled,discountTwd:0},updatedAt:new Date()}});
}
