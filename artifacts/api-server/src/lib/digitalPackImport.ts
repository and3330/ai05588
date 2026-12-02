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

/** AI Agent 員工包 v1.5, the full pack: two products, each in Chinese and English. */
export const EMPLOYEE_PACK_V15_ZIPS: PackManifestRow[] = [
  { slug: "ai-employee-pack-basic", lang: "zh", url: `${V15}/grokbot-employee-pack-basic-zh-v1.5.zip`, sizeBytes: 5_112_405, displayName: "AI Agent 員工包｜初階版（中文版）v1.5", priceUsdCents: 2900 },
  { slug: "ai-employee-pack-advanced", lang: "zh", url: `${V15}/grokbot-employee-pack-advanced-zh-v1.5.zip`, sizeBytes: 9_763_605, displayName: "AI Agent 員工包｜進階版（中文版）v1.5", priceUsdCents: 6900 },
  { slug: "ai-employee-pack-basic", lang: "en", url: `${V15}/grokbot-employee-pack-basic-en-v1.5.zip`, sizeBytes: 4_557_456, displayName: "AI Agent Employee Pack - Basic (English) v1.5", priceUsdCents: 2900 },
  { slug: "ai-employee-pack-advanced", lang: "en", url: `${V15}/grokbot-employee-pack-advanced-en-v1.5.zip`, sizeBytes: 8_931_492, displayName: "AI Agent Employee Pack - Advanced (English) v1.5", priceUsdCents: 6900 },
];

/** The guide to read first: the PDF that sits next to each zip, one per product and language, in the same order as the zips. */
export const EMPLOYEE_PACK_V15_PDFS: PackManifestRow[] = [
  { slug: "ai-employee-pack-basic", lang: "zh", url: `${V15}/grokbot-employee-pack-basic-zh-v1.5.pdf`, sizeBytes: 6_402_713, displayName: "① 先看這份：AI Agent 員工包｜初階版 操作手冊（PDF）v1.5", priceUsdCents: 2900 },
  { slug: "ai-employee-pack-advanced", lang: "zh", url: `${V15}/grokbot-employee-pack-advanced-zh-v1.5.pdf`, sizeBytes: 11_291_204, displayName: "① 先看這份：AI Agent 員工包｜進階版 操作手冊（PDF）v1.5", priceUsdCents: 6900 },
  { slug: "ai-employee-pack-basic", lang: "en", url: `${V15}/grokbot-employee-pack-basic-en-v1.5.pdf`, sizeBytes: 4_967_255, displayName: "① Start here: AI Agent Employee Pack - Basic guide (PDF) v1.5", priceUsdCents: 2900 },
  { slug: "ai-employee-pack-advanced", lang: "en", url: `${V15}/grokbot-employee-pack-advanced-en-v1.5.pdf`, sizeBytes: 9_580_733, displayName: "① Start here: AI Agent Employee Pack - Advanced guide (PDF) v1.5", priceUsdCents: 6900 },
];

/**
 * What the script imports: for each product and language, the PDF and then the zip.
 * The order of the rows of one product and language here is the order the buyer sees them
 * in "My Downloads", so the PDF is listed before its zip.
 */
export const EMPLOYEE_PACK_V15: PackManifestRow[] =
  EMPLOYEE_PACK_V15_ZIPS.flatMap((zip, index) => [EMPLOYEE_PACK_V15_PDFS[index], zip]);

export type PackProduct = {
  id: number; slug: string; name: string; nameEn: string | null; priceUsdCents: number; status: string;
  langZhEnabled: boolean; langEnEnabled: boolean;
};

export type PackFileRow = {
  id: number; productId: number; lang: string; displayName: string; storagePath: string; fileName: string; sizeBytes: number;
  sortOrder: number;
};

/** The order "My Downloads" and the admin page list files in: sort_order, then id. */
const listedAfter = (a: { sortOrder: number; id: number }, b: { sortOrder: number; id: number }) =>
  a.sortOrder > b.sortOrder || (a.sortOrder === b.sortOrder && a.id > b.id);
const inListedOrder = <T extends { sortOrder: number; id: number }>(rows: T[]) =>
  [...rows].sort((a, b) => (listedAfter(a, b) ? 1 : listedAfter(b, a) ? -1 : 0));

export type PackImportDeps = {
  findProductBySlug(slug: string): Promise<PackProduct | null>;
  /** Every file row of one product, both languages, with its storage path. */
  listFiles(productId: number): Promise<PackFileRow[]>;
  addFile(input: {
    productId: number; lang: DigitalLang; displayName: string; storagePath: string;
    fileName: string; sizeBytes: number; contentType: string; sortOrder: number;
  }): Promise<PackFileRow>;
  /** Changes sort_order of one existing file row and no other column. False when the row is gone. */
  setFileSortOrder(fileId: number, sortOrder: number): Promise<boolean>;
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
  /** The row already registered for this file, when the action is "skip". */
  existing: PackFileRow | null;
  /** Where the file will sit among the files of its product and language once the run is done. */
  sortOrder: number | null;
  /** Set when an existing row has to move so the manifest order holds. Only sort_order changes. */
  reorder: { fileId: number; from: number; to: number } | null;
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
  // One read per product: the order planning below must see the same rows the checks saw.
  const filesByProduct = new Map<number, PackFileRow[]>();
  const filesOf = async (productId: number) => {
    if (!filesByProduct.has(productId)) filesByProduct.set(productId, (await deps.listFiles(productId)).filter(f => f.productId === productId));
    return filesByProduct.get(productId)!;
  };
  for (const row of manifest) {
    const plan: PackRowPlan = {
      row, fileName: "", action: "error", message: "", product: null, contentType: "", existing: null, sortOrder: null, reorder: null,
    };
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

    const sameName = (await filesOf(product.id)).filter(f => f.lang === row.lang && f.fileName === named.fileName);
    const existing = sameName.find(f => f.sizeBytes === row.sizeBytes);
    if (existing) {
      plan.action = "skip";
      plan.existing = existing;
      plan.message = `已存在，跳過（file id ${existing.id}）`;
      continue;
    }
    if (sameName.length) {
      plan.message = `已有同名但大小不同的檔案（file id ${sameName.map(f => f.id).join(", ")}，${sameName.map(f => bytes(f.sizeBytes)).join(", ")}），請人工處理後再跑`;
      continue;
    }
    plan.action = "add";
    plan.message = "會新增";
  }
  // With a row in error nothing will be written, so there is no order to plan.
  if (!plans.some(p => p.action === "error")) planOrder(plans, filesByProduct);
  return plans;
}

/** The rows of one product and language, in manifest order. */
function planGroups(plans: PackRowPlan[]): PackRowPlan[][] {
  const groups = new Map<string, PackRowPlan[]>();
  for (const plan of plans) groups.set(label(plan.row), [...(groups.get(label(plan.row)) ?? []), plan]);
  return [...groups.values()];
}

/**
 * Decides the sort_order of every row so that, within one product and language, the files
 * are listed to the buyer in manifest order (the PDF before its zip).
 *
 * A new file is given its position when it is inserted, so existing rows normally stay as
 * they are: a new file that must come before one already there takes the smallest
 * sort_order of that product and language minus one. An existing row is moved only when
 * it is already listed before a manifest row it must follow, and then only its sort_order
 * changes. Once the order holds, planning it again changes nothing.
 */
function planOrder(plans: PackRowPlan[], filesByProduct: Map<number, PackFileRow[]>) {
  for (const group of planGroups(plans)) {
    const { product, row } = group[0];
    // Every file of this product and language, kept up to date as rows are placed.
    const placed = (filesByProduct.get(product!.id) ?? []).filter(f => f.lang === row.lang).map(f => ({ id: f.id, sortOrder: f.sortOrder }));
    let previous: { id: number; sortOrder: number } | null = null;
    group.forEach((plan, index) => {
      if (plan.existing) {
        const at = placed.find(p => p.id === plan.existing!.id)!;
        if (previous && !listedAfter(at, previous)) {
          plan.reorder = { fileId: at.id, from: at.sortOrder, to: previous.sortOrder + 1 };
          at.sortOrder = previous.sortOrder + 1;
        }
        plan.sortOrder = at.sortOrder;
        previous = at;
        return;
      }
      const sorts = placed.map(p => p.sortOrder);
      const mustPrecedeExisting = group.slice(index + 1).some(later => later.existing);
      // Nothing to come before: last, exactly where the admin page would put a new file.
      let target = mustPrecedeExisting ? Math.min(...sorts) - 1 : Math.max(0, ...sorts) + 1;
      if (previous && target <= previous.sortOrder) target = previous.sortOrder + 1;
      plan.sortOrder = target;
      // A row inserted now gets an id above every existing one.
      previous = { id: Number.MAX_SAFE_INTEGER, sortOrder: target };
      placed.push(previous);
    });
  }
}

function printPlans(deps: Pick<PackImportDeps, "print">, plans: PackRowPlan[]) {
  for (const plan of plans) {
    const mark = plan.action === "add" ? "新增" : plan.action === "skip" ? "跳過" : "停止";
    const position = plan.action === "add" && plan.sortOrder !== null ? `（排序 ${plan.sortOrder}）` : "";
    deps.print(`[${mark}] ${label(plan.row)}  ${plan.fileName || "(檔名無法判斷)"}  ${bytes(plan.row.sizeBytes)}  ${plan.message}${position}`);
    const product = plan.product;
    if (product && plan.action !== "error" && !(plan.row.lang === "zh" ? product.langZhEnabled : product.langEnEnabled)) {
      deps.print(`       注意：${label(plan.row)} 這個語言版本目前沒有開啟，檔案會加上去，但買家買不到這個語言`);
    }
  }
  if (plans.some(p => p.action === "error")) return;
  for (const plan of plans) {
    if (plan.reorder) deps.print(`[調整排序] ${label(plan.row)}  ${plan.fileName}  file id ${plan.reorder.fileId}  排序 ${plan.reorder.from} → ${plan.reorder.to}（只改這一列的 sort_order）`);
  }
  for (const group of planGroups(plans)) {
    if (group.length < 2) continue;
    deps.print(`[順序] ${label(group[0].row)}  完成後：${group.map(p => `${p.fileName}（排序 ${p.sortOrder}）`).join(" → ")}`);
  }
}

const planErrors = (plans: PackRowPlan[]) =>
  plans.filter(p => p.action === "error").map(p => `${label(p.row)} ${p.fileName}：${p.message}`);

/**
 * Moves the existing rows that have to move, then downloads and registers every "add" row.
 * Stops at the first failure; what was done before it stays, and the next run picks up from there.
 */
async function importRows(deps: PackImportDeps, plans: PackRowPlan[]): Promise<{ added: number; reordered: number; errors: string[] }> {
  let added = 0;
  let reordered = 0;
  for (const plan of plans) {
    if (!plan.reorder) continue;
    const { fileId, from, to } = plan.reorder;
    const where = `${label(plan.row)} ${plan.fileName}`;
    let moved: boolean;
    try { moved = await deps.setFileSortOrder(fileId, to); }
    catch (err) { return { added, reordered, errors: [`${where}：調整排序失敗（${err instanceof Error ? err.name : "unknown"}）`] }; }
    if (!moved) return { added, reordered, errors: [`${where}：調整排序時找不到 file id ${fileId}，請再跑一次`] };
    reordered++;
    deps.print(`[已調整排序] ${where}  file id ${fileId}  排序 ${from} → ${to}`);
  }
  for (const plan of plans) {
    if (plan.action !== "add" || !plan.product || plan.sortOrder === null) continue;
    const { row, product } = plan;
    const where = `${label(row)} ${plan.fileName}`;
    let imported;
    try {
      imported = await importDigitalFileFromCdn(deps.importDeps, row.url);
    } catch (err) {
      // A fetch error can carry the address in its message, so only its kind is reported.
      return { added, reordered, errors: [`${where}：下載或寫入失敗（${err instanceof Error ? err.name : "unknown"}）`] };
    }
    if (!imported.ok) return { added, reordered, errors: [`${where}：${imported.message}`] };
    const { file } = imported;
    if (file.sizeBytes !== row.sizeBytes) {
      await deps.importDeps.remove(file.storagePath).catch(() => {});
      return { added, reordered, errors: [`${where}：下載到 ${bytes(file.sizeBytes)}，預期 ${bytes(row.sizeBytes)}，已刪除剛寫入的物件，沒有登記`] };
    }
    try {
      const saved = await deps.addFile({ productId: product.id, lang: row.lang, displayName: row.displayName.trim(), ...file, sortOrder: plan.sortOrder });
      added++;
      deps.print(`[已匯入] ${where}  ${bytes(file.sizeBytes)}  file id ${saved.id}  排序 ${plan.sortOrder}`);
    } catch (err) {
      await deps.importDeps.remove(file.storagePath).catch(() => {});
      return { added, reordered, errors: [`${where}：登記到資料庫失敗（${err instanceof Error ? err.name : "unknown"}），已刪除剛寫入的物件`] };
    }
  }
  return { added, reordered, errors: [] };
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
    const rows = inListedOrder((await deps.listFiles(product.id)).filter(f => f.productId === product.id))
      .sort((a, b) => (a.lang === b.lang ? 0 : a.lang === "zh" ? -1 : 1));
    if (!rows.length) deps.print("  （沒有任何檔案）");
    /** The one registered row of each manifest row, for the order check below. */
    const found = new Map<PackManifestRow, PackFileRow>();

    const expectedPrice = manifest.find(r => r.slug === slug)!.priceUsdCents;
    if (product.priceUsdCents !== expectedPrice) errors.push(`${slug}：價格是 ${product.priceUsdCents} 美分，預期 ${expectedPrice} 美分`);

    for (const file of rows) {
      const isPrivate = isIssuedDigitalStoragePath(file.storagePath);
      let line = `  file id ${file.id}  ${file.lang}  排序 ${file.sortOrder}  ${file.displayName}  ${file.fileName}  ${bytes(file.sizeBytes)}  私有儲存：${isPrivate ? "是" : "否"}`;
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
      found.set(row, file);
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

    // The order the buyer sees, per language, and whether the manifest rows keep their order in it.
    const slugRows = manifest.filter(r => r.slug === slug);
    for (const lang of [...new Set(slugRows.map(r => r.lang))]) {
      const listed = rows.filter(f => f.lang === lang);
      if (!listed.length) continue;
      deps.print(`  買家看到的順序 ${slug}/${lang}：`);
      listed.forEach((file, index) => deps.print(`    ${index + 1}. 排序 ${file.sortOrder}  file id ${file.id}  ${file.fileName}`));
      const group = slugRows.filter(r => r.lang === lang);
      // A row that is missing or duplicated is already reported above.
      if (group.length < 2 || group.some(r => !found.has(r))) continue;
      const positions = group.map(r => listed.indexOf(found.get(r)!));
      const expected = group.map(r => found.get(r)!.fileName).join(" → ");
      if (positions.some((position, index) => index > 0 && position <= positions[index - 1])) {
        errors.push(`${slug}/${lang}：順序不對，應該是 ${expected}`);
      } else {
        deps.print(`  [順序正確] ${slug}/${lang}  ${expected}`);
      }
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
      deps.print(`預演結果：會新增 ${plans.filter(p => p.action === "add").length}、已存在 ${result.skipped}、有問題 ${result.errors.length}、會調整排序 ${plans.filter(p => p.reorder).length}`);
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
        if (planErrors(fresh).length) return { added: 0, reordered: 0, skipped: 0, errors: planErrors(fresh) };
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
      deps.print(`匯入結果：新增 ${result.added}、已存在跳過 ${result.skipped}、錯誤 ${result.errors.length}、調整排序 ${locked.value.reordered}`);
    }
  }

  if (options.commit || options.verify) {
    result.errors.push(...await verifyPackImport(deps, manifest, { sha256: options.sha256 }));
    deps.print(result.errors.length ? "讀回結果：有問題，見下方" : `讀回結果：${manifest.length} 個檔案都在、大小正確、都在私有儲存、順序正確`);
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
