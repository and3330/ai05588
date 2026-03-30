import { google, type sheets_v4 } from "googleapis";
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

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
    path.resolve(process.cwd(), "artifacts/api-server/.credentials/google-service-account.json"),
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

export async function syncToGoogleSheets(
  membersData: string[][],
  ordersData: string[][],
) {
  const sheets = await getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const spreadsheet = await sheets.spreadsheets.get({ spreadsheetId });
  const existingSheets = spreadsheet.data.sheets || [];
  const existingNames = existingSheets.map((s) => s.properties?.title);

  const memberSheetName = "會員總覽表";
  const orderSheetName = "訂單明細表";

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

  const memberHeaders = [
    "會員 ID",
    "姓名",
    "E-mail",
    "註冊日期",
    "角色",
    "目前積分餘額",
    "推薦碼",
    "是否啟用",
    "訂單數",
    "回購次數",
    "合約版本",
    "合約簽訂時間",
  ];

  const orderHeaders = [
    "訂單編號",
    "會員姓名",
    "會員 E-mail",
    "產品名稱",
    "金額",
    "付款狀態",
    "付款方式",
    "建立時間",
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
