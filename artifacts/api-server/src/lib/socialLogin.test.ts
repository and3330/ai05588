import assert from "node:assert/strict";
import test from "node:test";
import { DASHBOARD, authorizeUrl, credentials, isRetryState, newTrip, openTrip, profileFromClaims, safeReturnTo, sealTrip } from "./socialLogin";

const claims = (over: object = {}) => ({ iss: "https://accounts.google.com", aud: "app", exp: Date.now() / 1000 + 60, nonce: "n", sub: "123", name: "王小明", email: "Wang@Gmail.com", email_verified: true, ...over });
const read = (over?: object) => profileFromClaims("google", claims(over), { audience: "app", nonce: "n" });

test("an ID token with any wrong claim is refused", () => {
  assert.equal(read().subject, "123");
  for (const bad of [{ iss: "https://evil.example" }, { aud: "other" }, { exp: Date.now() / 1000 - 1 }, { nonce: "x" }, { nonce: undefined }, { sub: "" }, { exp: undefined }]) assert.throws(() => read(bad), JSON.stringify(bad));
});

test("only mailboxes Google runs are trusted without a code; LINE never is", () => {
  assert.equal(read().trustedEmail, "wang@gmail.com");
  assert.equal(read({ email: "a@company.tw", hd: "company.tw" }).trustedEmail, "a@company.tw");
  assert.equal(read({ email: "a@yahoo.com.tw" }).trustedEmail, null);
  assert.equal(read({ email: "a@evil-gmail.com" }).trustedEmail, null);
  assert.equal(read({ email_verified: false }).trustedEmail, null);
  assert.equal(profileFromClaims("line", claims({ iss: "https://access.line.me" }), { audience: "app", nonce: "n" }).trustedEmail, null);
});

test("the trip cookie only opens unchanged, for its own provider and state", () => {
  const trip = newTrip("line", DASHBOARD), sealed = sealTrip(trip);
  assert.equal(openTrip(sealed, "line", trip.state)?.nonce, trip.nonce);
  assert.equal(openTrip(sealed, "google", trip.state), null);
  assert.equal(openTrip(sealed, "line", "other"), null);
  assert.equal(openTrip(sealed, "line", undefined), null);
  assert.equal(openTrip(undefined, "line", trip.state), null);
  assert.equal(openTrip(`${Buffer.from(JSON.stringify({ ...trip, returnTo: "https://evil.example" })).toString("base64url")}.${sealed.split(".")[1]}`, "line", trip.state), null);
  const old = { ...trip, expiresAt: Date.now() - 1 };
  assert.equal(openTrip(sealTrip(old), "line", trip.state), null);
});

test("people are only ever sent back to this site", () => {
  for (const bad of [undefined, "", "https://evil.example/oauth/authorize", "//evil.example/physical-classes/checkout", "/\\evil.example/oauth/authorize", "/student-portal/admin", "javascript:alert(1)"]) assert.equal(safeReturnTo(bad), DASHBOARD, String(bad));
  assert.equal(safeReturnTo("/physical-classes/checkout?cohort=3"), "/physical-classes/checkout?cohort=3");
});

test("a provider needs both keys, and LINE Login does not use the messaging channel's", () => {
  process.env.LINE_CHANNEL_SECRET = "messaging";
  process.env.LINE_LOGIN_CHANNEL_ID = "42";
  assert.equal(credentials("line"), null);
  process.env.LINE_LOGIN_CHANNEL_SECRET = "s";
  assert.deepEqual(credentials("line"), { id: "42", secret: "s" });
  const first = new URL(authorizeUrl(newTrip("line", DASHBOARD))), again = newTrip("line", DASHBOARD, true);
  assert.equal(first.searchParams.get("disable_auto_login"), null);
  assert.ok(isRetryState(again.state));
  assert.equal(new URL(authorizeUrl(again)).searchParams.get("disable_auto_login"), "true");
});
