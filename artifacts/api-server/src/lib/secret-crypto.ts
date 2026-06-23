import crypto from "crypto";

// 對稱加密工具，用於將敏感欄位（例如 smebiz 註冊密碼）加密後落地，避免明文
// 存進資料庫。金鑰由既有的 SESSION_SECRET 以 scrypt 衍生，沿用本專案既有的
// 「從 SESSION_SECRET 衍生 HMAC/金鑰」做法（見 seminar-timer），不另外引入
// 新的 secret；context 標籤確保此金鑰與 session 簽章金鑰不相同。
function getKey(): Buffer {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    // 正式環境缺少 SESSION_SECRET 一律拒絕：否則金鑰會退化成可預測的固定值，
    // 等同明文儲存敏感資料。僅在非正式環境允許開發用 fallback 以便本機測試。
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET is required to encrypt/decrypt secrets");
    }
    return crypto.scryptSync("dev-only-fallback-secret", "subsidy-smebiz-pwd-v1", 32);
  }
  return crypto.scryptSync(secret, "subsidy-smebiz-pwd-v1", 32);
}

// 回傳 `iv:authTag:ciphertext`（皆為 hex）。AES-256-GCM 同時提供機密性與完整性。
export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}

// 解密 encryptSecret 產生的 payload。格式或驗證失敗時回傳空字串，呼叫端應自行
// 判斷並標示「無法解密」，不可把錯誤當成正確密碼。
export function decryptSecret(payload: string): string {
  try {
    const [ivHex, tagHex, dataHex] = payload.split(":");
    if (!ivHex || !tagHex || !dataHex) return "";
    const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const dec = Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()]);
    return dec.toString("utf8");
  } catch {
    return "";
  }
}
