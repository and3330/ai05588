import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { db } from "@workspace/db";
import { revokeUserSessions } from "../lib/revoke-sessions";
import { usersTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";
import { generateUniqueReferralCode } from "./referral";
import { signupLimiter } from "../lib/signupLimit";
import { sendPasswordResetEmail } from "../lib/email";
import { getBaseUrl } from "../lib/base-url";
import {
  RegisterBody,
  LoginBody,
  LoginResponse,
  GetMeResponse,
  LogoutResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/auth/register", async (req, res) => {
  try {
    const parsed = RegisterBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "請填寫所有必填欄位" });
      return;
    }

    const { name, email, password, phone } = parsed.data;

    if (!signupLimiter.allow(req.ip ?? "unknown")) {
      res.status(429).json({ message: "註冊次數過多，請稍後再試。" });
      return;
    }

    const existing = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, email))
      .limit(1);

    if (existing.length > 0) {
      res.status(409).json({ message: "此 Email 已被註冊" });
      return;
    }

    // Registration is free and unverified, so it grants nothing by itself:
    // - every new account is a student; staff roles are only ever given by an admin;
    // - no referral is bound and no points are paid here. A referral is bound, and its
    //   reward paid, when the person buys — the checkout already does both — so opening
    //   accounts in bulk earns nothing.
    const passwordHash = await bcrypt.hash(password, 10);
    const newReferralCode = await generateUniqueReferralCode();

    const [user] = await db
      .insert(usersTable)
      .values({
        name,
        email,
        passwordHash,
        role: "student",
        phone: phone?.trim() || null,
        referralCode: newReferralCode,
        // The column defaults to false, which the login treats as "disabled": without this
        // a free member could never sign in again. Being enabled grants no course — a later
        // purchase goes through the same path as an existing student buying another course.
        isActive: true,
      })
      .returning();

    req.session.regenerate((err) => {
      if (err) {
        console.error("Session regenerate error:", err);
        res.status(500).json({ message: "伺服器錯誤" });
        return;
      }
      req.session.userId = user.id;
      req.session.save((saveErr) => {
        if (saveErr) {
          console.error("Session save error:", saveErr);
          res.status(500).json({ message: "伺服器錯誤" });
          return;
        }
        const data = LoginResponse.parse({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          credits: user.credits,
          courseTier: user.courseTier ?? "none",
        });
        res.status(201).json(data);
      });
    });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/auth/login", async (req, res) => {
  try {
    const parsed = LoginBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "請填寫 Email 和密碼" });
      return;
    }

    const { email, password } = parsed.data;
    const { isBlockedTestAccount } = await import("../lib/blockedTestAccounts");
    if (isBlockedTestAccount(email)) {
      res.status(403).json({ message: "此測試帳號不可登入正式站。" }); return;
    }

    const [user] = await db
      .select()
      .from(usersTable)
      .where(sql`lower(${usersTable.email}) = ${email.trim().toLowerCase()}`)
      .limit(1);

    if (!user) {
      res.status(401).json({ message: "Email 或密碼錯誤" });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ message: "Email 或密碼錯誤" });
      return;
    }

    if (!user.isActive && user.role !== "admin" && user.role !== "sub_admin") {
      res.status(403).json({ message: "您的帳號尚未啟用，請等待付款完成或聯繫客服。" });
      return;
    }

    req.session.regenerate((regenErr) => {
      if (regenErr) {
        console.error("Session regenerate error:", regenErr);
        res.status(500).json({ message: "伺服器錯誤" });
        return;
      }
      req.session.userId = user.id;
      req.session.save((saveErr) => {
        if (saveErr) {
          console.error("Session save error:", saveErr);
          res.status(500).json({ message: "伺服器錯誤" });
          return;
        }
        const data = LoginResponse.parse({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          credits: user.credits,
          courseTier: user.courseTier ?? "none",
        });
        res.json(data);
      });
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/auth/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error("Logout error:", err);
      res.status(500).json({ message: "登出失敗" });
      return;
    }
    res.clearCookie("connect.sid");
    const data = LogoutResponse.parse({ message: "已成功登出" });
    res.json(data);
  });
});

router.post("/auth/change-password", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const { currentPassword, newPassword } = req.body as {
    currentPassword?: string;
    newPassword?: string;
  };

  if (!currentPassword || !newPassword) {
    res.status(400).json({ message: "請填寫目前密碼和新密碼" });
    return;
  }

  if (newPassword.length < 6) {
    res.status(400).json({ message: "新密碼至少需要 6 個字元" });
    return;
  }

  try {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (!user) {
      res.status(401).json({ message: "使用者不存在" });
      return;
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      res.status(403).json({ message: "目前密碼不正確" });
      return;
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await db
      .update(usersTable)
      .set({ passwordHash: newHash })
      .where(eq(usersTable.id, userId));
    // Other devices are signed out; this one stays logged in.
    await revokeUserSessions(userId, req.sessionID);

    res.json({ message: "密碼已更新成功" });
  } catch (err) {
    console.error("Change password error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/auth/update-name", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  const { name } = req.body as { name?: string };
  if (typeof name !== "string" || !name.trim()) {
    res.status(400).json({ message: "姓名不可為空" });
    return;
  }
  const trimmed = name.trim();
  if (trimmed.length > 100) {
    res.status(400).json({ message: "姓名長度不可超過 100 個字元" });
    return;
  }

  try {
    const [updated] = await db
      .update(usersTable)
      .set({ name: trimmed })
      .where(eq(usersTable.id, userId))
      .returning({ id: usersTable.id, name: usersTable.name });

    if (!updated) {
      res.status(401).json({ message: "使用者不存在" });
      return;
    }

    res.json({ message: "姓名已更新", name: updated.name });
  } catch (err) {
    console.error("Update name error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/auth/forgot-password", async (req, res) => {
  try {
    const { email } = req.body as { email?: string };
    if (!email) {
      res.status(400).json({ message: "請填寫 Email" });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const [user] = await db
      .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email })
      .from(usersTable)
      .where(sql`lower(${usersTable.email}) = ${normalizedEmail}`)
      .limit(1);

    if (user) {
      const token = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

      await db
        .update(usersTable)
        .set({ resetToken: tokenHash, resetTokenExpiresAt: expiresAt })
        .where(eq(usersTable.id, user.id));

      const baseUrl = getBaseUrl();
      const resetUrl = `${baseUrl}/student-portal/reset-password?token=${token}`;

      sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl,
      }).catch((err) => console.error("Password reset email error:", err));
    }

    res.json({ message: "如果此 Email 已註冊，重設密碼連結已發送至您的信箱。" });
  } catch (err) {
    console.error("Forgot password error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.post("/auth/reset-password", async (req, res) => {
  try {
    const { token, newPassword } = req.body as { token?: string; newPassword?: string };

    if (!token || !newPassword) {
      res.status(400).json({ message: "缺少必要參數" });
      return;
    }

    if (newPassword.length < 6) {
      res.status(400).json({ message: "新密碼至少需要 6 個字元" });
      return;
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const [user] = await db
      .select({ id: usersTable.id, resetTokenExpiresAt: usersTable.resetTokenExpiresAt })
      .from(usersTable)
      .where(eq(usersTable.resetToken, tokenHash))
      .limit(1);

    if (!user) {
      res.status(400).json({ message: "重設連結無效或已過期，請重新申請。" });
      return;
    }

    if (!user.resetTokenExpiresAt || new Date() > user.resetTokenExpiresAt) {
      res.status(400).json({ message: "重設連結已過期，請重新申請。" });
      return;
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await db
      .update(usersTable)
      .set({ passwordHash: newHash, resetToken: null, resetTokenExpiresAt: null })
      .where(eq(usersTable.id, user.id));
    await revokeUserSessions(user.id);

    res.json({ message: "密碼已成功重設，請使用新密碼登入。" });
  } catch (err) {
    console.error("Reset password error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

router.get("/auth/me", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "未登入" });
    return;
  }

  try {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (!user) {
      res.status(401).json({ message: "使用者不存在" });
      return;
    }

    const data = GetMeResponse.parse({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      credits: user.credits,
      courseTier: user.courseTier ?? "none",
      membershipExpiresAt: user.membershipExpiresAt ? user.membershipExpiresAt.toISOString() : null,
    });

    res.json(data);
  } catch (err) {
    console.error("Get me error:", err);
    res.status(500).json({ message: "伺服器錯誤" });
  }
});

export default router;
