import {
  EMPLOYEE_PACK_V15, PACK_IMPORT_USAGE, parsePackImportArgs, runPackImport, withoutAddresses,
} from "../lib/digitalPackImport";
import { isDevelopmentWorkspace, newDigitalStoragePath } from "../lib/digitalProductPolicy";

/**
 * Puts the "AI Agent 員工包 v1.5" files on the two existing digital products: per product and
 * language, the PDF to read first and then the zip (eight files).
 *
 *   pnpm --filter @workspace/api-server run digital:import-pack              (dry run)
 *   pnpm --filter @workspace/api-server run digital:import-pack --commit     (import, then read back)
 *   pnpm --filter @workspace/api-server run digital:import-pack --verify     (read back only)
 *
 * Safe to repeat: a file that is already there is skipped. It adds files, and at most moves
 * the position (sort_order) of a file it lists so the PDF comes before its zip; products,
 * prices and statuses are never created or changed. The rules are in lib/digitalPackImport.ts;
 * this file only connects them to the database, the private storage and the network.
 */
const args = parsePackImportArgs(process.argv.slice(2));
if (!args.ok) {
  console.error(args.message);
  console.error(PACK_IMPORT_USAGE);
  process.exit(2);
}
if (args.commit && !isDevelopmentWorkspace(process.env) && !args.allowProduction) {
  console.error("這裡不是開發環境，沒有執行。確定要在這個環境匯入的話，加上 --allow-production 再跑一次。");
  process.exit(2);
}

// Loaded only now, so a mistyped option is reported without opening a database connection.
const { db, pool } = await import("@workspace/db");
const { sql } = await import("drizzle-orm");
const { adminAddFile, adminListFileRows, adminSetFileSortOrder, digitalStore } = await import("../lib/digitalProductStore");
const { deleteDigitalObject, openDigitalObject, statDigitalObject, writeDigitalObject } = await import("../lib/digitalProductStorage");
const { assertPublicUrl } = await import("../lib/seoCheck");

const probeBase = args.probeBase;
let exitCode = 1;
try {
  const result = await runPackImport({
    findProductBySlug: slug => digitalStore.findProductBySlug(slug),
    listFiles: adminListFileRows,
    addFile: adminAddFile,
    setFileSortOrder: adminSetFileSortOrder,
    importDeps: {
      fetch: (url, init) => fetch(url, init),
      resolvesToPublicAddress: async url => (await assertPublicUrl(url)).ok,
      newStoragePath: newDigitalStoragePath,
      openWrite: writeDigitalObject,
      remove: deleteDigitalObject,
    },
    statObject: statDigitalObject,
    openObject: openDigitalObject,
    probe: probeBase ? async path => {
      const response = await fetch(`${probeBase}${path}`, { redirect: "manual" });
      await response.body?.cancel().catch(() => {});
      return response.status;
    } : undefined,
    // Held until the run ends; the transaction itself writes nothing.
    withLock: fn => db.transaction(async tx => {
      const got = await tx.execute(sql`SELECT pg_try_advisory_xact_lock(hashtext('digital-pack-import')) AS locked`);
      if (got.rows[0]?.locked !== true) return { locked: false as const };
      return { locked: true as const, value: await fn() };
    }),
    print: line => console.log(line),
  }, EMPLOYEE_PACK_V15, { commit: args.commit, verify: args.verify, sha256: args.sha256 });
  exitCode = result.ok ? 0 : 1;
} catch (err) {
  // Database and storage errors only; still, nothing that looks like an address is printed.
  console.error(withoutAddresses(`匯入腳本中斷：${err instanceof Error ? `${err.name}: ${err.message}` : "unknown"}`));
} finally {
  await pool.end().catch(() => {});
}
process.exit(exitCode);
