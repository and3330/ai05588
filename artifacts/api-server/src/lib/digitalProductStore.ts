import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import {
  digitalProductsTable as products, digitalProductFilesTable as files,
  digitalProductEmailTemplatesTable as templates, digitalPurchasesTable as purchases,
  digitalDownloadLogsTable as downloadLogs, notificationEmailsTable as notifications, usersTable,
} from "@workspace/db/schema";
import { enqueueNotification } from "./notificationOutbox";
import { cancelDigitalReferralOnRefund, type CoreUser, type DigitalStore, type DigitalTx, type RefundCommissionResult } from "./digitalProductCore";
import { recordDigitalFinanceSale, refundDigitalFinanceSale } from "./digitalProductFinance";
import { digitalRefundLedger, digitalReferralTx, lookupTrackedReferralCode } from "./digitalProductReferral";
import { DIGITAL_SUPPORT_EMAIL, enabledLangs, type DigitalLang } from "./digitalProductPolicy";
import { notifyDigitalPurchase } from "./slack";
import { isStaffBonusProduct, readStaffBonusGrant, STAFF_BONUS_PRODUCTS, withStaffBonusDownloads } from "./digitalProductCourseBonus";

/**
 * Database side of digital products. Reads and writes only the digital_* tables, plus
 * `users` (to bind or create the buyer's account) and the notification outbox. The one
 * line a paid sale adds to the shared sales ledger goes through digitalProductFinance.ts,
 * and the referral commission of a sale through digitalProductReferral.ts.
 * It never writes courses, products, product_plans, access levels or enrollments.
 */
type Executor = Pick<typeof db, "select" | "insert" | "update" | "delete">;

const userColumns = { id: usersTable.id, name: usersTable.name, email: usersTable.email, isActive: usersTable.isActive };

/** Emails are stored as typed, so every lookup compares lower-case. Oldest account wins on a tie. */
async function findUserByEmail(executor: Executor, email: string): Promise<CoreUser | null> {
  const [user] = await executor.select(userColumns).from(usersTable)
    .where(sql`lower(${usersTable.email}) = ${email.trim().toLowerCase()}`).orderBy(asc(usersTable.id)).limit(1);
  return user ?? null;
}

async function hasPaidPurchase(executor: Executor, userId: number, productId: number, lang: DigitalLang) {
  const [row] = await executor.select({ id: purchases.id }).from(purchases)
    .where(and(eq(purchases.userId, userId), eq(purchases.productId, productId), eq(purchases.lang, lang), eq(purchases.status, "paid")))
    .limit(1);
  return Boolean(row);
}

export function mailFrom(): string {
  return process.env.RESEND_FROM_EMAIL || "AI大學|AI University <onboarding@resend.dev>";
}

export const digitalStore: DigitalStore = {
  notifyPaidPurchase: async notice => {
    // After the payment has committed: Taiwan invoice or HK invoice, by where the money was collected.
    void (await import("./digitalProductInvoice")).invoiceDigitalSale(notice);
    await notifyDigitalPurchase(notice);
  },
  transaction: fn => db.transaction(async tx => {
    const scoped: DigitalTx = {
      async lockPurchase(id) {
        const [row] = await tx.select().from(purchases).where(eq(purchases.id, id)).for("update");
        return row ?? null;
      },
      findUserByEmail: email => findUserByEmail(tx, email),
      async createUser(input) {
        const { generateUniqueReferralCode } = await import("../routes/referral");
        const referralCode = await generateUniqueReferralCode();
        // A plain member account: no credits, no course tier, no enrollment.
        const [created] = await tx.insert(usersTable).values({
          name: input.name, email: input.email, passwordHash: input.passwordHash,
          role: "student", credits: 0, referralCode, isActive: true,
        }).onConflictDoNothing({ target: usersTable.email }).returning(userColumns);
        if (created) return created;
        const existing = await findUserByEmail(tx, input.email);
        if (!existing) throw new Error("Buyer account could not be created");
        return existing;
      },
      async activateUser(userId) {
        await tx.update(usersTable).set({ isActive: true }).where(eq(usersTable.id, userId));
      },
      hasPaidPurchase: (userId, productId, lang) => hasPaidPurchase(tx, userId, productId, lang),
      async markPaid(id, input) {
        await tx.update(purchases).set({
          status: "paid", userId: input.userId, accountExisting: input.accountExisting, paidAt: input.paidAt,
          buyerPasswordHash: null, updatedAt: input.paidAt,
        }).where(and(eq(purchases.id, id), eq(purchases.status, "pending")));
      },
      async markDuplicate(id, input) {
        await tx.update(purchases).set({
          status: "duplicate", userId: input.userId, accountExisting: input.accountExisting, paidAt: input.paidAt,
          buyerPasswordHash: null, updatedAt: input.paidAt,
        }).where(and(eq(purchases.id, id), eq(purchases.status, "pending")));
      },
      async getProduct(id) {
        const [row] = await tx.select().from(products).where(eq(products.id, id)).limit(1);
        return row ?? null;
      },
      async getEmailTemplate(productId, lang) {
        const [row] = await tx.select({ subject: templates.subject, body: templates.body }).from(templates)
          .where(and(eq(templates.productId, productId), eq(templates.lang, lang))).limit(1);
        return row ?? null;
      },
      enqueueEmail: input => enqueueNotification(tx, {
        eventKey: input.eventKey, kind: "digital_product", reference: input.reference, userId: input.userId,
        payload: { from: mailFrom(), to: input.to, subject: input.subject, html: input.html, replyTo: DIGITAL_SUPPORT_EMAIL },
      }),
      async setEmailQueued(id, notificationId, at) {
        await tx.update(purchases).set({ emailNotificationId: notificationId, emailQueuedAt: at }).where(eq(purchases.id, id));
      },
      recordFinanceSale: sale => recordDigitalFinanceSale(tx, sale),
      // The referral ledger, on this same transaction.
      ...digitalReferralTx(tx),
    };
    return fn(scoped);
  }),
  async findProductBySlug(slug) {
    const [row] = await db.select().from(products).where(eq(products.slug, slug)).limit(1);
    return row ?? null;
  },
  findUserByEmail: email => findUserByEmail(db, email),
  lookupTrackedReferral: email => lookupTrackedReferralCode(db, email),
  hasPaidPurchase: (userId, productId, lang) => hasPaidPurchase(db, userId, productId, lang),
  async createPendingPurchase(input) {
    const [row] = await db.insert(purchases).values({ ...input, currency: input.currency ?? "USD", status: "pending" }).returning();
    return row;
  },
  async attachGatewayPayment(purchaseId, gatewayPaymentId) {
    await db.update(purchases).set({ gatewayPaymentId, updatedAt: new Date() })
      .where(and(eq(purchases.id, purchaseId), eq(purchases.status, "pending")));
  },
  async findPurchaseByGatewayPayment(gateway, gatewayPaymentId) {
    const [row] = await db.select().from(purchases)
      .where(and(eq(purchases.gateway, gateway), eq(purchases.gatewayPaymentId, gatewayPaymentId))).limit(1);
    return row ?? null;
  },
  async findPurchaseByOrderNo(orderNo) {
    const [row] = await db.select().from(purchases).where(eq(purchases.orderNo, orderNo)).limit(1);
    return row ?? null;
  },
  async findFile(fileId) {
    const [row] = await db.select().from(files).where(eq(files.id, fileId)).limit(1);
    return row ?? null;
  },
  async findPaidPurchase(userId, productId, lang) {
    const [row] = await db.select().from(purchases)
      .where(and(eq(purchases.userId, userId), eq(purchases.productId, productId), eq(purchases.lang, lang), eq(purchases.status, "paid")))
      .limit(1);
    return row ?? null;
  },
  async findCourseDownloadGrant(userId, productId) {
    const [product] = await db.select({ slug: products.slug }).from(products).where(eq(products.id, productId)).limit(1);
    if (!product || !isStaffBonusProduct(product.slug)) return null;
    return readStaffBonusGrant(db, userId);
  },
  async logDownload(input) {
    await db.insert(downloadLogs).values(input);
  },
};

// ---------- Member area ----------

async function listDownloadOwnership(userId: number) {
  const owned = await db.select({
    purchaseId: purchases.id, orderNo: purchases.orderNo, productId: purchases.productId, lang: purchases.lang,
    productName: purchases.productName, paidAt: purchases.paidAt,
  }).from(purchases).where(and(eq(purchases.userId, userId), eq(purchases.status, "paid"))).orderBy(desc(purchases.paidAt));
  const grant = await readStaffBonusGrant(db, userId);
  const bonusProducts = grant
    ? await db.select().from(products).where(inArray(products.slug, [...STAFF_BONUS_PRODUCTS]))
    : [];
  return withStaffBonusDownloads(owned, bonusProducts, grant);
}

export async function listMyDownloads(userId: number) {
  const owned = await listDownloadOwnership(userId);
  if (owned.length === 0) return [];
  const rows = await db.select({
    id: files.id, productId: files.productId, lang: files.lang, displayName: files.displayName,
    fileName: files.fileName, sizeBytes: files.sizeBytes,
  }).from(files).where(inArray(files.productId, [...new Set(owned.map(o => o.productId))]))
    .orderBy(asc(files.sortOrder), asc(files.id));
  // Only the files of the language edition that was bought.
  return owned.map(o => ({
    orderNo: o.orderNo, lang: o.lang, productName: o.productName, paidAt: o.paidAt,
    source: o.source ?? "purchase", grantedAt: o.grantedAt ?? null, courseTitle: o.courseTitle ?? null,
    files: rows.filter(f => f.productId === o.productId && f.lang === o.lang)
      .map(f => ({ id: f.id, displayName: f.displayName, fileName: f.fileName, sizeBytes: f.sizeBytes })),
  }));
}

export async function countMyDownloads(userId: number) {
  return (await listDownloadOwnership(userId)).length;
}

// ---------- Admin ----------

export async function adminListProducts() {
  const rows = await db.select().from(products).orderBy(asc(products.sortOrder), asc(products.id));
  const sold = await db.select({ productId: purchases.productId, count: sql<number>`count(*)::int` })
    .from(purchases).where(eq(purchases.status, "paid")).groupBy(purchases.productId);
  const fileCounts = await db.select({ productId: files.productId, lang: files.lang, count: sql<number>`count(*)::int` })
    .from(files).groupBy(files.productId, files.lang);
  return rows.map(p => ({
    ...p,
    soldCount: sold.find(s => s.productId === p.id)?.count ?? 0,
    fileCounts: {
      zh: fileCounts.find(f => f.productId === p.id && f.lang === "zh")?.count ?? 0,
      en: fileCounts.find(f => f.productId === p.id && f.lang === "en")?.count ?? 0,
    },
  }));
}

export async function adminGetProduct(id: number) {
  const [product] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!product) return null;
  const productFiles = await db.select({
    id: files.id, lang: files.lang, displayName: files.displayName, fileName: files.fileName,
    sizeBytes: files.sizeBytes, contentType: files.contentType, sortOrder: files.sortOrder, createdAt: files.createdAt,
  }).from(files).where(eq(files.productId, id)).orderBy(asc(files.sortOrder), asc(files.id));
  const productTemplates = await db.select({ lang: templates.lang, subject: templates.subject, body: templates.body })
    .from(templates).where(eq(templates.productId, id));
  return { product, files: productFiles, templates: productTemplates };
}

export type ProductInput = {
  slug: string; name: string; nameEn: string | null; priceUsdCents: number;
  priceTwd?: number | null;
  langZhEnabled: boolean; langEnEnabled: boolean; sortOrder: number;
};

/** Inserts one row into digital_products and nothing else. */
export async function adminCreateProduct(input: ProductInput) {
  const [row] = await db.insert(products).values({ ...input, currency: "USD", status: "draft" }).returning();
  return row;
}

export async function adminUpdateProduct(id: number, input: ProductInput) {
  const [row] = await db.update(products).set({ ...input, updatedAt: new Date() }).where(eq(products.id, id)).returning();
  return row ?? null;
}

/** Languages that are switched on but have no file yet. A product cannot go on sale like that. */
export async function langsMissingFiles(product: { id: number; langZhEnabled: boolean; langEnEnabled: boolean }) {
  const present = await db.selectDistinct({ lang: files.lang }).from(files).where(eq(files.productId, product.id));
  return enabledLangs(product).filter(lang => !present.some(p => p.lang === lang));
}

export async function adminSetStatus(id: number, status: "draft" | "active" | "archived") {
  const [row] = await db.update(products).set({ status, updatedAt: new Date() }).where(eq(products.id, id)).returning();
  return row ?? null;
}

export async function adminSaveTemplate(productId: number, lang: DigitalLang, subject: string, body: string) {
  await db.insert(templates).values({ productId, lang, subject, body })
    .onConflictDoUpdate({ target: [templates.productId, templates.lang], set: { subject, body, updatedAt: new Date() } });
}

export async function adminGetTemplate(productId: number, lang: DigitalLang) {
  const [row] = await db.select({ subject: templates.subject, body: templates.body }).from(templates)
    .where(and(eq(templates.productId, productId), eq(templates.lang, lang))).limit(1);
  return row ?? null;
}

export async function adminAddFile(input: {
  productId: number; lang: DigitalLang; displayName: string; storagePath: string;
  fileName: string; sizeBytes: number; contentType: string;
  /** Position among the files of that product and language. Left out, the file goes last. */
  sortOrder?: number;
}) {
  if (input.sortOrder !== undefined) {
    const [placed] = await db.insert(files).values({ ...input, sortOrder: input.sortOrder }).returning();
    return placed;
  }
  const [last] = await db.select({ max: sql<number>`coalesce(max(${files.sortOrder}), 0)::int` }).from(files)
    .where(and(eq(files.productId, input.productId), eq(files.lang, input.lang)));
  const [row] = await db.insert(files).values({ ...input, sortOrder: (last?.max ?? 0) + 1 }).returning();
  return row;
}

/** Changes the position of one file and nothing else on that row. For the server-side import script. */
export async function adminSetFileSortOrder(fileId: number, sortOrder: number) {
  const [row] = await db.update(files).set({ sortOrder }).where(eq(files.id, fileId)).returning({ id: files.id });
  return Boolean(row);
}

/** Every file row of one product including its storage path. For the server-side import script's read-back; not sent to a browser. */
export async function adminListFileRows(productId: number) {
  return db.select().from(files).where(eq(files.productId, productId)).orderBy(asc(files.lang), asc(files.sortOrder), asc(files.id));
}

export async function adminFindFile(fileId: number) {
  const [row] = await db.select().from(files).where(eq(files.id, fileId)).limit(1);
  return row ?? null;
}

export async function adminDeleteFile(fileId: number) {
  const [row] = await db.delete(files).where(eq(files.id, fileId)).returning();
  return row ?? null;
}

/** `orderedIds` must be exactly the files of that product and language. */
export async function adminReorderFiles(productId: number, lang: DigitalLang, orderedIds: number[]) {
  return db.transaction(async tx => {
    const current = await tx.select({ id: files.id }).from(files).where(and(eq(files.productId, productId), eq(files.lang, lang)));
    const known = new Set(current.map(f => f.id));
    if (orderedIds.length !== known.size || new Set(orderedIds).size !== known.size || orderedIds.some(id => !known.has(id))) return false;
    for (const [index, id] of orderedIds.entries()) {
      await tx.update(files).set({ sortOrder: index + 1 }).where(eq(files.id, id));
    }
    return true;
  });
}

export async function adminListPurchases(productId: number) {
  return db.select({
    id: purchases.id, orderNo: purchases.orderNo, lang: purchases.lang, status: purchases.status,
    priceUsdCents: purchases.priceUsdCents, priceTwd: purchases.priceTwd, currency: purchases.currency, gateway: purchases.gateway, buyerName: purchases.buyerName,
    buyerEmail: purchases.buyerEmail, userId: purchases.userId, accountExisting: purchases.accountExisting,
    paidAt: purchases.paidAt, refundedAt: purchases.refundedAt, createdAt: purchases.createdAt,
    emailQueuedAt: purchases.emailQueuedAt, emailStatus: notifications.status, emailSentAt: notifications.sentAt,
  }).from(purchases).leftJoin(notifications, eq(notifications.id, purchases.emailNotificationId))
    .where(and(eq(purchases.productId, productId), sql`${purchases.status} <> 'pending'`))
    .orderBy(desc(purchases.paidAt)).limit(500);
}

export type MarkRefundedResult = { refunded: false } | { refunded: true; orderNo: string; commission: RefundCommissionResult };

/**
 * Bookkeeping only: marks the order refunded, ends the download right and flips the sale's
 * line in the ledger so the finance reports stop counting it. It moves no money.
 *
 * In the same transaction the order's referral commission is cancelled while it is still
 * pending. One that was already confirmed (paid into the referrer's balance) is left alone
 * and reported back, never deducted automatically.
 */
export async function adminMarkRefunded(purchaseId: number): Promise<MarkRefundedResult> {
  const now = new Date();
  return db.transaction(async tx => {
    const [row] = await tx.update(purchases).set({ status: "refunded", refundedAt: now, updatedAt: now })
      .where(and(eq(purchases.id, purchaseId), inArray(purchases.status, ["paid", "duplicate"])))
      .returning({ id: purchases.id, orderNo: purchases.orderNo, gateway: purchases.gateway, gatewayPaymentId: purchases.gatewayPaymentId });
    if (!row) return { refunded: false as const };
    if (row.gatewayPaymentId) await refundDigitalFinanceSale(tx, { gateway: row.gateway, gatewayPaymentId: row.gatewayPaymentId, at: now });
    const commission = await cancelDigitalReferralOnRefund(digitalRefundLedger(tx), row.id);
    return { refunded: true as const, orderNo: row.orderNo, commission };
  });
}

export async function findAdminEmail(userId: number) {
  const [row] = await db.select({ email: usersTable.email, name: usersTable.name, role: usersTable.role })
    .from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  return row ?? null;
}
