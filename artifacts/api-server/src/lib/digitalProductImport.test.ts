import test from "node:test";
import assert from "node:assert/strict";
import { Writable } from "node:stream";
import { importDigitalFileFromCdn, type DigitalImportDeps } from "./digitalProductImport";
import { DIGITAL_MAX_FILE_BYTES } from "./digitalProductPolicy";

/**
 * The import against a fake CDN and a fake storage. No connection is opened: `fetch` is a
 * function in this file, and every address it is asked for is recorded.
 */
const PDF = new TextEncoder().encode("%PDF-1.7 fixture body");
const SOURCE = "https://gork.b-cdn.net/staff/packs/pack-basic.pdf";

type Reply = { status?: number; headers?: Record<string, string>; body?: Uint8Array[] | null };

function world(replies: Record<string, Reply>, options: { publicHost?: boolean; failWrite?: boolean } = {}) {
  const requested: string[] = [];
  const stored = new Map<string, Buffer>();
  const removed: string[] = [];
  let seq = 0;
  const deps: DigitalImportDeps = {
    fetch: async (url, init) => {
      requested.push(url);
      assert.equal(init.redirect, "manual", "redirects are never followed automatically");
      const reply = replies[url];
      if (!reply) throw new Error("fetch failed: unexpected address");
      const chunks = reply.body === undefined ? [PDF] : reply.body;
      const body = chunks === null ? null : new ReadableStream<Uint8Array>({
        start(controller) { for (const chunk of chunks) controller.enqueue(chunk); controller.close(); },
      });
      return new Response(reply.status && reply.status >= 300 && reply.status < 400 ? null : body, { status: reply.status ?? 200, headers: reply.headers });
    },
    resolvesToPublicAddress: async () => options.publicHost ?? true,
    newStoragePath: () => `digital-products/fixture-${++seq}`,
    openWrite: storagePath => {
      const chunks: Buffer[] = [];
      return new Writable({
        write(chunk, _encoding, done) {
          if (options.failWrite) { done(new Error("storage refused the write")); return; }
          chunks.push(Buffer.from(chunk)); done();
        },
        final(done) { stored.set(storagePath, Buffer.concat(chunks)); done(); },
      });
    },
    remove: async storagePath => { removed.push(storagePath); stored.delete(storagePath); },
  };
  return { deps, requested, stored, removed };
}

test("a PDF on the CDN is copied into private storage; the result carries no trace of where it came from", async () => {
  const w = world({ [SOURCE]: { body: [PDF.slice(0, 2), PDF.slice(2)] } });
  const result = await importDigitalFileFromCdn(w.deps, SOURCE);
  assert.equal(result.ok, true);
  assert.deepEqual(result.ok && result.file, { storagePath: "digital-products/fixture-1", fileName: "pack-basic.pdf", contentType: "application/pdf", sizeBytes: PDF.length });
  assert.deepEqual([...w.stored.get("digital-products/fixture-1")!], [...PDF]);
  assert.deepEqual(w.requested, [SOURCE]);
  assert.equal(JSON.stringify(result).includes("b-cdn"), false, "the CDN address is not in what gets stored or returned");
});

test("addresses outside the CDN host are refused before any request is made", async () => {
  for (const bad of [
    "http://gork.b-cdn.net/a.pdf", "https://evil.example/a.pdf", "https://gork.b-cdn.net.evil.example/a.pdf",
    "https://gork.b-cdn.net@evil.example/a.pdf", "https://gork.b-cdn.net:8443/a.pdf", "https://169.254.169.254/a.pdf",
    "https://localhost/a.pdf", "file:///etc/passwd", "", null, 7,
  ]) {
    const w = world({});
    const result = await importDigitalFileFromCdn(w.deps, bad);
    assert.deepEqual([result.ok, !result.ok && result.status], [false, 400], String(bad));
    assert.equal(w.requested.length, 0, String(bad));
    assert.equal(w.stored.size, 0);
  }
});

test("only .pdf and .zip addresses are accepted, and the content must really be one", async () => {
  for (const name of ["page.html", "tool.exe", "noextension", "pack.pdf.js"]) {
    const w = world({});
    const result = await importDigitalFileFromCdn(w.deps, `https://gork.b-cdn.net/staff/${name}`);
    assert.equal(result.ok, false, name);
    assert.equal(w.requested.length, 0, name);
  }
  const html = world({ [SOURCE]: { body: [new TextEncoder().encode("<!DOCTYPE html><title>404</title>")] } });
  const refused = await importDigitalFileFromCdn(html.deps, SOURCE);
  assert.deepEqual([refused.ok, !refused.ok && refused.status], [false, 400]);
  assert.equal(html.stored.size, 0);
  assert.deepEqual(html.removed, ["digital-products/fixture-1"], "the partial object is cleaned up");

  const zipUrl = "https://gork.b-cdn.net/staff/pack.zip";
  const zip = world({ [zipUrl]: { body: [new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3])] } });
  const ok = await importDigitalFileFromCdn(zip.deps, zipUrl);
  assert.deepEqual(ok.ok && [ok.file.contentType, ok.file.sizeBytes], ["application/zip", 7]);

  const empty = world({ [SOURCE]: { body: [] } });
  assert.equal((await importDigitalFileFromCdn(empty.deps, SOURCE)).ok, false);
  assert.equal(empty.stored.size, 0);
});

test("redirects: followed only while they stay on the CDN host, each hop checked again, with a limit", async () => {
  const moved = "https://gork.b-cdn.net/staff/v2/pack-basic.pdf";
  const onHost = world({ [SOURCE]: { status: 302, headers: { location: "/staff/v2/pack-basic.pdf" } }, [moved]: {} });
  const ok = await importDigitalFileFromCdn(onHost.deps, SOURCE);
  assert.equal(ok.ok, true);
  assert.deepEqual(onHost.requested, [SOURCE, moved]);
  assert.equal(ok.ok && ok.file.fileName, "pack-basic.pdf");

  for (const location of [
    "https://evil.example/pack-basic.pdf", "http://gork.b-cdn.net/staff/pack-basic.pdf", "https://169.254.169.254/latest/meta-data/",
    "http://127.0.0.1:1106/credential", "//evil.example/x.pdf", "https://gork.b-cdn.net:8443/x.pdf",
  ]) {
    const w = world({ [SOURCE]: { status: 302, headers: { location } }, [location]: {} });
    const result = await importDigitalFileFromCdn(w.deps, SOURCE);
    assert.deepEqual([result.ok, !result.ok && result.status], [false, 400], location);
    assert.deepEqual(w.requested, [SOURCE], `${location} must never be requested`);
    assert.equal(w.stored.size, 0);
  }

  const loopUrl = (n: number) => `https://gork.b-cdn.net/hop/${n}/pack.pdf`;
  const loop = world(Object.fromEntries([0, 1, 2, 3, 4, 5].map(n => [loopUrl(n), { status: 301, headers: { location: loopUrl(n + 1) } }])));
  const tooMany = await importDigitalFileFromCdn(loop.deps, loopUrl(0));
  assert.equal(tooMany.ok, false);
  assert.equal(loop.requested.length, 4, "the first request plus three redirects, then stop");
});

test("a host that resolves to an internal address is refused even though its name is allowed", async () => {
  const w = world({ [SOURCE]: {} }, { publicHost: false });
  const result = await importDigitalFileFromCdn(w.deps, SOURCE);
  assert.deepEqual([result.ok, !result.ok && result.status], [false, 400]);
  assert.equal(w.requested.length, 0);
});

test("size limit of 200MB: by the declared length, and again by what actually arrives", async () => {
  const declared = world({ [SOURCE]: { headers: { "content-length": String(DIGITAL_MAX_FILE_BYTES + 1) } } });
  const tooBig = await importDigitalFileFromCdn(declared.deps, SOURCE);
  assert.deepEqual([tooBig.ok, !tooBig.ok && tooBig.status], [false, 400]);
  assert.equal(declared.stored.size, 0);

  // No length declared (or a false one): the stream is cut off as soon as it passes the limit.
  const chunk = new Uint8Array(16 * 1024 * 1024);
  chunk.set(PDF.slice(0, 4));
  let sent = 0;
  const endless = world({});
  endless.deps.fetch = async url => {
    endless.requested.push(url);
    return new Response(new ReadableStream<Uint8Array>({
      pull(controller) { sent += chunk.length; controller.enqueue(chunk); },
    }), { status: 200, headers: { "content-length": "10" } });
  };
  const cut = await importDigitalFileFromCdn(endless.deps, SOURCE);
  assert.deepEqual([cut.ok, !cut.ok && cut.status], [false, 400]);
  assert.ok(sent <= DIGITAL_MAX_FILE_BYTES + 3 * chunk.length, "reading stops at the limit");
  assert.equal(endless.stored.size, 0);
  assert.equal(endless.removed.length, 1);
});

test("a missing file or a storage failure leaves nothing behind", async () => {
  const missing = world({ [SOURCE]: { status: 404, body: [new TextEncoder().encode("not found")] } });
  const notFound = await importDigitalFileFromCdn(missing.deps, SOURCE);
  assert.deepEqual([notFound.ok, !notFound.ok && notFound.status], [false, 502]);
  assert.equal(missing.stored.size, 0);

  const broken = world({ [SOURCE]: {} }, { failWrite: true });
  await assert.rejects(importDigitalFileFromCdn(broken.deps, SOURCE), /storage refused/);
  assert.equal(broken.stored.size, 0);
  assert.deepEqual(broken.removed, ["digital-products/fixture-1"]);
});
