import assert from "node:assert/strict";
import test from "node:test";
import { prefersSimplifiedChinese } from "./employeePackLanguage";

test("mainland, Singapore and explicit Simplified scripts use Simplified", () => {
  for (const locale of ["zh-CN", "zh-SG", "zh-MY", "zh-Hans", "zh-Hans-HK", "zh_CN"]) {
    assert.equal(prefersSimplifiedChinese([locale]), true, locale);
  }
});

test("Traditional regions and explicit script take precedence", () => {
  for (const locale of ["zh-TW", "zh-HK", "zh-MO", "zh-Hant", "zh-Hant-CN"]) {
    assert.equal(prefersSimplifiedChinese([locale]), false, locale);
  }
});

test("use the first Chinese language in browser preference order", () => {
  assert.equal(prefersSimplifiedChinese(["en-US", "zh-CN", "zh-TW"]), true);
  assert.equal(prefersSimplifiedChinese(["zh-TW", "zh-CN"]), false);
});

test("non-Chinese, unspecified Chinese and missing preferences keep Traditional", () => {
  for (const locales of [[], ["en-US"], ["ja-JP"], ["zh"]]) {
    assert.equal(prefersSimplifiedChinese(locales), false);
  }
});
