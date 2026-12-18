import test from "node:test";
import assert from "node:assert/strict";
import { publicLecture } from "./starterCalendar";
const now = Date.parse("2026-01-01T00:00:00Z");
const event = {
  id: "internal-id",
  status: "confirmed",
  summary: "AI幼幼班實體說明會（中）午場",
  location: "【待補】",
  organizer: { self: true },
  start: { dateTime: "2026-01-03T13:00:00+08:00" },
  end: { dateTime: "2026-01-03T15:00:00+08:00" },
  description: "internal-notes",
};
test("only projected lecture details appear on calendar", () => {
  const row = publicLecture(event, now);
  assert.equal(row?.location, "中部・地點待公布");
  assert.equal(row?.sessions[0].startsAt, "2026-01-03T05:00:00.000Z");
  assert.doesNotMatch(JSON.stringify(row), /internal|待補|remainingSeats/);
  assert.equal(
    publicLecture(
      { ...event, summary: "【幼幼班】台北免費實體講座", location: "台北市" },
      now,
    )?.location,
    "台北・台北市",
  );
});
test("private, unrelated, closed, cancelled and already started events stay hidden", () => {
  for (const change of [
    { visibility: "private" },
    { visibility: "confidential" },
    { organizer: { self: false } },
    { summary: "內部會議" },
    { status: "cancelled" },
    { status: "tentative" },
    { summary: event.summary + "已截止" },
    { summary: "取消" + event.summary },
    { start: { dateTime: "" } },
  ])
    assert.equal(publicLecture({ ...event, ...change }, now), undefined);
  assert.equal(
    publicLecture(event, Date.parse(event.start.dateTime)),
    undefined,
  );
});
