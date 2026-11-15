import test from "node:test";
import assert from "node:assert/strict";
import { SignupLimiter } from "./signupLimit";

// memberAccess.ts opens a database connection on import; the rule itself is pure,
// so it is exercised here through a dynamic import guarded by a placeholder URL.
process.env.DATABASE_URL ||= "postgres://u:p@127.0.0.1:1/none";

test("a source address may create a few accounts, then is refused until the window ends", () => {
  let now = 1_000;
  const limiter = new SignupLimiter(3, 60_000, 100, () => now);
  assert.equal(limiter.allow("1.1.1.1"), true);
  assert.equal(limiter.allow("1.1.1.1"), true);
  assert.equal(limiter.allow("1.1.1.1"), true);
  assert.equal(limiter.allow("1.1.1.1"), false);
  assert.equal(limiter.allow("2.2.2.2"), true, "another address is counted on its own");
  now += 60_001;
  assert.equal(limiter.allow("1.1.1.1"), true, "the window has passed");
});

test("the limiter refuses new sources once its table is full", () => {
  const limiter = new SignupLimiter(5, 60_000, 2, () => 0);
  assert.equal(limiter.allow("a"), true);
  assert.equal(limiter.allow("b"), true);
  assert.equal(limiter.allow("c"), false);
  assert.equal(limiter.allow("a"), true, "known sources keep their own count");
});

test("a free account is not a paid member; staff, course holders and legacy tiers are", async () => {
  const { isPaidMemberFrom } = await import("./memberAccess");
  assert.equal(isPaidMemberFrom({ role: "student", courseTier: "none", enrolledCourses: 0 }), false);
  assert.equal(isPaidMemberFrom({ role: "student", courseTier: "none", enrolledCourses: 1 }), true);
  assert.equal(isPaidMemberFrom({ role: "student", courseTier: "starter", enrolledCourses: 0 }), true);
  assert.equal(isPaidMemberFrom({ role: "student", courseTier: "full", enrolledCourses: 0 }), true);
  assert.equal(isPaidMemberFrom({ role: "admin", courseTier: "none", enrolledCourses: 0 }), true);
  assert.equal(isPaidMemberFrom({ role: "sub_admin", courseTier: "none", enrolledCourses: 0 }), true);
});
