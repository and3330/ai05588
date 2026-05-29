import type { Request, Response } from "express";
import { verifyLineSignature, handleLineWebhookEvent } from "./lib/line-ai";

export async function handleLineWebhook(req: Request, res: Response) {
  try {
    const signature = req.headers["x-line-signature"] as string;
    if (!signature) {
      res.status(400).json({ message: "Missing x-line-signature header" });
      return;
    }

    const rawBody = req.body as Buffer;
    if (!rawBody || rawBody.length === 0) {
      res.status(400).json({ message: "Empty body" });
      return;
    }

    if (!verifyLineSignature(rawBody, signature)) {
      console.warn("LINE webhook: invalid signature");
      res.status(403).json({ message: "Invalid signature" });
      return;
    }

    let body: { events?: unknown[] };
    try {
      body = JSON.parse(rawBody.toString());
    } catch {
      res.status(400).json({ message: "Invalid JSON" });
      return;
    }

    const events = body.events || [];
    if (!Array.isArray(events) || events.length > 50) {
      res.status(400).json({ message: "Invalid events" });
      return;
    }

    res.status(200).json({ message: "OK" });

    for (const event of events) {
      handleLineWebhookEvent(event as Parameters<typeof handleLineWebhookEvent>[0]).catch((err) =>
        console.error("LINE webhook event processing error:", err),
      );
    }
  } catch (err) {
    console.error("LINE webhook handler error:", err);
    if (!res.headersSent) {
      res.status(500).json({ message: "Internal error" });
    }
  }
}
