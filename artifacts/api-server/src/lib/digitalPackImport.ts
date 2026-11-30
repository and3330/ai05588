import crypto from "node:crypto";
import type { Readable } from "node:stream";
import { importDigitalFileFromCdn, type DigitalImportDeps } from "./digitalProductImport";
import {
  checkDigitalFile, checkDigitalImportUrl, importFileName, isDigitalLang, isDigitalStoragePath,
  isIssuedDigitalStoragePath, isValidSlug, type DigitalLang,
} from "./digitalProductPolicy";

/**
 * Puts a fixed list of files from the company CDN onto existing digital products, from the
 * command line (scripts/importDigitalPackFiles.ts) instead of the admin page.
 *
 * It only ever adds download files. It never creates a product, never changes a price and
 * never changes a status. Every download goes through importDigitalFileFromCdn, so the host
 * allow-list, the PDF/ZIP check, the 200MB limit and the redirect checks are exactly the
 * admin import's. Run twice, the second run adds nothing.
 *
 * Everything that reaches outside is passed in, so the tests run it with a fake database, a
 * fake CDN and a fake storage. Nothing printed contains a CDN address.
 */
export type PackManifestRow = {
  slug: string;
  lang: DigitalLang;
  /** Used once to fetch the bytes. Never stored and never printed. */
  url: string;
  /** Exact size the file must have once stored. */
  sizeBytes: number;
  /** What the buyer sees in "My Downloads". */
  displayName: string;
  /** The price the product must already have. Checked, never written. */
  priceUsdCents: number;
};

const V15 = "https://gork.b-cdn.net/packs/grokbot-employee-pack/v1.5";

/** AI Agent 員工包 v1.5: two products, each in Chinese and English. Zip only; the PDFs next to them are not listed. */
export const EMPLOYEE_PACK_V15: PackManifestRow[] = [
  { slug: "ai-employee-pack-basic", lang: "zh", url: `${V15}/grokbot-employee-pack-basic-zh-v1.5.zip`, sizeBytes: 5_112_405, displayName: "AI Agent 員工包｜初階版（中文版）v1.5", priceUsdCents: 2900 },
  { slug: "ai-employee-pack-advanced", lang: "zh", url: `${V15}/grokbot-employee-pack-advanced-zh-v1.5.zip`, sizeBytes: 9_763_605, displayName: "AI Agent 員工包｜進階版（中文版）v1.5", priceUsdCents: 6900 },
  { slug: "ai-employee-pack-basic", lang: "en", url: `${V15}/grokbot-employee-pack-basic-en-v1.5.zip`, sizeBytes: 4_557_456, displayName: "AI Agent Employee Pack - Basic (English) v1.5", priceUsdCents: 2900 },
  { slug: "ai-employee-pack-advanced", lang: "en", url: `${V15}/grokbot-employee-pack-advanced-en-v1.5.zip`, sizeBytes: 8_931_492, displayName: "AI Agent Employee Pack - Advanced (English) v1.5", priceUsdCents: 6900 },
];

export type PackProduct = {
  id: number; slug: string; name: string; nameEn: string | null; priceUsdCents: number; status: string;
  langZhEnabled: boolean; langEnEnabled: boolean;
};

export type PackFileRow = {
  id: number; productId: number; lang: string; displayName: string; storagePath: string; fileName: string; sizeBytes: number;
};

export type PackImportDeps = {
  findProductBySlug(slug: string): Promise<PackProduct | null>;
  /** Every file row of one product, both languages, with its storage path. */
  listFiles(productId: number): Promise<PackFileRow[]>;
  addFile(input: {
    productId: number; lang: DigitalLang; displayName: string; storagePath: string;
    fileName: string; sizeBytes: number; contentType: string;
  }): Promise<PackFileRow>;
  /** Handed unchanged to importDigitalFileFromCdn. */
  importDeps: DigitalImportDeps;
  /** Size as stored, or null when the object is missing. */
  statObject(storagePath: string): Promise<{ sizeBytes: number } | null>;
  /** Only needed for `sha256`. */
  openObject?(storagePath: string): Readable;
  /** HTTP status of a plain, signed-out GET of this path on the API server itself. Optional. */
  probe?(path: string): Promise<number>;
  /** Runs `fn` while holding the one import lock. `locked: false` when another run holds it. */
  withLock<T>(fn: () => Promise<T>): Promise<{ locked: true; value: T } | { locked: false }>;
  print(line: string): void;
};

export type PackImportOptions = { commit: boolean; verify: boolean; sha256: boolean };

export type PackImportResult = { ok: boolean; added: number; skipped: number; errors: string[] };

export type PackRowPlan = {
  row: PackManifestRow;
  /** File name taken from the address; empty when the address is unusable. */
  fileName: string;
  action: "add" | "skip" | "error";
  message: string;
  product: PackProduct | null;
  contentType: string;
};

/** Anything that looks like an address is removed before a line is printed. */
export function withoutAddresses(line: string): string {
  return line.replace(/[a-z][a-z0-9+.-]*:\/\/\S+/gi, "[網址已隱藏]");
}

const bytes = (n: number) => `${n.toLocaleString("en-US")} bytes`;
const label = (row: { slug: string; lang: string }) => `${row.slug}/${row.lang}`;

/**
 * What a run would do, row by row. Reads the database, downloads nothing, writes nothing.
 * One row in error stops the whole run before the first download.
 */
export async function planPackImport(
  deps: Pick<PackImportDeps, "findProductBySlug" | "listFiles">, manifest: PackManifestRow[],
): Promise<PackRowPlan[]> {
  const plans: PackRowPlan[] = [];
  const seen = new Set<string>();
  for (const row of manifest) {
    const plan: PackRowPlan = { row, fileName: "", action: "error", message: "", product: null, contentType: "" };
    plans.push(plan);

    if (!isValidSlug(row.slug) || !isDigitalLang(row.lang)) { plan.message = "清單的商品代碼或語言不正確"; continue; }
    if (typeof row.displayName !== "string" || !row.displayName.trim() || row.displayName.length > 200) { plan.message = "清單缺顯示名稱（或超過 200 字）"; continue; }
    const address = checkDigitalImportUrl(row.url);
    if (!address.ok) { plan.message = "清單的網址不在允許的公司 CDN 上（或格式不對），不會下載"; continue; }
    const named = checkDigitalFile({ fileName: importFileName(address.url), sizeBytes: row.sizeBytes });
    if (!named.ok) { plan.message = `清單的檔名或大小不能用：${named.message}`; continue; }
    plan.fileName = named.fileName;
    plan.contentType = named.contentType;

    const key = `${row.slug}/${row.lang}/${named.fileName}`;
    if (seen.has(key)) { plan.message = "清單裡有重複的列（同商品、同語言、同檔名）"; continue; }
    seen.add(key);

    const product = await deps.findProductBySlug(row.slug);
    if (!product) { plan.message = "找不到這個商品（腳本不會新建商品，請先確認 seed 跑過）"; continue; }
    plan.product = product;
    if (product.priceUsdCents !== row.priceUsdCents) {
      plan.message = `價格不符：資料庫是 ${product.priceUsdCents} 美分，預期 ${row.priceUsdCents} 美分（腳本不改價格，請人工確認）`;
      continue;
    }

    const sameName = (await deps.listFiles(product.id))
      .filter(f => f.productId === product.id && f.lang === row.lang && f.fileName === named.fileName);
    if (sameName.some(f => f.sizeBytes === row.sizeBytes)) {
      plan.action = "skip";
      plan.message = `已存在，跳過（file id ${sameName.find(f => f.sizeBytes === row.sizeBytes)!.id}）`;
      continue;
    }
    if (sameName.length) {
      plan.message = `已有同名但大小不同的檔案（file id ${sameName.map(f => f.id).join(", ")}，${sameName.map(f => bytes(f.sizeBytes)).join(", ")}），請人工處理後再跑`;
      continue;
    }
    plan.action = "add";
    plan.message = "會新增";
  }
  return plans;
}

function printPlans(deps: Pick<PackImportDeps, "print">, plans: PackRowPlan[]) {
  for (const plan of plans) {
    const mark = plan.action === "add" ? "新增" : plan.action === "skip" ? "跳過" : "停止";
    deps.print(`[${mark}] ${label(plan.row)}  ${plan.fileName || "(檔名無法判斷)"}  ${bytes(plan.row.sizeBytes)}  ${plan.message}`);
    const product = plan.product;
    if (product && plan.action !== "error" && !(plan.row.lang === "zh" ? product.langZhEnabled : product.langEnEnabled)) {
      deps.print(`       注意：${label(plan.row)} 這個語言版本目前沒有開啟，檔案會加上去，但買家買不到這個語言`);
    }
  }
}

const planErrors = (plans: PackRowPlan[]) =>
  plans.filter(p => p.action === "error").map(p => `${label(p.row)} ${p.fileName}：${p.message}`);

/** Downloads and registers every "add" row. Stops at the first failure; what was added before it stays. */
async function importRows(deps: PackImportDeps, plans: PackRowPlan[]): Promise<{ added: number; errors: string[] }> {
  let added = 0;
  for (const plan of plans) {
    if (plan.action !== "add" || !plan.product) continue;
    const { row, product } = plan;
    const where = `${label(row)} ${plan.fileName}`;
    let imported;
    try {
      imported = await importDigitalFileFromCdn(deps.importDeps, row.url);
    } catch (err) {
      // A fetch error can carry the address in its message, so only its kind is reported.
      return { added, errors: [`${where}：下載或寫入失敗（${err instanceof Error ? err.name : "unknown"}）`] };
    }
    if (!imported.ok) return { added, errors: [`${where}：${imported.message}`] };
    const { file } = imported;
    if (file.sizeBytes !== row.sizeBytes) {
      await deps.importDeps.remove(file.storagePath).catch(() => {});
      return { added, errors: [`${where}：下載到 ${bytes(file.sizeBytes)}，預期 ${bytes(row.sizeBytes)}，已刪除剛寫入的物件，沒有登記`] };
    }
    try {
      const saved = await deps.addFile({ productId: product.id, lang: row.lang, displayName: row.displayName.trim(), ...file });
      added++;
      deps.print(`[已匯入] ${where}  ${bytes(file.sizeBytes)}  file id ${saved.id}`);
    } catch (err) {
      await deps.importDeps.remove(file.storagePath).catch(() => {});
      return { added, errors: [`${where}：登記到資料庫失敗（${err instanceof Error ? err.name : "unknown"}），已刪除剛寫入的物件`] };
    }
  }
  return { added, errors: [] };
}

async function sha256Of(stream: Readable): Promise<string> {
  const hash = crypto.createHash("sha256");
  for await (const chunk of stream) hash.update(chunk as Buffer);
  return hash.digest("hex");
}

/** A signed-out request for a private file must never be answered with the file. */
const PROBE_REFUSALS = [401, 403, 404];

/**
 * Reads back what is in the database and in private storage, prints it, and checks each
 * manifest row: registered exactly once, stored under the private folder, object present
 * with the expected size, and (when a probe is given) not served by the public storage routes.
 */
export async function verifyPackImport(
  deps: PackImportDeps, manifest: PackManifestRow[], options: { sha256: boolean },
): Promise<string[]> {
  const errors: string[] = [];
  deps.print("");
  deps.print("== 讀回 ==");
  for (const slug of [...new Set(manifest.map(r => r.slug))]) {
    const product = await deps.findProductBySlug(slug);
    if (!product) { errors.push(`${slug}：找不到這個商品`); deps.print(`商品 ${slug}：找不到`); continue; }
    deps.print(`商品 id ${product.id}  ${product.slug}  ${product.name}  ${product.priceUsdCents} 美分  狀態 ${product.status}`);
    const rows = (await deps.listFiles(product.id)).filter(f => f.productId === product.id);
    if (!rows.length) deps.print("  （沒有任何檔案）");

    const expectedPrice = manifest.find(r => r.slug === slug)!.priceUsdCents;
    if (product.priceUsdCents !== expectedPrice) errors.push(`${slug}：價格是 ${product.priceUsdCents} 美分，預期 ${expectedPrice} 美分`);

    for (const file of rows) {
      const isPrivate = isIssuedDigitalStoragePath(file.storagePath);
      let line = `  file id ${file.id}  ${file.lang}  ${file.displayName}  ${file.fileName}  ${bytes(file.sizeBytes)}  私有儲存：${isPrivate ? "是" : "否"}`;
      if (options.sha256 && isPrivate && deps.openObject) {
        try { line += `  sha256 ${await sha256Of(deps.openObject(file.storagePath))}`; }
        catch (err) { line += `  sha256 讀取失敗（${err instanceof Error ? err.name : "unknown"}）`; }
      }
      deps.print(line);
    }

    for (const row of manifest.filter(r => r.slug === slug)) {
      const address = checkDigitalImportUrl(row.url);
      const fileName = address.ok ? importFileName(address.url) : "";
      const where = `${label(row)} ${fileName}`;
      const matches = rows.filter(f => f.lang === row.lang && f.fileName === fileName && f.sizeBytes === row.sizeBytes);
      if (matches.length === 0) { errors.push(`${where}：資料庫沒有這個檔案`); continue; }
      if (matches.length > 1) { errors.push(`${where}：資料庫有 ${matches.length} 筆重複（file id ${matches.map(f => f.id).join(", ")}）`); continue; }
      const file = matches[0];
      if (!isIssuedDigitalStoragePath(file.storagePath) || !isDigitalStoragePath(file.storagePath)) {
        errors.push(`${where}：儲存路徑不在私有資料夾（file id ${file.id}）`);
        continue;
      }
      let stored: { sizeBytes: number } | null;
      try { stored = await deps.statObject(file.storagePath); }
      catch (err) { errors.push(`${where}：讀不到私有儲存（${err instanceof Error ? err.name : "unknown"}）`); continue; }
      if (!stored) { errors.push(`${where}：私有儲存裡沒有這個物件（file id ${file.id}）`); continue; }
      if (stored.sizeBytes !== row.sizeBytes) {
        errors.push(`${where}：私有儲存裡是 ${bytes(stored.sizeBytes)}，預期 ${bytes(row.sizeBytes)}（file id ${file.id}）`);
        continue;
      }
      let probed = "未檢查（沒有給 --probe-base）";
      if (deps.probe) {
        const statuses: number[] = [];
        try {
          for (const route of ["/api/storage/objects/", "/api/storage/public-objects/"]) statuses.push(await deps.probe(`${route}${file.storagePath}`));
          probed = statuses.join("／");
          if (statuses.some(s => !PROBE_REFUSALS.includes(s))) errors.push(`${where}：公開路徑回應 ${probed}，應該是 401／403／404（file id ${file.id}）`);
        } catch (err) {
          probed = `連不到本機 API（${err instanceof Error ? err.name : "unknown"}）`;
          errors.push(`${where}：公開路徑檢查失敗，${probed}`);
        }
      }
      deps.print(`  [檢查通過] ${where}  file id ${file.id}  物件存在、大小一致 ${bytes(stored.sizeBytes)}  公開路徑（未登入）：${probed}`);
    }
  }
  return errors;
}

/**
 * One run. Without `commit` it only prints the plan. With it, the plan is made again while
 * holding the lock, so two runs started together cannot both add the same file.
 */
export async function runPackImport(
  rawDeps: PackImportDeps, manifest: PackManifestRow[], options: PackImportOptions,
): Promise<PackImportResult> {
  const deps: PackImportDeps = { ...rawDeps, print: line => rawDeps.print(withoutAddresses(line)) };
  const result: PackImportResult = { ok: false, added: 0, skipped: 0, errors: [] };
  const finish = () => {
    result.errors = result.errors.map(withoutAddresses);
    result.ok = result.errors.length === 0;
    for (const error of result.errors) deps.print(`[錯誤] ${error}`);
    return result;
  };

  if (options.commit || !options.verify) {
    deps.print(options.commit ? "== 匯入（--commit）==" : "== 預演（dry-run，不下載、不寫入；加 --commit 才會匯入）==");
    const plans = await planPackImport(deps, manifest);
    if (!options.commit) {
      printPlans(deps, plans);
      result.skipped = plans.filter(p => p.action === "skip").length;
      result.errors.push(...planErrors(plans));
      deps.print(`預演結果：會新增 ${plans.filter(p => p.action === "add").length}、已存在 ${result.skipped}、有問題 ${result.errors.length}`);
      return finish();
    } else {
      if (planErrors(plans).length) {
        printPlans(deps, plans);
        result.errors.push(...planErrors(plans));
        deps.print("有問題的列要先處理，這次沒有下載任何檔案。");
        return finish();
      }
      const locked = await deps.withLock(async () => {
        // Decided again under the lock: whatever another run added meanwhile is skipped here.
        const fresh = await planPackImport(deps, manifest);
        printPlans(deps, fresh);
        if (planErrors(fresh).length) return { added: 0, skipped: 0, errors: planErrors(fresh) };
        const done = await importRows(deps, fresh);
        return { ...done, skipped: fresh.filter(p => p.action === "skip").length };
      });
      if (!locked.locked) {
        result.errors.push("另一個匯入正在執行，這次沒有做任何事。等它結束後再跑一次。");
        return finish();
      }
      result.added = locked.value.added;
      result.skipped = locked.value.skipped;
      result.errors.push(...locked.value.errors);
      deps.print(`匯入結果：新增 ${result.added}、已存在跳過 ${result.skipped}、錯誤 ${result.errors.length}`);
    }
  }

  if (options.commit || options.verify) {
    result.errors.push(...await verifyPackImport(deps, manifest, { sha256: options.sha256 }));
    deps.print(result.errors.length ? "讀回結果：有問題，見下方" : `讀回結果：${manifest.length} 個檔案都在、大小正確、都在私有儲存`);
  }
  return finish();
}

// ---------- Command line ----------

export type PackImportArgs =
  | { ok: true; commit: boolean; verify: boolean; sha256: boolean; allowProduction: boolean; probeBase: string | null }
  | { ok: false; message: string };

export const PACK_IMPORT_USAGE = [
  "用法：pnpm --filter @workspace/api-server run digital:import-pack [選項]",
  "  （不加選項）    預演：列出每一列會做什麼，不下載、不寫入",
  "  --commit        實際匯入，完成後自動讀回檢查",
  "  --verify        只讀回檢查，不匯入",
  "  --sha256        讀回時另外算每個檔案的 sha256（會把檔案從私有儲存讀一遍）",
  "  --probe-base=http://localhost:<port>   讀回時對本機 API 發請求，確認公開路徑拿不到檔案",
  "  --allow-production   不在開發環境時，--commit 需要再加這個才會執行",
].join("\n");

/** The probe only ever talks to the API server on this machine. */
export function checkProbeBase(raw: string): string | null {
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  if (url.protocol !== "http:" || !["localhost", "127.0.0.1"].includes(url.hostname)) return null;
  if (url.username || url.password || url.search || url.hash || url.pathname.replace(/\/+$/, "")) return null;
  return url.origin;
}

export function parsePackImportArgs(argv: string[]): PackImportArgs {
  const args = { ok: true as const, commit: false, verify: false, sha256: false, allowProduction: false, probeBase: null as string | null };
  for (const arg of argv) {
    if (arg === "--") continue;
    else if (arg === "--commit") args.commit = true;
    else if (arg === "--verify") args.verify = true;
    else if (arg === "--sha256") args.sha256 = true;
    else if (arg === "--allow-production") args.allowProduction = true;
    else if (arg.startsWith("--probe-base=")) {
      const base = checkProbeBase(arg.slice("--probe-base=".length));
      if (!base) return { ok: false, message: "--probe-base 只能是 http://localhost:<port> 或 http://127.0.0.1:<port>" };
      args.probeBase = base;
    } else return { ok: false, message: "不認得的選項（選項內容不顯示）" };
  }
  if (args.sha256 && !args.commit && !args.verify) return { ok: false, message: "--sha256 要搭配 --commit 或 --verify" };
  if (args.probeBase && !args.commit && !args.verify) return { ok: false, message: "--probe-base 要搭配 --commit 或 --verify" };
  return args;
}
