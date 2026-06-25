-- 金流交易序號：藍新 NewebPay / 綠界 ECPay 各自的交易序號（對帳用，回呼時寫入，歷史訂單為空）。

ALTER TABLE purchases ADD COLUMN IF NOT EXISTS gateway_trade_no text;
