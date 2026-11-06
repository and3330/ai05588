import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeAttribution } from "./funnelAttribution";

test("keeps allow-listed first-party attribution", () => {
  assert.deepEqual(sanitizeAttribution({
    journey_id: "j_0123456789abcdef0123456789abcdef", utm_source: "meta", utm_medium: "paid_social",
    utm_campaign: "120200000000000001", fbclid: "IwAR0abc_-1", landing_path: "/physical-classes",
  }), {
    journey_id: "j_0123456789abcdef0123456789abcdef", utm_source: "meta", utm_medium: "paid_social",
    utm_campaign: "120200000000000001", fbclid: "IwAR0abc_-1", landing_path: "/physical-classes",
  });
});

test("drops PII, unknown keys, malformed ids and non-objects", () => {
  assert.equal(sanitizeAttribution(undefined), undefined);
  assert.equal(sanitizeAttribution("utm_source=x"), undefined);
  assert.equal(sanitizeAttribution([{ utm_source: "x" }]), undefined);
  assert.deepEqual(sanitizeAttribution({
    utm_source: "a@b.com", utm_medium: "0912-345-678", utm_term: "+886 912 345 678", utm_content: "x%40y.com",
    email: "x@y.z", phone: "0912345678", journey_id: "not-a-journey", landing_path: "/p?email=x", fbclid: "<script>",
    utm_campaign: "spring",
  }), { utm_campaign: "spring" });
  assert.equal(sanitizeAttribution({ utm_source: "x".repeat(400) })?.utm_source?.length, 150);
});
