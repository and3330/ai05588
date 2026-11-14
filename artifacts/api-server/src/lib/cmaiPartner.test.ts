import test from "node:test";
import assert from "node:assert/strict";
import { closestSize, parseDataUrl, refundForJob, ownerRefFor } from "./cmaiPartner";

const SIZES = [
  { size: "2048x2048", width: 2048, height: 2048 },
  { size: "1776x2368", width: 1776, height: 2368 },
  { size: "2368x1776", width: 2368, height: 1776 },
  { size: "1024x1024", width: 1024, height: 1024 },
];

test("a full set costs nothing back, a partial one the missing images, a failure everything", () => {
  assert.equal(refundForJob({ status: "succeeded", results: [{ url: "a" }, { url: "b" }] }, 2, 5), 0);
  assert.equal(refundForJob({ status: "succeeded", results: [{ url: "a" }] }, 4, 5), 15);
  assert.equal(refundForJob({ status: "failed", results: [] }, 4, 5), 20);
});

test("a job that is still running refunds nothing, and extra results never refund below zero", () => {
  assert.equal(refundForJob({ status: "processing", results: [] }, 2, 5), 0);
  assert.equal(refundForJob({ status: "queued", results: [] }, 2, 5), 0);
  assert.equal(refundForJob({ status: "succeeded", results: [{ url: "a" }, { url: "b" }, { url: "c" }] }, 2, 5), 0);
});

test("a size the partner lists is kept; others map to the closest shape", () => {
  assert.equal(closestSize("2048x2048", SIZES), "2048x2048");
  assert.equal(closestSize("1024x1536", SIZES), "1776x2368");
  assert.equal(closestSize("1536x1024", SIZES), "2368x1776");
  assert.equal(closestSize("nonsense", SIZES), "2048x2048");
  assert.equal(closestSize("1280x720", []), "2048x2048");
});

test("only real image data URLs are accepted for upload", () => {
  assert.equal(parseDataUrl("data:image/png;base64,aGk=")?.mime, "image/png");
  assert.equal(parseDataUrl("data:image/png;base64,aGk=")?.bytes.toString(), "hi");
  assert.equal(parseDataUrl("data:text/html;base64,aGk="), null);
  assert.equal(parseDataUrl("http://example.test/a.png"), null);
});

test("each student has their own owner_ref", () => {
  assert.notEqual(ownerRefFor(5), ownerRefFor(6));
  assert.match(ownerRefFor(5), /^[A-Za-z0-9_-]+$/);
});
