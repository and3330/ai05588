import { Router, type Request, type Response, type NextFunction, type IRouter } from "express";
import { db, pool } from "@workspace/db";
import { usersTable, referralCommissionsTable, referralWithdrawalsTable, referralRewardsTable, creditTransactionsTable, referralTrackingTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";

const router: IRouter = Router();

const SITE_DOMAIN = "noncodingai.com";
const LANDING_PATH = "/";
const MIN_WITHDRAW = 500;
const WITHDRAW_FEE = 30;
const COMMISSION_RATE = 0.1;
const REFERRER_POINTS = 200;
const REFEREE_POINTS = 200;

const REFERRAL_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const REFERRAL_CODE_LENGTH = 8;

function generateReferralCode(): string {
  let code = "";
  for (let i = 0; i < REFERRAL_CODE_LENGTH; i++) {
    code += REFERRAL_CODE_CHARS[Math.floor(Math.random() * REFERRAL_CODE_CHARS.length)];
  }
  return code;
}

export async function ensureReferralCode(userId: number): Promise<string> {
  const [user] = await db.select({ referralCode: usersTable.referralCode }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (user?.referralCode) return user.referralCode;

  let code: string;
  let exists = true;
  do {
    code = generateReferralCode();
    const existing = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.referralCode, code)).limit(1);
    exists = existing.length > 0;
  } while (exists);

  await db.update(usersTable).set({ referralCode: code }).where(eq(usersTable.id, userId));
  return code;
}

export async function generateUniqueReferralCode(): Promise<string> {
  let code: string;
  let exists = true;
  do {
    code = generateReferralCode();
    const existing = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.referralCode, code)).limit(1);
    exists = existing.length > 0;
  } while (exists);
  return code;
}

async function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    res.status(401).json({ error: "未登入" });
    return;
  }
  next();
}

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    res.status(401).json({ error: "未登入" });
    return;
  }
  const [user] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, req.session.userId)).limit(1);
  if (!user || user.role !== "admin") {
    res.status(403).json({ error: "權限不足" });
    return;
  }
  next();
}

router.get("/referral/my", requireAuth, async (req: Request, res: Response) => {
  const userId = req.session.userId!;
  try {
    const code = await ensureReferralCode(userId);
    const [user] = await db.select({ referralBalance: usersTable.referralBalance }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);

    const directFriendsResult = await pool.query(
      "SELECT COUNT(*) as count FROM users WHERE referred_by = $1",
      [userId],
    );
    const directCount = parseInt(directFriendsResult.rows[0]?.count || "0");

    const totalCommResult = await pool.query(
      "SELECT COALESCE(SUM(commission_amount), 0) as total FROM referral_commissions WHERE referrer_id = $1 AND status <> 'cancelled'",
      [userId],
    );
    const totalCommission = parseInt(totalCommResult.rows[0]?.total || "0");

    const unpaidResult = await pool.query(
      "SELECT COALESCE(SUM(commission_amount), 0) as total FROM referral_commissions WHERE referrer_id = $1 AND status = 'pending'",
      [userId],
    );
    const unpaidBonus = parseInt(unpaidResult.rows[0]?.total || "0");

    res.json({
      referralCode: code,
      referralLink: `https://${SITE_DOMAIN}${LANDING_PATH}?ref=${code}`,
      balance: user?.referralBalance || 0,
      unpaidBonus,
      totalCommission,
      directFriends: directCount,
    });
  } catch (err) {
    console.error("推薦資訊錯誤:", err);
    res.status(500).json({ error: "取得推薦資訊失敗" });
  }
});

router.get("/referral/validate/:code", async (req: Request, res: Response) => {
  try {
    const { code } = req.params;
    const [referrer] = await db
      .select({ id: usersTable.id, name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.referralCode, String(code).toUpperCase().trim()))
      .limit(1);
    if (!referrer) {
      res.json({ valid: false });
      return;
    }
    res.json({ valid: true, referrerName: referrer.name });
  } catch (err) {
    res.status(500).json({ error: "驗證失敗" });
  }
});

router.get("/referral/friends", requireAuth, async (req: Request, res: Response) => {
  const userId = req.session.userId!;
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.created_at
       FROM users u
       WHERE u.referred_by = $1
       ORDER BY u.created_at DESC`,
      [userId],
    );

    const friends = result.rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      email: r.email ? r.email.replace(/(.{2}).*(@.*)/, "$1***$2") : "",
      joinDate: r.created_at ? new Date(r.created_at).toISOString().split("T")[0] : "",
    }));

    res.json(friends);
  } catch (err) {
    console.error("好友列表錯誤:", err);
    res.status(500).json({ error: "取得好友列表失敗" });
  }
});

router.get("/referral/commissions", requireAuth, async (req: Request, res: Response) => {
  const userId = req.session.userId!;
  try {
    const { status, page = "1", limit = "20" } = req.query;
    const offset = (parseInt(page as string) - 1) * parseInt(limit as string);

    let query = `
      SELECT rc.*, u.name as referee_name
      FROM referral_commissions rc
      LEFT JOIN users u ON u.id = rc.referee_id
      WHERE rc.referrer_id = $1
    `;
    const params: any[] = [userId];

    if (status && status !== "全部") {
      query += ` AND rc.status = $${params.length + 1}`;
      params.push(status === "已確認" ? "confirmed" : status === "已撥款" ? "paid" : "pending");
    }

    query += ` ORDER BY rc.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(parseInt(limit as string), offset);

    const result = await pool.query(query, params);
    const countResult = await pool.query(
      "SELECT COUNT(*) FROM referral_commissions WHERE referrer_id = $1",
      [userId],
    );

    res.json({
      commissions: result.rows,
      total: parseInt(countResult.rows[0]?.count || "0"),
      page: parseInt(page as string),
    });
  } catch (err) {
    console.error("佣金記錄錯誤:", err);
    res.status(500).json({ error: "取得佣金記錄失敗" });
  }
});

router.get("/referral/withdrawals", requireAuth, async (req: Request, res: Response) => {
  const userId = req.session.userId!;
  try {
    const result = await pool.query(
      "SELECT * FROM referral_withdrawals WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50",
      [userId],
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: "取得提現記錄失敗" });
  }
});

router.post("/referral/withdraw", requireAuth, async (req: Request, res: Response) => {
  const userId = req.session.userId!;
  try {
    const { amount, bankName, bankAccount } = req.body;

    if (!amount || amount < MIN_WITHDRAW) {
      res.status(400).json({ error: `最低提現金額為 ${MIN_WITHDRAW} 元` });
      return;
    }

    if (!bankName || !bankAccount) {
      res.status(400).json({ error: "請填寫銀行資訊" });
      return;
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const deducted = await client.query(
        `UPDATE users SET referral_balance = COALESCE(referral_balance, 0) - $1
         WHERE id = $2 AND COALESCE(referral_balance, 0) >= $1
         RETURNING referral_balance`,
        [amount, userId],
      );

      if (deducted.rows.length === 0) {
        await client.query("ROLLBACK");
        res.status(400).json({ error: "餘額不足" });
        return;
      }

      const result = await client.query(
        `INSERT INTO referral_withdrawals (user_id, amount, fee, bank_name, bank_account, status)
         VALUES ($1, $2, $3, $4, $5, 'pending')
         RETURNING *`,
        [userId, amount, WITHDRAW_FEE, bankName, bankAccount],
      );

      await client.query("COMMIT");
      res.json({ success: true, withdrawal: result.rows[0] });
    } catch (innerErr) {
      await client.query("ROLLBACK");
      throw innerErr;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("提現申請錯誤:", err);
    res.status(500).json({ error: "提現申請失敗" });
  }
});

router.get("/admin/referral/withdrawals", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT rw.*, u.name as user_name, u.email as user_email
      FROM referral_withdrawals rw
      LEFT JOIN users u ON u.id = rw.user_id
      ORDER BY rw.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: "查詢失敗" });
  }
});

router.patch("/admin/referral/withdrawals/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, adminNote } = req.body;

    if (!["approved", "rejected"].includes(status)) {
      res.status(400).json({ error: "無效狀態" });
      return;
    }

    const result = await pool.query(
      `UPDATE referral_withdrawals 
       SET status = $1, admin_note = $2, processed_at = NOW()
       WHERE id = $3 AND status = 'pending'
       RETURNING *, user_id`,
      [status, adminNote || null, id],
    );

    if (result.rows.length === 0) {
      res.status(400).json({ error: "申請不存在或已處理" });
      return;
    }

    if (status === "rejected") {
      const withdrawal = result.rows[0];
      await pool.query(
        `UPDATE users SET referral_balance = COALESCE(referral_balance, 0) + $1 WHERE id = $2`,
        [withdrawal.amount, withdrawal.user_id],
      );
    }

    res.json({ success: true });
  } catch (err) {
    console.error("審核提現錯誤:", err);
    res.status(500).json({ error: "審核失敗" });
  }
});

router.get("/admin/referral/commissions", requireAdmin, async (req: Request, res: Response) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const params: (string | number)[] = [];
    const conds: string[] = [];

    if (status && ["pending", "confirmed", "cancelled"].includes(status)) {
      params.push(status);
      conds.push(`rc.status = $${params.length}`);
    }
    if (search) {
      const esc = search.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
      params.push(`%${esc}%`);
      const i = params.length;
      conds.push(`(referrer.name ILIKE $${i} ESCAPE '\\' OR referrer.email ILIKE $${i} ESCAPE '\\' OR referee.name ILIKE $${i} ESCAPE '\\' OR referee.email ILIKE $${i} ESCAPE '\\')`);
    }
    const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";

    const result = await pool.query(
      `SELECT rc.*,
              referrer.name AS referrer_name, referrer.email AS referrer_email,
              referee.name  AS referee_name,  referee.email  AS referee_email
       FROM referral_commissions rc
       LEFT JOIN users referrer ON referrer.id = rc.referrer_id
       LEFT JOIN users referee  ON referee.id  = rc.referee_id
       ${where}
       ORDER BY rc.created_at DESC
       LIMIT 500`,
      params,
    );
    res.json(result.rows);
  } catch (err) {
    console.error("查詢分潤明細錯誤:", err);
    res.status(500).json({ error: "查詢失敗" });
  }
});

router.get("/admin/referral/stats", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const totalReferrers = await pool.query("SELECT COUNT(DISTINCT referrer_id) as count FROM referral_commissions");
    const totalReferrals = await pool.query("SELECT COUNT(*) as count FROM users WHERE referred_by IS NOT NULL");
    const totalCommissions = await pool.query("SELECT COALESCE(SUM(commission_amount), 0) as total FROM referral_commissions WHERE status <> 'cancelled'");
    const pendingWithdrawals = await pool.query("SELECT COUNT(*) as count, COALESCE(SUM(amount), 0) as total FROM referral_withdrawals WHERE status = 'pending'");

    res.json({
      totalReferrers: parseInt(totalReferrers.rows[0]?.count || "0"),
      totalReferrals: parseInt(totalReferrals.rows[0]?.count || "0"),
      totalCommissions: parseInt(totalCommissions.rows[0]?.total || "0"),
      pendingWithdrawalsCount: parseInt(pendingWithdrawals.rows[0]?.count || "0"),
      pendingWithdrawalsAmount: parseInt(pendingWithdrawals.rows[0]?.total || "0"),
    });
  } catch (err) {
    res.status(500).json({ error: "查詢失敗" });
  }
});

router.post("/referral/track", async (req: Request, res: Response) => {
  try {
    const { email, referralCode, source } = req.body as {
      email?: string;
      referralCode?: string;
      source?: string;
    };

    if (!email || !referralCode) {
      res.status(400).json({ error: "缺少 email 或推薦碼" });
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      res.status(400).json({ error: "無效的 Email 格式" });
      return;
    }

    const normalizedEmail = email.toLowerCase().trim();
    const normalizedCode = referralCode.toUpperCase().trim();

    const [referrer] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.referralCode, normalizedCode))
      .limit(1);

    if (!referrer) {
      res.json({ success: false, message: "推薦碼無效" });
      return;
    }

    await pool.query(
      `INSERT INTO referral_tracking (email, referral_code, source, created_at, updated_at)
       VALUES ($1, $2, $3, NOW(), NOW())
       ON CONFLICT (email) DO UPDATE SET referral_code = $2, source = $3, updated_at = NOW()`,
      [normalizedEmail, normalizedCode, source || "unknown"],
    );

    res.json({ success: true });
  } catch (err) {
    console.error("推薦碼追蹤失敗:", err);
    res.status(500).json({ error: "追蹤失敗" });
  }
});

router.get("/admin/referral/tracking", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT rt.*, u.name as referrer_name
       FROM referral_tracking rt
       LEFT JOIN users u ON u.referral_code = rt.referral_code
       ORDER BY rt.updated_at DESC
       LIMIT 200`,
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: "查詢失敗" });
  }
});

router.get("/referral/lookup/:email", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { email } = req.params;
    const result = await pool.query(
      "SELECT * FROM referral_tracking WHERE email = $1 LIMIT 1",
      [String(email).toLowerCase().trim()],
    );
    if (result.rows.length === 0) {
      res.json({ found: false });
      return;
    }
    const row = result.rows[0];
    const [referrer] = await db
      .select({ id: usersTable.id, name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.referralCode, row.referral_code))
      .limit(1);
    res.json({
      found: true,
      email: row.email,
      referralCode: row.referral_code,
      source: row.source,
      referrerName: referrer?.name || null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  } catch (err) {
    res.status(500).json({ error: "查詢失敗" });
  }
});

export async function lookupReferralByEmail(email: string): Promise<string | null> {
  try {
    const result = await pool.query(
      "SELECT referral_code FROM referral_tracking WHERE email = $1 LIMIT 1",
      [email.toLowerCase().trim()],
    );
    return result.rows[0]?.referral_code || null;
  } catch (err) {
    console.error("推薦碼 email 查詢失敗:", err);
    return null;
  }
}

export async function processReferralCommission(
  buyerUserId: number,
  orderAmount: number,
  orderType: string,
  orderId?: number,
  description?: string,
) {
  try {
    const [buyer] = await db
      .select({ referredBy: usersTable.referredBy, name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.id, buyerUserId))
      .limit(1);

    if (!buyer?.referredBy || orderAmount <= 0) return;

    const commissionAmount = Math.floor(orderAmount * COMMISSION_RATE);
    if (commissionAmount <= 0) return;

    if (orderId) {
      const existing = await pool.query(
        "SELECT id FROM referral_commissions WHERE referee_id = $1 AND order_type = $2 AND order_id = $3 LIMIT 1",
        [buyerUserId, orderType, orderId],
      );
      if (existing.rows.length > 0) {
        console.log(`推薦佣金已存在，跳過（referee=${buyerUserId}, type=${orderType}, order=${orderId}）`);
        return;
      }
    }

    await db.insert(referralCommissionsTable).values({
      referrerId: buyer.referredBy,
      refereeId: buyerUserId,
      orderType,
      orderId: orderId || null,
      orderAmount,
      commissionAmount,
      description: description || `${buyer.name} ${orderType === "course_purchase" ? "購買課程" : "儲值積分"} NT$${orderAmount} 佣金 10%`,
      status: "pending",
    });

    console.log(`推薦佣金（待確認）：推薦人 ${buyer.referredBy} 將獲得 ${commissionAmount} 元（訂單 ${orderAmount}，7天後確認）`);
  } catch (err) {
    console.error("推薦佣金處理失敗（不影響交易）:", err);
  }
}

export async function confirmPendingCommissions() {
  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const result = await client.query(
        `UPDATE referral_commissions 
         SET status = 'confirmed', confirmed_at = NOW()
         WHERE status = 'pending' AND created_at <= $1
         RETURNING referrer_id, commission_amount`,
        [sevenDaysAgo],
      );

      for (const row of result.rows) {
        await client.query(
          `UPDATE users SET referral_balance = COALESCE(referral_balance, 0) + $1 WHERE id = $2`,
          [row.commission_amount, row.referrer_id],
        );
      }

      await client.query("COMMIT");

      if (result.rows.length > 0) {
        console.log(`已確認 ${result.rows.length} 筆佣金`);
      }
    } catch (innerErr) {
      await client.query("ROLLBACK");
      throw innerErr;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("確認佣金失敗:", err);
  }
}

export async function processReferralReward(
  referrerId: number,
  newUserId: number,
) {
  try {
    await db.insert(referralRewardsTable).values({
      referrerId,
      refereeId: newUserId,
      referrerPoints: REFERRER_POINTS,
      refereePoints: REFEREE_POINTS,
    });

    await db
      .update(usersTable)
      .set({ credits: sql`${usersTable.credits} + ${REFERRER_POINTS}` })
      .where(eq(usersTable.id, referrerId));

    await db.insert(creditTransactionsTable).values({
      userId: referrerId,
      type: "earning",
      amount: REFERRER_POINTS,
      description: "好友推薦獎勵",
    });

    await db
      .update(usersTable)
      .set({ credits: sql`${usersTable.credits} + ${REFEREE_POINTS}` })
      .where(eq(usersTable.id, newUserId));

    await db.insert(creditTransactionsTable).values({
      userId: newUserId,
      type: "earning",
      amount: REFEREE_POINTS,
      description: "使用推薦碼加入獎勵",
    });

    console.log(`推薦獎勵：推薦人 ${referrerId} +${REFERRER_POINTS}積分，新用戶 ${newUserId} +${REFEREE_POINTS}積分`);
  } catch (err) {
    console.error("推薦獎勵發放失敗（不影響註冊）:", err);
  }
}

export default router;
