---
name: Course order after-sales
description: Invoice linkage and uncertain-provider response policy for non-purchase course orders.
---

Keep purchase IDs and course order IDs separate in all after-sales calls. Do not create fake purchase records to make course orders fit the old API.

**Why:** These are independent ID spaces; the same numeric ID can refer to unrelated customers.

Course-order invoices use a reserved invoices.note namespace, `order-invoice:<id>`, with a transaction advisory lock for issuance. Preserve this association during future invoice import/edit features. Voided records keep `void:order-invoice:<id>` for history.

**Why:** This extends existing storage without a production schema migration; the reserved association is also the cross-process duplicate-issue guard.

**How to apply:** Never let generic invoice deletion or note editing remove this guard. An ambiguous gateway response must retain its pending claim until reconciled against the provider, not silently unlock for another invoice.

## 訂單封存政策

訂單中心的「刪除」一律視為可還原的封存；只改後台列表可見性，不刪付款、明細、發票、合約、報名或學員權益。封存訂單仍計入原本的財務報表，還原不得重新扣款、寄信或發課。未付款重複訂單的批次清理也遵循此規則。

**Why:** 使用者於 2026-11-17 明確選擇封存，避免訂單明細外鍵擋住刪除，也避免連帶破壞售後及學員紀錄。

**How to apply:** 維持 order／purchase 分開識別；不得為了讓刪除成功而移除關聯限制或連帶刪除權益資料。
