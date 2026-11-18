import { test } from "node:test";
import assert from "node:assert/strict";
import { batchCohortForms, regionOf } from "./cohort-regions";
import type { Cohort } from "./cohorts";

test("classes are grouped by the city their address starts with", () => {
  assert.equal(regionOf({ location: "新北市板橋區民權路302巷17號" }), "north");
  assert.equal(regionOf({ location: "臺中市西屯區" }), "central");
  assert.equal(regionOf({ location: "高雄市前鎮區" }), "south");
  assert.equal(regionOf({ location: "花蓮市" }), "other");
  assert.equal(regionOf({ location: "ZOOM", deliveryMode: "live" }), "live");
});

test("a batch copy keeps the template's times and gaps, moved to each row's first day", () => {
  const template = {
    id: 1, courseId: 7, courseTitle: "幼幼班", name: "台北班", location: "新北市板橋區", deliveryMode: "physical",
    newStudentPriceTwd: 2980, alumniPriceTwd: 2980, capacity: 20, status: "open", version: 3, notes: null,
    signupDeadline: "2026-12-02T09:18:00.000Z",
    sessions: [
      { startsAt: "2026-12-03T01:30:00.000Z", endsAt: "2026-12-03T08:30:00.000Z" },
      { startsAt: "2026-12-10T01:30:00.000Z", endsAt: "2026-12-10T08:30:00.000Z" },
    ],
  } as unknown as Cohort;
  const [taichung] = batchCohortForms(template, [{ name: "台中班", location: "台中市西區", firstDate: "2027-01-05", capacity: "" }]);
  assert.equal(taichung.name, "台中班");
  assert.equal(taichung.location, "台中市西區");
  assert.equal(taichung.status, "draft");
  assert.equal(taichung.capacity, "20");
  assert.equal(taichung.newStudentPriceTwd, "2980");
  assert.deepEqual(taichung.sessions, [
    { startsAt: "2027-01-05T09:30", endsAt: "2027-01-05T16:30" },
    { startsAt: "2027-01-12T09:30", endsAt: "2027-01-12T16:30" },
  ]);
  assert.equal(taichung.signupDeadline, "2027-01-04T17:18");
});
