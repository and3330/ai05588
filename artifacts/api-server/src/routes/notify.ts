import { Router, type IRouter, type Request, type Response } from "express";
import { addContactToAudience } from "../lib/email";

const router: IRouter = Router();

router.post("/notify/seminar-registration", async (req: Request, res: Response) => {
  const { name, email } = req.body as {
    name?: string;
    email?: string;
    source?: string;
    sessionLink?: string;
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

  const userName = name || "朋友";

  addContactToAudience({ email, firstName: userName }).catch((err) =>
    console.error("Resend contact sync error:", err)
  );

  res.json({ success: true });
});

export default router;
