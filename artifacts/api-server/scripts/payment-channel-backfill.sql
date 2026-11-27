-- 收款管道舊資料補正（purchases.payment_channel 為空的已付款訂單）
--
-- 背景：收款管道以 payment_channel 為準，沒有才退回 payment_gateway
--（見 src/lib/collectionChannel.ts）。後台與 ERP 介面讀取時已經會自動退回，
-- 所以這支補正「不是必要的」，只是讓資料庫本身也一致。
--
-- 用法：先跑第 1 段看會改哪些，老闆確認後才跑第 2 段。第 2 段預設註解掉。
-- 不動金額、手續費、發票、發課，只補 payment_channel 一個欄位。

-- 第 1 段：預覽（唯讀）
SELECT payment_gateway        AS 目前來源,
       payment_gateway        AS 將補上的收款管道,
       count(*)               AS 筆數,
       min(created_at)::date  AS 最早,
       max(created_at)::date  AS 最晚
FROM purchases
WHERE status = 'completed'
  AND payment_channel IS NULL
  AND payment_gateway IS NOT NULL
GROUP BY payment_gateway
ORDER BY count(*) DESC;

-- 第 2 段：寫入（確認後才取消註解；包在交易裡，筆數不對就 ROLLBACK）
-- BEGIN;
-- UPDATE purchases
--    SET payment_channel = payment_gateway
--  WHERE status = 'completed'
--    AND payment_channel IS NULL
--    AND payment_gateway IS NOT NULL;
-- -- 核對上面回報的筆數與第 1 段加總相同後：
-- COMMIT;
