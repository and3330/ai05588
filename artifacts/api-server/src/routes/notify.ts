import { Router, type IRouter, type Request, type Response } from "express";
import { sendAdminRegistrationNotification, sendRegistrationThankYouEmail } from "../lib/email";

const router: IRouter = Router();

const recentRequests = new Map<string, number>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_EMAIL = 3;

function isRateLimited(email: string): boolean {
  const now = Date.now();
  const key = email.toLowerCase();

  for (const [k, ts] of recentRequests) {
    if (now - ts > RATE_LIMIT_WINDOW_MS) recentRequests.delete(k);
  }

  const count = Array.from(recentRequests.entries()).filter(
    ([k]) => k.startsWith(key + ":")
  ).length;

  if (count >= MAX_REQUESTS_PER_EMAIL) return true;

  recentRequests.set(`${key}:${now}`, now);
  return false;
}

router.post("/notify/seminar-registration", async (req: Request, res: Response) => {
  const { name, email, source } = req.body as {
    name?: string;
    email?: string;
    source?: string;
  };

  if (!email) {
    res.status(400).json({ message: "缺少 email" });
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    res.status(400).json({ message: "無效的 email" });
    return;
  }

  if (isRateLimited(email)) {
    res.status(429).json({ message: "請求過於頻繁，請稍後再試" });
    return;
  }

  const userName = name || "朋友";

  try {
    const [thankYouSent, adminSent] = await Promise.all([
      sendRegistrationThankYouEmail({ to: email, name: userName }),
      sendAdminRegistrationNotification({
        name: userName,
        email,
        source: source || "eWebinar 說明會",
      }),
    ]);

    if (!thankYouSent && !adminSent) {
      res.status(502).json({ message: "通知發送失敗" });
      return;
    }

    res.json({ success: true });
  } catch (err) {
    console.error("Registration notification error:", err);
    res.status(500).json({ message: "通知發送失敗" });
  }
});

export default router;
