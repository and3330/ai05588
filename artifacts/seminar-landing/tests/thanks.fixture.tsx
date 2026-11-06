// Development test harness only; not an application entry or build output.
import React from "react";
import { createRoot } from "react-dom/client";
import { PhysicalClassesThanksView, type ThanksState } from "../src/pages/PhysicalClassesThanks";
import "../src/index.css";
const mode = new URLSearchParams(location.search).get("case");
const states: Record<string, ThanksState> = {
  instant: {kind: "instant", title: "AI 超級主理人免費體驗課", watchUrl: "https://icta-webinar.com/watch/test-fixture"},
  scheduled: {kind: "scheduled", title: "AI 超級主理人免費體驗課", startsAt: "2026-11-10T01:30:00Z", watchUrl: "https://icta-webinar.com/webinar/test-fixture"},
  invalid: {kind: "instant", title: "AI 超級主理人免費體驗課", watchUrl: "https://icta-webinar.com.evil.example/watch"},
  missing: {kind: "scheduled", title: "AI 超級主理人免費體驗課", startsAt: "invalid"},
};
if (import.meta.env.DEV) createRoot(document.getElementById("root")!).render(
  <main><PhysicalClassesThanksView state={states[mode ?? ""] ?? {kind: "unavailable"}} /></main>,
);
