import test from "node:test";
import assert from "node:assert/strict";
import { seminarCard, seminarOfferTerms, seminarStaffPriceTwd, SEMINAR_OFFER_DEFAULTS, SEMINAR_OFFER_KEY } from "./seminarOffer";

test("unset or broken settings fall back to the defaults", () => {
  assert.deepEqual(seminarOfferTerms(undefined), SEMINAR_OFFER_DEFAULTS);
  assert.deepEqual(seminarOfferTerms({ enabled: false, entrepreneurPriceTwd: -1, staffPriceTwd: 9900, bundlePriceTwd: "x", giftCourseSlugs: ["vibecoding"] }),
    { ...SEMINAR_OFFER_DEFAULTS, enabled: false, staffPriceTwd: 9900 });
  assert.deepEqual(seminarOfferTerms({ giftCourseSlugs: [] }).giftCourseSlugs, []);
  assert.deepEqual(seminarOfferTerms({ giftCourseSlugs: ["ai-starter"] }).giftCourseSlugs, ["ai-starter"]);
});

test("the three plans are 2,980, 18,800 and 39,800, and the two single-course cards are hidden unless the owner says otherwise", () => {
  // Settings saved before these fields existed get the same defaults.
  const old = seminarOfferTerms({ enabled: true, entrepreneurPriceTwd: 8800, staffPriceTwd: 12800, bundlePriceTwd: 18800, giftCourseSlugs: [] });
  assert.equal(old.starterPriceTwd, 2980);
  assert.deepEqual([SEMINAR_OFFER_DEFAULTS.starterPriceTwd, SEMINAR_OFFER_DEFAULTS.middlePriceTwd, SEMINAR_OFFER_DEFAULTS.bundlePriceTwd], [2980, 18800, 39800]);
  assert.deepEqual(SEMINAR_OFFER_DEFAULTS.giftCourseSlugs, ["ai-starter", "ai-middle", "ai-video"]);
  // Prices saved for the old plans live under another key and are never read for these.
  assert.notEqual(SEMINAR_OFFER_KEY, "seminar_offer");
  assert.deepEqual(old.hiddenCards, ["entrepreneur", "staff"]);
  assert.deepEqual(seminarOfferTerms({ hiddenCards: [] }).hiddenCards, []);
  assert.deepEqual(seminarOfferTerms({ hiddenCards: ["starter"], starterPriceTwd: 1500 }), { ...SEMINAR_OFFER_DEFAULTS, hiddenCards: ["starter"], starterPriceTwd: 1500 });
  assert.deepEqual(seminarOfferTerms({ hiddenCards: ["nope"] }).hiddenCards, ["entrepreneur", "staff"]);
  assert.deepEqual(seminarOfferTerms({ hiddenCards: ["staff", "staff"] }).hiddenCards, ["entrepreneur", "staff"]);
  assert.equal(seminarOfferTerms({ starterPriceTwd: 0 }).starterPriceTwd, 2980);
});

test("the 幼幼班 card is its class-voucher plan alone", () => {
  const plan = "ai-starter-physical";
  assert.equal(seminarCard([{ planCode: plan }], undefined, plan), "starter");
  // Without a voucher plan to sell, the online plan, a class date, an add-on, a second course or a bundle code: not a card.
  assert.equal(seminarCard([{ planCode: plan }], undefined), null);
  assert.equal(seminarCard([{ planCode: plan }], undefined, null), null);
  assert.equal(seminarCard([{ planCode: "ai-starter-online" }], undefined, plan), null);
  assert.equal(seminarCard([{ planCode: plan, cohortId: 2 }], undefined, plan), null);
  assert.equal(seminarCard([{ planCode: plan, addonIds: [1] }], undefined, plan), null);
  assert.equal(seminarCard([{ planCode: plan, companions: [{}] }], undefined, plan), null);
  assert.equal(seminarCard([{ planCode: plan }, { planCode: "ai-staff-monthly-live-year" }], undefined, plan), null);
  assert.equal(seminarCard([{ planCode: plan }], "entrepreneur-staff-live", plan), null);
  assert.equal(seminarCard([{ planCode: "vibe02" }], undefined, plan), "entrepreneur");
});

test("the 中學班 card is its class-voucher plan alone", () => {
  const starter = "ai-starter-physical", middle = "ai-middle-physical";
  assert.equal(seminarCard([{ planCode: middle }], undefined, starter, middle), "middle");
  assert.equal(seminarCard([{ planCode: middle }], undefined, starter), null);
  assert.equal(seminarCard([{ planCode: middle, cohortId: 1 }], undefined, starter, middle), null);
  assert.equal(seminarCard([{ planCode: middle, addonIds: [1] }], undefined, starter, middle), null);
  assert.equal(seminarCard([{ planCode: middle }, { planCode: starter }], undefined, starter, middle), null);
  assert.equal(seminarCard([{ planCode: middle }], "entrepreneur-staff-live", starter, middle), null);
  assert.equal(seminarCard([{ planCode: starter }], undefined, starter, middle), "starter");
});

test("an order is one of the page's cards or nothing", () => {
  const monthly = { planCode: "ai-staff-monthly-live-year" };
  assert.equal(seminarCard([{ planCode: "vibe02" }], undefined), "entrepreneur");
  assert.equal(seminarCard([{ planCode: "ai-staff-package-physical" }, monthly], undefined), "staff");
  assert.equal(seminarCard([{ planCode: "ai-staff-package-live", cohortId: 3 }], undefined), "staff");
  assert.equal(seminarCard([{ planCode: "ai-staff-package-live" }, monthly], "entrepreneur-staff-live"), "bundle");
  // Not a card: another course, two courses, add-ons, a bundle code for the other mode, a class date on AI 創業家.
  assert.equal(seminarCard([{ planCode: "ai-video-online" }], undefined), null);
  assert.equal(seminarCard([{ planCode: "vibe02" }, { planCode: "ai-staff-package-live" }], undefined), null);
  assert.equal(seminarCard([{ planCode: "vibe02", addonIds: [1] }], undefined), null);
  assert.equal(seminarCard([{ planCode: "ai-staff-package-live" }, monthly], "entrepreneur-staff-physical"), null);
  assert.equal(seminarCard([{ planCode: "vibe02" }], "entrepreneur-staff-live"), null);
  assert.equal(seminarCard([{ planCode: "vibe02", cohortId: 1 }], undefined), null);
  assert.equal(seminarCard([{ planCode: "vibe02" }, monthly], undefined), null);
});

test("a returning student never pays more than their own package price", () => {
  const offer = SEMINAR_OFFER_DEFAULTS;
  assert.equal(seminarStaffPriceTwd(offer, false, 9800), 12800);
  assert.equal(seminarStaffPriceTwd(offer, true, 9800), 9800);
  assert.equal(seminarStaffPriceTwd(offer, true, 15800), 12800);
  assert.equal(seminarStaffPriceTwd(offer, true, null), 12800);
});
