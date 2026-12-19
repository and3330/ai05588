import type { Request, Response, NextFunction } from "express";
import { eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { CohortCheckoutError } from "./cohortCommerce";

export const canManageCourseOperations = (role: unknown) => role === "admin" || role === "sub_admin";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function requireCourseOperator(tx: Tx | typeof db, actorId: number) {
  const [actor] = await tx.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, actorId));
  if (!canManageCourseOperations(actor?.role)) throw new CohortCheckoutError("需要管理員或子管理員權限", 403);
  return actor!.role;
}

/** Narrow teaching-operations permission; never reuse for catalog, lesson or price writes. */
export async function requireCourseOperations(req: Request, res: Response, next: NextFunction) {
  if (!req.session?.userId) { res.status(401).json({ message: "請先登入" }); return; }
  try {
    res.locals.courseOperatorRole = await requireCourseOperator(db, req.session.userId);
    next();
  } catch (error) {
    if (error instanceof CohortCheckoutError) { res.status(error.status).json({ message: error.message }); return; }
    next(error);
  }
}

export function assertUnchangedCohortPricing(body: Record<string, unknown>, current: {
  courseId: number; deliveryMode: string; newStudentPriceTwd: number; alumniPriceTwd: number;
}) {
  for (const [key, expected] of [
    ["priceTwd", current.newStudentPriceTwd], ["newStudentPriceTwd", current.newStudentPriceTwd],
    ["alumniPriceTwd", current.alumniPriceTwd], ["courseId", current.courseId], ["deliveryMode", current.deliveryMode],
  ] as const) {
    if (body[key] !== undefined && body[key] !== expected) {
      throw new CohortCheckoutError("子管理員不可變更梯次價格、課程或授課方式；請由管理員設定", 403);
    }
  }
}
