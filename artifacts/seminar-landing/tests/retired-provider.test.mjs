import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import test from "node:test";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const retired = /ewebinar|w1775097737885|ictaorg\.ewebinar\.com/i;

async function checkSources(relative) {
  const dir = path.join(root, relative);
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const next = path.join(relative, entry.name);
    if (entry.isDirectory()) {
      await checkSources(next);
    } else if (/\.(?:tsx?|html|css|json)$/.test(entry.name) &&
      !/\.(?:test|smoke)\./.test(entry.name)) {
      assert.doesNotMatch(await readFile(path.join(root, next), "utf8"), retired, next);
    }
  }
}

test("runtime sources contain no retired registration provider integration", async () => {
  for (const dir of [
    "artifacts/seminar-landing/src",
    "artifacts/student-portal/src",
    "artifacts/api-server/src",
  ]) await checkSources(dir);
  assert.doesNotMatch(
    await readFile(path.join(root, "artifacts/seminar-landing/index.html"), "utf8"),
    retired,
  );
});

test("entrepreneur registration still targets SellCase", async () => {
  const source = await readFile(
    path.join(root, "artifacts/seminar-landing/src/lib/seminar.ts"), "utf8",
  );
  assert.match(source, /https:\/\/icta-webinar\.com\/register\//);
  assert.match(source, /window\.dispatchEvent/);
  const modal = await readFile(
    path.join(root, "artifacts/seminar-landing/src/components/SeminarRegistrationModal.tsx"), "utf8",
  );
  assert.match(modal, /funnel="entrepreneur"/);
});
