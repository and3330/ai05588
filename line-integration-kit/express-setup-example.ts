/**
 * Express 掛載範例
 *
 * 展示如何在你的 Express app 中掛載 LINE Webhook
 * ⚠ LINE Webhook 必須在 JSON parser 之前掛載（需要 raw body 來驗證簽名）
 */

import express from "express";
import { handleLineWebhook } from "./line-webhook-handler";

const app = express();

// ── ⚠ LINE Webhook 必須放在 express.json() 之前 ──
// 因為簽名驗證需要原始 body（raw Buffer），
// 如果先被 JSON parser 處理過就無法驗證了
app.post(
  "/api/line/webhook",
  express.raw({ type: "application/json" }),
  handleLineWebhook,
);

// ── 其他路由使用 JSON parser ──
app.use(express.json());

// ... 你的其他 API 路由 ...

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
