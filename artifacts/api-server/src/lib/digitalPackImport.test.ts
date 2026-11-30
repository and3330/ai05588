import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Readable, Writable } from "node:stream";
import {
  checkProbeBase, EMPLOYEE_PACK_V15, EMPLOYEE_PACK_V15_PDFS, EMPLOYEE_PACK_V15_ZIPS, parsePackImportArgs, planPackImport,
  runPackImport, withoutAddresses,
  type PackFileRow, type PackImportDeps, type PackManifestRow, type PackProduct,
} from "./digitalPackImport";
import { checkDigitalImportUrl, DIGITAL_SEED_PRODUCTS, isIssuedDigitalStoragePath, newDigitalStoragePath } from "./digitalProductPolicy";

/**
 * The pack import against a fake database, a fake CDN and a fake storage. No connection is
 * opened: `fetch` is a function in this file and every address it is asked for is recorded.
 */
const zipOf = (length: number, fill: number) => {
  const body = new Uint8Array(length).fill(fill);
  body.set([0x50, 0x4b, 0x03, 0x04]);
  return body;
};

const pdfOf = (length: number, fill: number) => {
  const body = new Uint8Array(length).fill(fill);
  body.set(new TextEncoder().encode("%PDF-1.7"));
  return body;
};

/** The real four zip rows, with small stand-in sizes so the fake CDN can serve them. */
const SIZES = [64, 96, 80, 112];
const MANIFEST: PackManifestRow[] = EMPLOYEE_PACK_V15_ZIPS.map((row, i) => ({ ...row, sizeBytes: SIZES[i] }));
/** The real four PDF rows, and the full list the script runs: per product and language, the PDF and then the zip. */
const PDF_SIZES = [72, 104, 88, 120];
const PDFS: PackManifestRow[] = EMPLOYEE_PACK_V15_PDFS.map((row, i) => ({ ...row, sizeBytes: PDF_SIZES[i] }));
const FULL: PackManifestRow[] = MANIFEST.flatMap((zip, i) => [PDFS[i], zip]);

function world(options: {
  manifest?: PackManifestRow[];
  products?: PackProduct[];
  /** Bytes the fake CDN serves per address; defaults to a zip of the size the manifest expects. */
  served?: Record<string, Uint8Array | null>;
  lockHeld?: boolean;
  failAddFile?: boolean;
  probeStatus?: number;
} = {}) {
  const manifest = options.manifest ?? MANIFEST;
  const products: PackProduct[] = options.products ?? DIGITAL_SEED_PRODUCTS.map((p, i) => ({
    id: i + 1, slug: p.slug, name: p.name, nameEn: p.nameEn, priceUsdCents: p.priceUsdCents, status: "draft",
    langZhEnabled: true, langEnEnabled: true,
  }));
  const productsBefore = JSON.stringify(products);
  const files: PackFileRow[] = [];
  const stored = new Map<string, Buffer>();
  const requested: string[] = [];
  const removed: string[] = [];
  const probed: string[] = [];
  const moves: Array<{ fileId: number; sortOrder: number }> = [];
  const out: string[] = [];
  let lockCalls = 0;
  let nextId = 100;

  const deps: PackImportDeps = {
    findProductBySlug: async slug => products.find(p => p.slug === slug) ?? null,
    listFiles: async productId => files.filter(f => f.productId === productId),
    addFile: async input => {
      if (options.failAddFile) throw new Error("insert failed for https://gork.b-cdn.net/secret.zip");
      const row: PackFileRow = { id: nextId++, ...input };
      files.push(row);
      return row;
    },
    setFileSortOrder: async (fileId, sortOrder) => {
      moves.push({ fileId, sortOrder });
      const row = files.find(f => f.id === fileId);
      if (row) row.sortOrder = sortOrder;
      return Boolean(row);
    },
    importDeps: {
      fetch: async (url, init) => {
        requested.push(url);
        assert.equal(init.redirect, "manual");
        const row = manifest.find(r => r.url === url);
        const body = options.served && url in options.served ? options.served[url] : row ? (url.endsWith(".pdf") ? pdfOf : zipOf)(row.sizeBytes, manifest.indexOf(row) + 1) : null;
        if (!body) return new Response(null, { status: 404 });
        return new Response(new ReadableStream<Uint8Array>({ start(c) { c.enqueue(body); c.close(); } }), { status: 200 });
      },
      resolvesToPublicAddress: async () => true,
      newStoragePath: newDigitalStoragePath,
      openWrite: storagePath => {
        const chunks: Buffer[] = [];
        return new Writable({
          write(chunk, _encoding, done) { chunks.push(Buffer.from(chunk)); done(); },
          final(done) { stored.set(storagePath, Buffer.concat(chunks)); done(); },
        });
      },
      remove: async storagePath => { removed.push(storagePath); stored.delete(storagePath); },
    },
    statObject: async storagePath => stored.has(storagePath) ? { sizeBytes: stored.get(storagePath)!.length } : null,
    openObject: storagePath => Readable.from([stored.get(storagePath)!]),
    probe: options.probeStatus === undefined ? undefined : async path => { probed.push(path); return options.probeStatus!; },
    withLock: async fn => {
      lockCalls++;
      if (options.lockHeld) return { locked: false };
      return { locked: true, value: await fn() };
    },
    print: line => { out.push(line); },
  };
  const run = (flags: Partial<{ commit: boolean; verify: boolean; sha256: boolean }> = {}) =>
    runPackImport(deps, manifest, { commit: false, verify: false, sha256: false, ...flags });
  return { deps, run, manifest, products, productsBefore, files, stored, requested, removed, probed, moves, out, lockCalls: () => lockCalls };
}

/** The state round 6 leaves behind: the four zips imported, no PDF yet. The world then runs the full list. */
async function withZipsImported() {
  const w = world({ manifest: FULL });
  const first = await runPackImport(w.deps, MANIFEST, { commit: true, verify: false, sha256: false });
  assert.deepEqual(first, { ok: true, added: 4, skipped: 0, errors: [] });
  w.requested.length = 0;
  w.out.length = 0;
  return w;
}

/** File names of one product and language in the order "My Downloads" lists them: sort_order, then id. */
const listedNames = (files: PackFileRow[], productId: number, lang: string) =>
  files.filter(f => f.productId === productId && f.lang === lang)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id).map(f => f.fileName);

/** Nothing printed or returned may show where a file came from. */
function assertNoAddress(w: ReturnType<typeof world>, result?: unknown) {
  const text = `${w.out.join("\n")}\n${JSON.stringify(result ?? "")}`;
  for (const needle of ["://", "b-cdn", "gork", "/packs/"]) assert.equal(text.includes(needle), false, `output must not contain "${needle}"`);
}

test("the v1.5 zip rows are the four the owner asked for: two products, two languages each", () => {
  const EMPLOYEE_PACK_V15 = EMPLOYEE_PACK_V15_ZIPS;
  assert.deepEqual(EMPLOYEE_PACK_V15.map(r => [r.slug, r.lang, r.sizeBytes, r.priceUsdCents]), [
    ["ai-employee-pack-basic", "zh", 5_112_405, 2900],
    ["ai-employee-pack-advanced", "zh", 9_763_605, 6900],
    ["ai-employee-pack-basic", "en", 4_557_456, 2900],
    ["ai-employee-pack-advanced", "en", 8_931_492, 6900],
  ]);
  assert.deepEqual(EMPLOYEE_PACK_V15.map(r => r.url.split("/").pop()), [
    "grokbot-employee-pack-basic-zh-v1.5.zip", "grokbot-employee-pack-advanced-zh-v1.5.zip",
    "grokbot-employee-pack-basic-en-v1.5.zip", "grokbot-employee-pack-advanced-en-v1.5.zip",
  ]);
  assert.deepEqual(EMPLOYEE_PACK_V15.map(r => r.displayName), [
    "AI Agent 員工包｜初階版（中文版）v1.5", "AI Agent 員工包｜進階版（中文版）v1.5",
    "AI Agent Employee Pack - Basic (English) v1.5", "AI Agent Employee Pack - Advanced (English) v1.5",
  ]);
  for (const row of EMPLOYEE_PACK_V15) {
    assert.equal(checkDigitalImportUrl(row.url).ok, true);
    assert.equal(row.url.startsWith("https://gork.b-cdn.net/packs/grokbot-employee-pack/v1.5/"), true);
    // The prices are the seed's own: the script checks them and never writes them.
    assert.equal(DIGITAL_SEED_PRODUCTS.find(p => p.slug === row.slug)?.priceUsdCents, row.priceUsdCents);
  }
  assert.equal(new Set(EMPLOYEE_PACK_V15.map(r => `${r.slug}/${r.lang}`)).size, 4);
});

test("dry run (the default): lists four additions, downloads nothing, writes nothing, takes no lock", async () => {
  for (const manifest of [MANIFEST, EMPLOYEE_PACK_V15_ZIPS]) {
    const w = world({ manifest });
    const result = await w.run();
    assert.deepEqual(result, { ok: true, added: 0, skipped: 0, errors: [] });
    assert.equal(w.requested.length, 0, "no request to the CDN");
    assert.equal(w.stored.size, 0);
    assert.equal(w.files.length, 0);
    assert.equal(w.lockCalls(), 0);
    assert.equal(w.out.filter(l => l.startsWith("[新增]")).length, 4);
    assert.match(w.out.join("\n"), /dry-run/);
    assert.match(w.out.join("\n"), /會新增 4、已存在 0、有問題 0/);
    assert.match(w.out.join("\n"), /ai-employee-pack-basic\/zh {2}grokbot-employee-pack-basic-zh-v1\.5\.zip/);
    assert.equal(JSON.stringify(w.products), w.productsBefore);
    assertNoAddress(w, result);
  }
});

test("--commit adds the four files to the two existing products, then reads them back", async () => {
  const w = world({ probeStatus: 401 });
  const result = await w.run({ commit: true, sha256: true });
  assert.deepEqual(result, { ok: true, added: 4, skipped: 0, errors: [] });
  assert.deepEqual(w.requested, MANIFEST.map(r => r.url), "each address is fetched exactly once");
  assert.equal(w.lockCalls(), 1);

  assert.deepEqual(w.files.map(f => [f.productId, f.lang, f.fileName, f.sizeBytes, f.displayName]), [
    [1, "zh", "grokbot-employee-pack-basic-zh-v1.5.zip", 64, "AI Agent 員工包｜初階版（中文版）v1.5"],
    [2, "zh", "grokbot-employee-pack-advanced-zh-v1.5.zip", 96, "AI Agent 員工包｜進階版（中文版）v1.5"],
    [1, "en", "grokbot-employee-pack-basic-en-v1.5.zip", 80, "AI Agent Employee Pack - Basic (English) v1.5"],
    [2, "en", "grokbot-employee-pack-advanced-en-v1.5.zip", 112, "AI Agent Employee Pack - Advanced (English) v1.5"],
  ]);
  for (const file of w.files) {
    assert.equal(isIssuedDigitalStoragePath(file.storagePath), true, "stored under the private folder");
    assert.equal(w.stored.get(file.storagePath)?.length, file.sizeBytes);
    assert.equal((file as PackFileRow & { contentType: string }).contentType, "application/zip");
    // What goes into the database carries no trace of the source.
    assert.equal(JSON.stringify(file).includes("b-cdn"), false);
  }
  assert.equal(w.removed.length, 0);

  // Two products stay two products, still drafts at the same price.
  assert.equal(JSON.stringify(w.products), w.productsBefore);

  const text = w.out.join("\n");
  assert.match(text, /匯入結果：新增 4、已存在跳過 0、錯誤 0/);
  assert.match(text, /商品 id 1 {2}ai-employee-pack-basic {2}AI Agent 員工包｜初階版 {2}2900 美分 {2}狀態 draft/);
  assert.match(text, /商品 id 2 {2}ai-employee-pack-advanced {2}AI Agent 員工包｜進階版 {2}6900 美分 {2}狀態 draft/);
  assert.equal(w.out.filter(l => /^ {2}file id \d+ .*私有儲存：是 {2}sha256 [0-9a-f]{64}$/.test(l)).length, 4);
  assert.equal(w.out.filter(l => l.includes("[檢查通過]") && l.includes("401／401")).length, 4);
  assert.match(text, /讀回結果：4 個檔案都在、大小正確、都在私有儲存/);
  // Both public storage routes were asked for each file.
  assert.equal(w.probed.length, 8);
  assert.equal(w.probed.every(p => /^\/api\/storage\/(public-)?objects\/digital-products\/[0-9a-f-]{36}$/.test(p)), true);
  assertNoAddress(w, result);
});

test("running it again adds nothing: no download, no new row, no new object", async () => {
  const w = world();
  await w.run({ commit: true });
  const snapshot = JSON.stringify(w.files);
  const objects = [...w.stored.keys()];

  const dry = await w.run();
  assert.deepEqual(dry, { ok: true, added: 0, skipped: 4, errors: [] });

  const again = await w.run({ commit: true });
  assert.deepEqual(again, { ok: true, added: 0, skipped: 4, errors: [] });
  assert.equal(w.requested.length, 4, "still only the four requests of the first run");
  assert.equal(JSON.stringify(w.files), snapshot);
  assert.deepEqual([...w.stored.keys()], objects);
  assert.equal(JSON.stringify(w.products), w.productsBefore);
  assert.equal(w.out.filter(l => l.startsWith("[跳過]") && l.includes("已存在")).length, 8);
  assertNoAddress(w, again);
});

test("a run that stopped half-way is finished by the next one, without repeating what was done", async () => {
  const third = MANIFEST[2];
  const w = world({ served: { [third.url]: null } });
  const first = await w.run({ commit: true });
  assert.equal(first.ok, false);
  assert.equal(first.added, 2, "the two rows before the failing one stay");
  assert.equal(w.files.length, 2);
  assert.equal(w.requested.length, 3, "stops at the first failure");
  assert.match(first.errors.join("\n"), /ai-employee-pack-basic\/en .*狀態 404/);
  assertNoAddress(w, first);

  const healthy = world();
  healthy.files.push(...w.files);
  for (const [path, body] of w.stored) healthy.stored.set(path, body);
  const second = await healthy.run({ commit: true });
  assert.deepEqual(second, { ok: true, added: 2, skipped: 2, errors: [] });
  assert.equal(healthy.files.length, 4);
  assert.deepEqual(healthy.requested, [MANIFEST[2].url, MANIFEST[3].url]);
});

test("a download whose size is not the expected one is deleted and reported, and nothing is registered", async () => {
  const second = MANIFEST[1];
  const w = world({ served: { [second.url]: zipOf(second.sizeBytes - 1, 9) } });
  const result = await w.run({ commit: true });
  assert.equal(result.ok, false);
  assert.equal(result.added, 1);
  assert.match(result.errors.join("\n"), /ai-employee-pack-advanced\/zh grokbot-employee-pack-advanced-zh-v1\.5\.zip：下載到 95 bytes，預期 96 bytes，已刪除剛寫入的物件/);
  assert.equal(w.removed.length, 1, "the object just written is removed");
  assert.equal(w.stored.size, 1, "only the first, correct file is left in storage");
  assert.equal(w.files.length, 1);
  assert.equal(w.requested.length, 2, "rows after the bad one are not fetched");
  assert.equal(w.out.some(l => l.startsWith("[錯誤]")), true);
  assertNoAddress(w, result);

  // The same when the source sends something that is not a zip at all.
  const html = world({ served: { [MANIFEST[0].url]: new TextEncoder().encode("<!DOCTYPE html><title>Not found</title>".padEnd(64, " ")) } });
  const refused = await html.run({ commit: true });
  assert.equal(refused.ok, false);
  assert.equal(html.files.length, 0);
  assert.equal(html.stored.size, 0);
});

test("a price that is not the expected one stops the whole run before any download; the price is not touched", async () => {
  for (const commit of [false, true]) {
    const w = world();
    w.products[1].priceUsdCents = 5900;
    const before = JSON.stringify(w.products);
    const result = await w.run({ commit });
    assert.equal(result.ok, false);
    assert.equal(result.added, 0);
    assert.equal(result.errors.length, 2, "both languages of that product");
    assert.match(result.errors[0], /ai-employee-pack-advanced\/zh .*價格不符：資料庫是 5900 美分，預期 6900 美分/);
    assert.equal(w.requested.length, 0);
    assert.equal(w.files.length, 0, "the other product is not imported either");
    assert.equal(w.stored.size, 0);
    assert.equal(w.lockCalls(), 0);
    assert.equal(JSON.stringify(w.products), before, "the script never writes a price");
    assert.equal(w.out.filter(l => l.startsWith("[停止]")).length, 2);
    assertNoAddress(w, result);
  }
});

test("a product that does not exist is an error; the script never creates one", async () => {
  for (const commit of [false, true]) {
    const w = world({ products: [{ id: 1, slug: "ai-employee-pack-basic", name: "AI Agent 員工包｜初階版", nameEn: null, priceUsdCents: 2900, status: "draft", langZhEnabled: true, langEnEnabled: true }] });
    const result = await w.run({ commit });
    assert.equal(result.ok, false);
    assert.equal(result.errors.length, 2);
    assert.match(result.errors[0], /ai-employee-pack-advanced\/zh .*找不到這個商品/);
    assert.equal(w.products.length, 1);
    assert.equal(w.requested.length, 0);
    assert.equal(w.files.length, 0);
    assertNoAddress(w, result);
  }
  // The dependency list has no way to create or change a product at all.
  const source = fs.readFileSync(new URL("digitalPackImport.ts", import.meta.url), "utf8");
  const script = fs.readFileSync(new URL("../scripts/importDigitalPackFiles.ts", import.meta.url), "utf8");
  for (const forbidden of ["adminCreateProduct", "adminUpdateProduct", "adminSetStatus", "seedDigitalProducts", "adminDeleteFile"]) {
    assert.equal(source.includes(forbidden), false, forbidden);
    assert.equal(script.includes(forbidden), false, forbidden);
  }
});

test("an address outside the allow-list is refused before anything is downloaded, and the admin import's own check is not bypassed", async () => {
  for (const bad of [
    "https://evil.example/packs/grokbot-employee-pack-basic-zh-v1.5.zip", "http://gork.b-cdn.net/packs/a.zip",
    "https://gork.b-cdn.net.evil.example/a.zip", "https://gork.b-cdn.net@evil.example/a.zip", "https://gork.b-cdn.net:8443/a.zip",
    "https://169.254.169.254/a.zip", "https://gork.b-cdn.net/packs/tool.exe",
  ]) {
    for (const commit of [false, true]) {
      const manifest = MANIFEST.map((row, i) => i === 0 ? { ...row, url: bad } : row);
      const w = world({ manifest });
      const result = await w.run({ commit });
      assert.equal(result.ok, false, bad);
      assert.equal(result.errors.length, 1, bad);
      assert.equal(w.requested.length, 0, `${bad} must never be requested, and neither are the good rows`);
      assert.equal(w.files.length, 0);
      assert.equal(w.stored.size, 0);
      const text = `${w.out.join("\n")}\n${JSON.stringify(result)}`;
      assert.equal(text.includes("evil.example") || text.includes("169.254") || text.includes("://"), false, bad);
    }
  }

  // The pack script uses the admin import unchanged, so the allow-list is the same one.
  const source = fs.readFileSync(new URL("digitalPackImport.ts", import.meta.url), "utf8");
  assert.match(source, /await importDigitalFileFromCdn\(deps\.importDeps, row\.url\)/);
  assert.equal(/DIGITAL_IMPORT_HOST\s*=/.test(source), false, "no second allow-list");
  const script = fs.readFileSync(new URL("../scripts/importDigitalPackFiles.ts", import.meta.url), "utf8");
  for (const reused of ["adminAddFile", "newDigitalStoragePath", "writeDigitalObject", "deleteDigitalObject", "findProductBySlug", "assertPublicUrl"]) {
    assert.equal(script.includes(reused), true, reused);
  }
});

test("same file name with a different size is a conflict, not a second copy", async () => {
  const w = world();
  w.files.push({ id: 7, productId: 1, lang: "zh", displayName: "old", storagePath: newDigitalStoragePath(), fileName: "grokbot-employee-pack-basic-zh-v1.5.zip", sizeBytes: 63, sortOrder: 1 });
  // Same name on the other language or the other product is unrelated.
  w.files.push({ id: 8, productId: 1, lang: "en", displayName: "x", storagePath: newDigitalStoragePath(), fileName: "grokbot-employee-pack-basic-zh-v1.5.zip", sizeBytes: 64, sortOrder: 1 });
  const result = await w.run({ commit: true });
  assert.equal(result.ok, false);
  assert.match(result.errors.join("\n"), /已有同名但大小不同的檔案（file id 7，63 bytes）/);
  assert.equal(result.errors.length, 1);
  assert.equal(w.requested.length, 0);
  assert.equal(w.files.length, 2);
});

test("a second run started while one is in progress does nothing", async () => {
  const w = world({ lockHeld: true });
  const result = await w.run({ commit: true });
  assert.equal(result.ok, false);
  assert.match(result.errors.join("\n"), /另一個匯入正在執行/);
  assert.equal(w.requested.length, 0);
  assert.equal(w.files.length, 0);

  // The decision is made again once the lock is held: rows the other run added meanwhile are skipped.
  const raced = world();
  const donor = world();
  await donor.run({ commit: true });
  const inner = raced.deps.withLock;
  raced.deps.withLock = async fn => {
    raced.files.push(...donor.files);
    for (const [path, body] of donor.stored) raced.stored.set(path, body);
    return inner(fn);
  };
  const late = await runPackImport(raced.deps, MANIFEST, { commit: true, verify: false, sha256: false });
  assert.deepEqual(late, { ok: true, added: 0, skipped: 4, errors: [] });
  assert.equal(raced.requested.length, 0);
  assert.equal(raced.files.length, 4, "no duplicate rows");
});

test("a failed database insert removes the object that was just written and hides the error text", async () => {
  const w = world({ failAddFile: true });
  const result = await w.run({ commit: true });
  assert.equal(result.ok, false);
  assert.equal(w.stored.size, 0);
  assert.equal(w.removed.length, 1);
  assert.match(result.errors[0], /登記到資料庫失敗（Error）/);
  assertNoAddress(w, result);
});

test("--verify alone reads back and reports what is missing, duplicated, misplaced or the wrong size", async () => {
  const empty = world();
  const none = await empty.run({ verify: true });
  assert.equal(none.ok, false);
  assert.equal(none.errors.filter(e => e.includes("資料庫沒有這個檔案")).length, 4);
  assert.equal(empty.requested.length, 0, "verify never downloads");
  assert.equal(empty.lockCalls(), 0);
  assert.equal(empty.out.some(l => l.includes("dry-run")), false);

  const w = world();
  await w.run({ commit: true });
  w.out.length = 0;
  const good = await w.run({ verify: true });
  assert.deepEqual(good, { ok: true, added: 0, skipped: 0, errors: [] });
  assert.equal(w.out.filter(l => l.includes("[檢查通過]") && l.includes("未檢查")).length, 4);
  assert.equal(w.requested.length, 4);

  // Object gone from storage.
  w.stored.delete(w.files[0].storagePath);
  // Object there but truncated.
  w.stored.set(w.files[1].storagePath, Buffer.alloc(5));
  // Registered twice.
  w.files.push({ ...w.files[2], id: 999, storagePath: newDigitalStoragePath() });
  // Path outside the private folder.
  w.files[3].storagePath = "public/grokbot.zip";
  const bad = await w.run({ verify: true });
  assert.equal(bad.ok, false);
  const text = bad.errors.join("\n");
  assert.match(text, /basic\/zh .*私有儲存裡沒有這個物件/);
  assert.match(text, /advanced\/zh .*私有儲存裡是 5 bytes，預期 96 bytes/);
  assert.match(text, /basic\/en .*資料庫有 2 筆重複/);
  assert.match(text, /advanced\/en .*儲存路徑不在私有資料夾/);
  assert.equal(bad.errors.length, 4);
  assert.equal(w.out.some(l => l.includes("私有儲存：否")), true);
  assert.equal(w.out.join("\n").includes("public/grokbot.zip"), false, "storage paths are not printed");
});

test("the public storage routes must refuse a signed-out request; anything else fails the read-back", async () => {
  for (const [status, ok] of [[401, true], [403, true], [404, true], [200, false], [206, false], [302, false]] as const) {
    const w = world({ probeStatus: status });
    const result = await w.run({ commit: true });
    assert.equal(result.ok, ok, String(status));
    assert.equal(result.errors.filter(e => e.includes("公開路徑回應")).length, ok ? 0 : 4, String(status));
  }
});

test("output never shows an address, whatever ends up in a message", () => {
  assert.equal(withoutAddresses("failed https://gork.b-cdn.net/packs/x.zip (ECONNRESET)"), "failed [網址已隱藏] (ECONNRESET)");
  assert.equal(withoutAddresses("postgres://user:pw@host/db and http://127.0.0.1:1/x"), "[網址已隱藏] and [網址已隱藏]");
  assert.equal(withoutAddresses("ai-employee-pack-basic/zh grokbot-employee-pack-basic-zh-v1.5.zip 5,112,405 bytes"), "ai-employee-pack-basic/zh grokbot-employee-pack-basic-zh-v1.5.zip 5,112,405 bytes");
});

test("command line: dry run unless --commit; unknown options are refused; the probe only talks to this machine", () => {
  assert.deepEqual(parsePackImportArgs([]), { ok: true, commit: false, verify: false, sha256: false, allowProduction: false, probeBase: null });
  assert.deepEqual(parsePackImportArgs(["--", "--commit"]), { ok: true, commit: true, verify: false, sha256: false, allowProduction: false, probeBase: null });
  assert.deepEqual(parsePackImportArgs(["--verify", "--sha256", "--probe-base=http://localhost:8080/"]),
    { ok: true, commit: false, verify: true, sha256: true, allowProduction: false, probeBase: "http://localhost:8080" });
  for (const bad of [["--comit"], ["commit"], ["--commit=1"], ["--dry-run=false"], ["--sha256"], ["--probe-base=http://localhost:8080"],
    ["--verify", "--probe-base=https://noncodingai.com"], ["--verify", "--probe-base=http://localhost:8080/api"], ["--verify", "--probe-base=http://u:p@localhost:1"]]) {
    assert.equal(parsePackImportArgs(bad).ok, false, bad.join(" "));
  }
  assert.equal(checkProbeBase("http://127.0.0.1:5000"), "http://127.0.0.1:5000");
  assert.equal(checkProbeBase("http://169.254.169.254"), null);
  assert.equal(checkProbeBase("https://localhost:8080"), null);

  // The script refuses --commit outside the development workspace unless told otherwise.
  const script = fs.readFileSync(new URL("../scripts/importDigitalPackFiles.ts", import.meta.url), "utf8");
  assert.match(script, /args\.commit && !isDevelopmentWorkspace\(process\.env\) && !args\.allowProduction/);
  assert.equal(/\.env|dotenv/.test(script.replace(/process\.env/g, "")), false, "reads no .env file");
});

test("planning reads only: one row per manifest line, each with its own verdict", async () => {
  const w = world();
  w.products[0].langEnEnabled = false;
  const plans = await planPackImport(w.deps, [...MANIFEST, MANIFEST[0], { ...MANIFEST[1], displayName: " " }]);
  assert.deepEqual(plans.map(p => p.action), ["add", "add", "add", "add", "error", "error"]);
  assert.match(plans[4].message, /重複的列/);
  assert.match(plans[5].message, /顯示名稱/);
  assert.equal(w.requested.length, 0);
  assert.equal(w.files.length, 0);
  // A language that is switched off is pointed out, not silently imported.
  await w.run();
  assert.equal(w.out.filter(l => l.includes("這個語言版本目前沒有開啟")).length, 1);
});

// ---------- Round 7: a PDF per product and language, listed before its zip ----------

test("the full v1.5 list: per product and language the PDF to read first, then the zip; the zip rows are untouched", () => {
  assert.equal(EMPLOYEE_PACK_V15.length, 8);
  assert.deepEqual(EMPLOYEE_PACK_V15_PDFS.map(r => [r.slug, r.lang, r.sizeBytes, r.priceUsdCents]), [
    ["ai-employee-pack-basic", "zh", 6_402_713, 2900],
    ["ai-employee-pack-advanced", "zh", 11_291_204, 6900],
    ["ai-employee-pack-basic", "en", 4_967_255, 2900],
    ["ai-employee-pack-advanced", "en", 9_580_733, 6900],
  ]);
  assert.deepEqual(EMPLOYEE_PACK_V15_PDFS.map(r => r.displayName), [
    "① 先看這份：AI Agent 員工包｜初階版 操作手冊（PDF）v1.5", "① 先看這份：AI Agent 員工包｜進階版 操作手冊（PDF）v1.5",
    "① Start here: AI Agent Employee Pack - Basic guide (PDF) v1.5", "① Start here: AI Agent Employee Pack - Advanced guide (PDF) v1.5",
  ]);
  for (let i = 0; i < 4; i++) {
    const [pdf, zip] = [EMPLOYEE_PACK_V15[i * 2], EMPLOYEE_PACK_V15[i * 2 + 1]];
    assert.equal(pdf, EMPLOYEE_PACK_V15_PDFS[i]);
    assert.equal(zip, EMPLOYEE_PACK_V15_ZIPS[i], "the zip row is the round-6 row itself, display name included");
    assert.deepEqual([pdf.slug, pdf.lang, pdf.priceUsdCents], [zip.slug, zip.lang, zip.priceUsdCents]);
    // Same folder, same name as the zip, only the extension differs.
    assert.equal(pdf.url, zip.url.replace(/\.zip$/, ".pdf"));
    assert.equal(checkDigitalImportUrl(pdf.url).ok, true);
  }
  // The script runs the full list.
  const script = fs.readFileSync(new URL("../scripts/importDigitalPackFiles.ts", import.meta.url), "utf8");
  assert.match(script, /\}, EMPLOYEE_PACK_V15, \{ commit: args\.commit/);
  assert.match(script, /setFileSortOrder: adminSetFileSortOrder/);
});

test("zips already imported, dry run: four PDFs to add, four zips already there, the order shown, nothing touched", async () => {
  const w = await withZipsImported();
  const snapshot = JSON.stringify(w.files);
  const result = await w.run();
  assert.deepEqual(result, { ok: true, added: 0, skipped: 4, errors: [] });
  const text = w.out.join("\n");
  assert.match(text, /預演結果：會新增 4、已存在 4、有問題 0、會調整排序 0/);
  assert.equal(w.out.filter(l => l.startsWith("[新增]") && l.includes(".pdf") && l.includes("會新增（排序 0）")).length, 4);
  assert.equal(w.out.filter(l => l.startsWith("[跳過]") && l.includes(".zip") && l.includes("已存在")).length, 4);
  assert.equal(w.out.filter(l => l.startsWith("[調整排序]")).length, 0);
  assert.match(text, /\[順序\] ai-employee-pack-basic\/zh {2}完成後：grokbot-employee-pack-basic-zh-v1\.5\.pdf（排序 0） → grokbot-employee-pack-basic-zh-v1\.5\.zip（排序 1）/);
  assert.equal(w.out.filter(l => l.startsWith("[順序]")).length, 4);
  assert.equal(w.requested.length, 0);
  assert.equal(w.moves.length, 0);
  assert.equal(JSON.stringify(w.files), snapshot);
  assert.equal(w.stored.size, 4);
  assertNoAddress(w, result);
});

test("zips already imported, --commit: only the PDFs are downloaded, each lands before its zip, the zip rows do not change", async () => {
  const w = await withZipsImported();
  const zipsBefore = JSON.stringify(w.files);
  const result = await w.run({ commit: true });
  assert.deepEqual(result, { ok: true, added: 4, skipped: 4, errors: [] });
  assert.deepEqual(w.requested, PDFS.map(r => r.url), "the zips are not downloaded again");
  assert.equal(w.moves.length, 0, "no existing row is moved");
  assert.equal(JSON.stringify(w.files.slice(0, 4)), zipsBefore);
  assert.equal(w.files.length, 8);
  assert.equal(w.stored.size, 8);

  const added = w.files.slice(4) as Array<PackFileRow & { contentType: string }>;
  assert.deepEqual(added.map(f => [f.productId, f.lang, f.fileName, f.sizeBytes, f.sortOrder, f.contentType, f.displayName]), [
    [1, "zh", "grokbot-employee-pack-basic-zh-v1.5.pdf", 72, 0, "application/pdf", "① 先看這份：AI Agent 員工包｜初階版 操作手冊（PDF）v1.5"],
    [2, "zh", "grokbot-employee-pack-advanced-zh-v1.5.pdf", 104, 0, "application/pdf", "① 先看這份：AI Agent 員工包｜進階版 操作手冊（PDF）v1.5"],
    [1, "en", "grokbot-employee-pack-basic-en-v1.5.pdf", 88, 0, "application/pdf", "① Start here: AI Agent Employee Pack - Basic guide (PDF) v1.5"],
    [2, "en", "grokbot-employee-pack-advanced-en-v1.5.pdf", 120, 0, "application/pdf", "① Start here: AI Agent Employee Pack - Advanced guide (PDF) v1.5"],
  ]);
  for (const file of added) assert.equal(isIssuedDigitalStoragePath(file.storagePath), true);
  for (const [productId, level] of [[1, "basic"], [2, "advanced"]] as const) {
    for (const lang of ["zh", "en"]) {
      assert.deepEqual(listedNames(w.files, productId, lang),
        [`grokbot-employee-pack-${level}-${lang}-v1.5.pdf`, `grokbot-employee-pack-${level}-${lang}-v1.5.zip`]);
    }
  }

  const text = w.out.join("\n");
  assert.match(text, /匯入結果：新增 4、已存在跳過 4、錯誤 0、調整排序 0/);
  // The read-back prints the order the buyer sees and checks it.
  assert.match(text, / {2}買家看到的順序 ai-employee-pack-basic\/zh：\n {4}1\. 排序 0 {2}file id 104 {2}grokbot-employee-pack-basic-zh-v1\.5\.pdf\n {4}2\. 排序 1 {2}file id 100 {2}grokbot-employee-pack-basic-zh-v1\.5\.zip/);
  assert.equal(w.out.filter(l => l.includes("買家看到的順序")).length, 4);
  assert.equal(w.out.filter(l => l.includes("[順序正確]")).length, 4);
  assert.equal(w.out.filter(l => l.includes("[檢查通過]")).length, 8);
  assert.match(text, /讀回結果：8 個檔案都在、大小正確、都在私有儲存、順序正確/);
  assert.equal(JSON.stringify(w.products), w.productsBefore);
  assertNoAddress(w, result);
});

test("running the full list again: eight already there, nothing downloaded, no sort_order changes", async () => {
  const w = await withZipsImported();
  await w.run({ commit: true });
  const snapshot = JSON.stringify(w.files);
  const objects = [...w.stored.keys()];
  w.out.length = 0;

  const dry = await w.run();
  assert.deepEqual(dry, { ok: true, added: 0, skipped: 8, errors: [] });
  assert.match(w.out.join("\n"), /預演結果：會新增 0、已存在 8、有問題 0、會調整排序 0/);

  const again = await w.run({ commit: true });
  assert.deepEqual(again, { ok: true, added: 0, skipped: 8, errors: [] });
  assert.match(w.out.join("\n"), /匯入結果：新增 0、已存在跳過 8、錯誤 0、調整排序 0/);
  assert.equal(w.requested.length, 4, "still only the four PDF requests of the first run");
  assert.equal(w.moves.length, 0);
  assert.equal(JSON.stringify(w.files), snapshot);
  assert.deepEqual([...w.stored.keys()], objects);
  assertNoAddress(w, again);
});

test("on a database with no files yet the full list adds eight, PDF first", async () => {
  const w = world({ manifest: FULL });
  const dry = await w.run();
  assert.match(w.out.join("\n"), /預演結果：會新增 8、已存在 0、有問題 0、會調整排序 0/);
  assert.deepEqual(dry, { ok: true, added: 0, skipped: 0, errors: [] });
  const result = await w.run({ commit: true });
  assert.deepEqual(result, { ok: true, added: 8, skipped: 0, errors: [] });
  assert.deepEqual(w.files.map(f => [f.fileName.slice(-3), f.sortOrder]), [["pdf", 1], ["zip", 2], ["pdf", 1], ["zip", 2], ["pdf", 1], ["zip", 2], ["pdf", 1], ["zip", 2]]);
  assert.deepEqual(listedNames(w.files, 2, "en"), ["grokbot-employee-pack-advanced-en-v1.5.pdf", "grokbot-employee-pack-advanced-en-v1.5.zip"]);
  assert.equal(w.moves.length, 0);
});

test("a PDF goes before every file already listed for that language, not only before the zip", async () => {
  const w = await withZipsImported();
  // Somebody put another file in front of the basic zh zip by hand.
  w.files.push({ id: 50, productId: 1, lang: "zh", displayName: "bonus", storagePath: newDigitalStoragePath(), fileName: "bonus.pdf", sizeBytes: 9, sortOrder: -3 });
  const before = JSON.stringify(w.files);
  const result = await w.run({ commit: true });
  assert.equal(result.ok, true);
  assert.deepEqual(listedNames(w.files, 1, "zh"), ["grokbot-employee-pack-basic-zh-v1.5.pdf", "bonus.pdf", "grokbot-employee-pack-basic-zh-v1.5.zip"]);
  assert.equal(w.files.find(f => f.fileName === "grokbot-employee-pack-basic-zh-v1.5.pdf")?.sortOrder, -4);
  assert.equal(JSON.stringify(w.files.slice(0, 5)), before, "no existing row changed");
  assert.equal(w.moves.length, 0);
});

test("PDF and zip both there but in the wrong order: only the zip's sort_order is changed, once", async () => {
  // The PDFs were added after the zips from the admin page, which puts a new file last.
  const w = await withZipsImported();
  const donor = world({ manifest: FULL });
  await runPackImport(donor.deps, PDFS, { commit: true, verify: false, sha256: false });
  for (const [index, pdf] of donor.files.entries()) w.files.push({ ...pdf, id: 200 + index, sortOrder: 2 });
  for (const [path, body] of donor.stored) w.stored.set(path, body);
  assert.deepEqual(listedNames(w.files, 1, "zh"), ["grokbot-employee-pack-basic-zh-v1.5.zip", "grokbot-employee-pack-basic-zh-v1.5.pdf"]);

  // Read-back alone reports the order.
  const check = await w.run({ verify: true });
  assert.equal(check.ok, false);
  assert.equal(check.errors.filter(e => e.includes("順序不對")).length, 4);
  assert.match(check.errors.join("\n"), /ai-employee-pack-basic\/zh：順序不對，應該是 grokbot-employee-pack-basic-zh-v1\.5\.pdf → grokbot-employee-pack-basic-zh-v1\.5\.zip/);
  w.out.length = 0;

  // The dry run announces the change and makes none.
  const before = JSON.stringify(w.files);
  const dry = await w.run();
  assert.deepEqual(dry, { ok: true, added: 0, skipped: 8, errors: [] });
  assert.match(w.out.join("\n"), /預演結果：會新增 0、已存在 8、有問題 0、會調整排序 4/);
  assert.equal(w.out.filter(l => /^\[調整排序\] .*\.zip {2}file id \d+ {2}排序 1 → 3（只改這一列的 sort_order）$/.test(l)).length, 4);
  assert.equal(JSON.stringify(w.files), before);
  assert.equal(w.moves.length, 0);

  const withoutSort = (rows: PackFileRow[]) => JSON.stringify(rows.map(({ sortOrder: _sortOrder, ...rest }) => rest));
  const columns = withoutSort(w.files);
  const result = await w.run({ commit: true });
  assert.deepEqual(result, { ok: true, added: 0, skipped: 8, errors: [] });
  assert.match(w.out.join("\n"), /匯入結果：新增 0、已存在跳過 8、錯誤 0、調整排序 4/);
  assert.deepEqual(w.moves, [{ fileId: 100, sortOrder: 3 }, { fileId: 101, sortOrder: 3 }, { fileId: 102, sortOrder: 3 }, { fileId: 103, sortOrder: 3 }], "only the four zip rows");
  assert.equal(withoutSort(w.files), columns, "no other column changed");
  assert.equal(w.files.filter(f => f.fileName.endsWith(".pdf")).every(f => f.sortOrder === 2), true, "the PDF rows stay where they were");
  assert.deepEqual(listedNames(w.files, 1, "zh"), ["grokbot-employee-pack-basic-zh-v1.5.pdf", "grokbot-employee-pack-basic-zh-v1.5.zip"]);
  assert.equal(w.requested.length, 0);

  // Once the order holds, another run moves nothing.
  const after = JSON.stringify(w.files);
  const again = await w.run({ commit: true });
  assert.equal(again.ok, true);
  assert.equal(w.moves.length, 4);
  assert.equal(JSON.stringify(w.files), after);
  assertNoAddress(w, again);

  // Same sort_order with the PDF's id lower is already the right order for the buyer: left alone.
  const tie = await withZipsImported();
  tie.files.push({ ...donor.files[0], id: 5, sortOrder: 1 });
  tie.stored.set(donor.files[0].storagePath, donor.stored.get(donor.files[0].storagePath)!);
  const plans = await planPackImport(tie.deps, FULL);
  assert.deepEqual(plans.slice(0, 2).map(p => [p.action, p.reorder]), [["skip", null], ["skip", null]]);
});

test("a PDF whose size is not the expected one is deleted and reported; it is not registered and the zips stay", async () => {
  const bad = PDFS[1];
  const w = await withZipsImported();
  w.deps.importDeps.fetch = async url => {
    w.requested.push(url);
    const row = FULL.find(r => r.url === url)!;
    const body = pdfOf(url === bad.url ? row.sizeBytes + 3 : row.sizeBytes, 7);
    return new Response(new ReadableStream<Uint8Array>({ start(c) { c.enqueue(body); c.close(); } }), { status: 200 });
  };
  const zipsBefore = JSON.stringify(w.files);
  const result = await w.run({ commit: true });
  assert.equal(result.ok, false);
  assert.equal(result.added, 1);
  assert.match(result.errors.join("\n"), /ai-employee-pack-advanced\/zh grokbot-employee-pack-advanced-zh-v1\.5\.pdf：下載到 107 bytes，預期 104 bytes，已刪除剛寫入的物件，沒有登記/);
  assert.equal(w.removed.length, 1);
  assert.equal(w.stored.size, 5, "four zips and the one good PDF");
  assert.equal(w.files.length, 5);
  assert.equal(w.files.some(f => f.fileName === "grokbot-employee-pack-advanced-zh-v1.5.pdf"), false);
  assert.equal(JSON.stringify(w.files.slice(0, 4)), zipsBefore);
  assert.deepEqual(w.requested, [PDFS[0].url, PDFS[1].url], "no zip is requested, and the rows after the bad one are not fetched");
  assertNoAddress(w, result);

  // A zip served under a .pdf name is refused as well.
  const fake = await withZipsImported();
  fake.deps.importDeps.fetch = async () => {
    const body = zipOf(72, 1);
    return new Response(new ReadableStream<Uint8Array>({ start(c) { c.enqueue(body); c.close(); } }), { status: 200 });
  };
  const refused = await fake.run({ commit: true });
  assert.equal(refused.ok, false);
  assert.equal(fake.files.length, 4);
  assert.equal(fake.stored.size, 4);
});

test("the position is written through one narrow call; products, prices and statuses stay out of reach", () => {
  const store = fs.readFileSync(new URL("digitalProductStore.ts", import.meta.url), "utf8");
  // adminSetFileSortOrder writes sort_order and nothing else, on one row.
  assert.match(store, /export async function adminSetFileSortOrder\(fileId: number, sortOrder: number\) \{\s+const \[row\] = await db\.update\(files\)\.set\(\{ sortOrder \}\)\.where\(eq\(files\.id, fileId\)\)/);
  const source = fs.readFileSync(new URL("digitalPackImport.ts", import.meta.url), "utf8");
  assert.equal(source.includes("adminReorderFiles"), false);
  assert.equal(/@workspace\/db|drizzle/.test(source), false, "the rules never reach the database themselves");
});
