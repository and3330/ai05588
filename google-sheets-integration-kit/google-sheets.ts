/**
 * Google Sheets 同步模組
 *
 * 功能：將系統內的會員資料與訂單資料同步到 Google Sheets
 *
 * 需要設定的環境變數：
 *   GOOGLE_SERVICE_ACCOUNT_KEY — Google Service Account 的完整 JSON 金鑰
 *   GOOGLE_SPREADSHEET_ID     — 目標 Google Sheets 的 ID（從網址取得）
 *
 * 或者將金鑰 JSON 檔案放在：
 *   .credentials/google-service-account.json
 */

import { google, type sheets_v4 } from "googleapis";
import * as fs from "fs";
import * as path from "path";

// ============================================================
// 認證設定
// ============================================================

function getAuth() {
  let credentials: Record<string, unknown>;

  const keyJson = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  if (keyJson) {
    try {
      credentials = JSON.parse(keyJson);
    } catch {
      credentials = loadFromFile();
    }
  } else {
    credentials = loadFromFile();
  }

  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  return auth;
}

function loadFromFile(): Record<string, unknown> {
  const possiblePaths = [
    path.resolve(process.cwd(), ".credentials/google-service-account.json"),
  ];
  for (const fp of possiblePaths) {
    if (fs.existsSync(fp)) {
      return JSON.parse(fs.readFileSync(fp, "utf8"));
    }
  }
  throw new Error("GOOGLE_SERVICE_ACCOUNT_KEY 環境變數未設定，且找不到金鑰檔案");
}

export function getSpreadsheetId(): string {
  const id = process.env.GOOGLE_SPREADSHEET_ID;
  if (!id) {
    throw new Error("GOOGLE_SPREADSHEET_ID 環境變數未設定");
  }
  return id;
}

export async function getSheetsClient() {
  const auth = getAuth();
  return google.sheets({ version: "v4", auth });
}

// ============================================================
// 同步功能
// ============================================================

/**
 * 將會員資料與訂單資料同步到 Google Sheets
 *
 * @param membersData  - 會員資料的二維陣列（每個子陣列為一列）
 * @param ordersData   - 訂單資料的二維陣列（每個子陣列為一列）
 *
 * 你可以自訂 memberHeaders 和 orderHeaders 來調整欄位名稱
 */
export async function syncToGoogleSheets(
  membersData: string[][],
  ordersData: string[][],
) {
  const sheets = await getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const spreadsheet = await sheets.spreadsheets.get({ spreadsheetId });
  const existingSheets = spreadsheet.data.sheets || [];
  const existingNames = existingSheets.map((s) => s.properties?.title);

  // ── 自訂分頁名稱 ──────────────────────────────────────
  const memberSheetName = "YOUR_MEMBER_SHEET_NAME";   // 例如："會員總覽表"
  const orderSheetName  = "YOUR_ORDER_SHEET_NAME";    // 例如："訂單明細表"

  const requests: sheets_v4.Schema$Request[] = [];

  if (!existingNames.includes(memberSheetName)) {
    requests.push({
      addSheet: { properties: { title: memberSheetName } },
    });
  }

  if (!existingNames.includes(orderSheetName)) {
    requests.push({
      addSheet: { properties: { title: orderSheetName } },
    });
  }

  if (requests.length > 0) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: { requests },
    });
  }

  await sheets.spreadsheets.values.clear({
    spreadsheetId,
    range: `${memberSheetName}!A:Z`,
  });

  await sheets.spreadsheets.values.clear({
    spreadsheetId,
    range: `${orderSheetName}!A:Z`,
  });

  // ── 自訂欄位標題 ──────────────────────────────────────
  // 根據你的資料結構修改以下標題
  const memberHeaders = [
    "會員 ID",
    "姓名",
    "E-mail",
    "註冊日期",
    // ... 加入你需要的其他欄位
  ];

  const orderHeaders = [
    "訂單編號",
    "會員姓名",
    "會員 E-mail",
    "產品名稱",
    "金額",
    "付款狀態",
    "建立時間",
    // ... 加入你需要的其他欄位
  ];

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${memberSheetName}!A1`,
    valueInputOption: "RAW",
    requestBody: {
      values: [memberHeaders, ...membersData],
    },
  });

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${orderSheetName}!A1`,
    valueInputOption: "RAW",
    requestBody: {
      values: [orderHeaders, ...ordersData],
    },
  });

  return {
    membersCount: membersData.length,
    ordersCount: ordersData.length,
  };
}
