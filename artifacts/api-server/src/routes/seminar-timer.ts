import { Router, type IRouter } from "express";
import { ensureSeminarTimer } from "../lib/seminar-timer";

const router: IRouter = Router();

// Authoritative, tamper-resistant urgency timer for the AI 創業家 seminar checkout.
// Sets a signed httpOnly start cookie on first visit and returns the remaining
// time + current base price so the client renders state it cannot forge.
router.get("/seminar/timer", (req, res) => {
  res.json(ensureSeminarTimer(req, res));
});

export default router;
