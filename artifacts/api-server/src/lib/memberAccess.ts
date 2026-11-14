import type { Request, Response } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { getUserEnrolledCourseSlugs } from "./courseAccess";

/**
 * Registration is free, so "logged in" no longer means "paid". A paid member is staff,
 * someone holding any course, or someone on a legacy tier from before per-course enrollment.
 */
export function isPaidMemberFrom(input: { role: string; courseTier: string; enrolledCourses: number }): boolean {
  if (input.role === "admin" || input.role === "sub_admin") return true;
  if (input.enrolledCourses > 0) return true;
  return input.courseTier === "starter" || input.courseTier === "full";
}

export async function isPaidMember(userId: number): Promise<boolean> {
  const [user] = await db
    .select({ role: usersTable.role, courseTier: usersTable.courseTier })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);
  if (!user) return false;
  const enrolled = await getUserEnrolledCourseSlugs(userId);
  return isPaidMemberFrom({ role: user.role, courseTier: user.courseTier, enrolledCourses: enrolled.size });
}

export const MEMBERS_ONLY_CODE = "MEMBERS_ONLY";

/**
 * For features that belong to people who bought a course: paid downloads, posting in the
 * community, publishing to the shared pools. Answers 401/403 itself and returns null, or
 * returns the user id.
 */
export async function requirePaidMember(req: Request, res: Response): Promise<number | null> {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return null;
  }
  if (!(await isPaidMember(userId))) {
    res.status(403).json({ message: "這項功能開放給已購課學員，購買任一課程後即可使用。", code: MEMBERS_ONLY_CODE });
    return null;
  }
  return userId;
}
