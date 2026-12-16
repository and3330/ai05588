import test from "node:test";
import assert from "node:assert/strict";
import { starterAddonTerms, starterPriceInOrderTwd } from "./multiCoursePricing";

test("幼幼班 alone keeps its own price", () => {
  assert.equal(starterPriceInOrderTwd({}, 1, 3280), 3280);
});

test("幼幼班 next to one other course costs the add-on price", () => {
  assert.equal(starterPriceInOrderTwd({}, 2, 3280), 1000, "default add-on price");
  assert.equal(starterPriceInOrderTwd({ starterAddonPriceTwd: 500 }, 2, 3280), 500);
  assert.equal(starterPriceInOrderTwd({ starterAddonPriceTwd: 5000 }, 2, 3280), 3280, "never above its own price");
});

test("幼幼班 is free once the order reaches the threshold, itself included", () => {
  assert.equal(starterPriceInOrderTwd({}, 3, 3280), 0, "two other courses plus 幼幼班");
  assert.equal(starterPriceInOrderTwd({}, 4, 3280), 0);
  assert.equal(starterPriceInOrderTwd({ starterFreeFromCourses: 4 }, 3, 3280), 1000);
  assert.equal(starterPriceInOrderTwd({ starterFreeFromCourses: 4 }, 4, 3280), 0);
});

test("invalid stored terms fall back to the defaults", () => {
  assert.deepEqual(starterAddonTerms({ starterAddonPriceTwd: -1, starterFreeFromCourses: 1 }), { addonPriceTwd: 1000, freeFromCourses: 3 });
  assert.deepEqual(starterAddonTerms({ starterAddonPriceTwd: "1000", starterFreeFromCourses: 2.5 }), { addonPriceTwd: 1000, freeFromCourses: 3 });
  assert.deepEqual(starterAddonTerms({ starterAddonPriceTwd: 0, starterFreeFromCourses: 2 }), { addonPriceTwd: 0, freeFromCourses: 2 });
});
