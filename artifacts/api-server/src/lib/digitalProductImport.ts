import type { Writable } from "node:stream";
import { finished } from "node:stream/promises";
import { once } from "node:events";
import {
  checkDigitalFile, checkDigitalImportUrl, DIGITAL_IMPORT_MAX_REDIRECTS, DIGITAL_MAX_FILE_BYTES,
  importFileName, matchesFileSignature,
} from "./digitalProductPolicy";

/**
 * Copies one file from the company CDN into the private storage of digital products.
 *
 * The address is only ever used to fetch the bytes. It is not stored, not returned and not
 * logged: once the copy exists, the buyer-facing side knows the file only by its private
 * storage path. Nothing on the CDN is changed or deleted.
 *
 * Everything that reaches outside is passed in, so the tests run this with a fake CDN and a
 * fake storage and never open a connection.
 */
export type DigitalImportDeps = {
  fetch: (url: string, init: { redirect: "manual"; signal: AbortSignal }) => Promise<Response>;
  /** False when the host resolves to a private or reserved address. */
  resolvesToPublicAddress: (url: string) => Promise<boolean>;
  newStoragePath: () => string;
  openWrite: (storagePath: string, contentType: string) => Writable;
  remove: (storagePath: string) => Promise<void>;
  timeoutMs?: number;
};

export type DigitalImportResult =
  | { ok: true; file: { storagePath: string; fileName: string; contentType: string; sizeBytes: number } }
  | { ok: false; status: 400 | 502; message: string };

export async function importDigitalFileFromCdn(deps: DigitalImportDeps, rawUrl: unknown): Promise<DigitalImportResult> {
  const first = checkDigitalImportUrl(rawUrl);
  if (!first.ok) return { ok: false, status: 400, message: first.message };
  // The name and type come from the address the admin gave, not from wherever it redirects.
  const named = checkDigitalFile({ fileName: importFileName(first.url), sizeBytes: 1 });
  if (!named.ok) return { ok: false, status: 400, message: "只能匯入 PDF 或 ZIP 檔（網址要以 .pdf 或 .zip 結尾）" };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deps.timeoutMs ?? 15 * 60_000);
  try {
    let current = first.url.toString();
    let response: Response | null = null;
    for (let hop = 0; hop <= DIGITAL_IMPORT_MAX_REDIRECTS; hop++) {
      // Every hop is held to the same rule as the first address, then checked in DNS.
      const allowed = checkDigitalImportUrl(current);
      if (!allowed.ok) return { ok: false, status: 400, message: "這個網址轉到了不允許的位置，沒有匯入" };
      if (!(await deps.resolvesToPublicAddress(current))) return { ok: false, status: 400, message: "這個網址解析到內部位址，沒有匯入" };
      const res = await deps.fetch(current, { redirect: "manual", signal: controller.signal });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        await res.body?.cancel().catch(() => {});
        if (!location) return { ok: false, status: 502, message: "來源回應不正確，沒有匯入" };
        current = new URL(location, current).toString();
        continue;
      }
      response = res;
      break;
    }
    if (!response) return { ok: false, status: 400, message: "轉址次數過多，沒有匯入" };
    if (response.status !== 200 || !response.body) {
      await response.body?.cancel().catch(() => {});
      return { ok: false, status: 502, message: `來源沒有回傳檔案（狀態 ${response.status}），請確認網址` };
    }
    const declared = Number(response.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > DIGITAL_MAX_FILE_BYTES) {
      await response.body.cancel().catch(() => {});
      return { ok: false, status: 400, message: "檔案大小不可超過 200MB" };
    }

    const storagePath = deps.newStoragePath();
    const out = deps.openWrite(storagePath, named.contentType);
    const written = finished(out);
    written.catch(() => {});
    const reader = response.body.getReader();
    let sizeBytes = 0;
    let head = new Uint8Array(0);
    let refusal: string | null = null;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value?.length) continue;
        if (head.length < 4) {
          const joined = new Uint8Array(head.length + value.length);
          joined.set(head); joined.set(value, head.length);
          head = joined.slice(0, 8);
          if (head.length >= 4 && !matchesFileSignature(named.extension, head)) { refusal = "檔案內容不是 PDF 或 ZIP，沒有匯入"; break; }
        }
        sizeBytes += value.length;
        if (sizeBytes > DIGITAL_MAX_FILE_BYTES) { refusal = "檔案大小不可超過 200MB"; break; }
        if (!out.write(value)) await Promise.race([once(out, "drain"), written]);
      }
      if (!refusal && (sizeBytes === 0 || head.length < 4)) refusal = "來源檔案是空的，沒有匯入";
      if (refusal) {
        await reader.cancel().catch(() => {});
        out.destroy();
        await deps.remove(storagePath).catch(() => {});
        return { ok: false, status: 400, message: refusal };
      }
      out.end();
      await written;
    } catch (err) {
      out.destroy();
      await deps.remove(storagePath).catch(() => {});
      throw err;
    }
    return { ok: true, file: { storagePath, fileName: named.fileName, contentType: named.contentType, sizeBytes } };
  } finally {
    clearTimeout(timer);
  }
}
