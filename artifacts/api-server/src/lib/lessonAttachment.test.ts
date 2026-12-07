import assert from "node:assert/strict";
import test from "node:test";
import { CreateAdminContentBody, UpdateAdminContentBody } from "@workspace/api-zod";
import { lessonAttachmentError } from "./lessonAttachment";

const attachment = { type: "attachment", title: "課程教材.zip", body: "https://example.com/course.zip", orderIndex: 1 };

test("create and edit contracts accept attachment links", () => {
  assert.equal(CreateAdminContentBody.safeParse(attachment).success, true);
  assert.equal(UpdateAdminContentBody.safeParse({ ...attachment, title: "新版教材" }).success, true);
  assert.equal(UpdateAdminContentBody.partial().safeParse({ body: attachment.body }).success, true);
  assert.equal(CreateAdminContentBody.safeParse({ ...attachment, type: "unknown" }).success, false);
});

for (const body of ["https://example.com/a.pdf", "http://example.com/a.zip", "https://drive.google.com/file/d/example/view"]) {
  test(`allows external download link: ${body}`, () => {
    assert.equal(lessonAttachmentError({ ...attachment, body }), null);
  });
}

for (const body of ["javascript:alert(1)", "data:text/html,test", "file:///etc/passwd", "/relative.zip", "", "https://user:password@example.com/file"]) {
  test(`rejects unsafe or malformed link: ${body.split(":")[0]}`, () => {
    assert.ok(lessonAttachmentError({ ...attachment, body }));
  });
}

test("attachment name must be nonblank and bounded", () => {
  for (const title of ["", " ", "a".repeat(201)]) {
    assert.ok(lessonAttachmentError({ ...attachment, title }));
  }
  assert.ok(lessonAttachmentError({ ...attachment, body: "https://example.com/" + "a".repeat(4096) }));
});

test("legacy content remains unchanged", () => {
  for (const type of ["subtitle", "keypoint", "image"]) {
    assert.equal(lessonAttachmentError({ type, title: "標題", body: "原有內容" }), null);
    assert.equal(CreateAdminContentBody.safeParse({ ...attachment, type, body: "原有內容" }).success, true);
  }
});
