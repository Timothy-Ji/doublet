import { expect, test } from "vitest";
import type { ArticlePart } from "./article";
import { findPart, findQuote } from "./notes";

const part = (text: string, chinese?: string): ArticlePart => ({
  kind: "paragraph",
  text,
  translation: chinese ? { text: chinese, phrases: [] } : undefined,
});
const place = { part: 1, original: "Yes.", start: 0, quote: "是" };

test("a note follows its paragraph when the site adds one before it", () => {
  expect(findPart([part("New.", "新。"), part("Title", "标题"), part("Yes.", "是的。")], place)).toBe(2);
});

test("a note on a repeated paragraph stays on the one it was written for", () => {
  const parts = [part("Yes.", "是的。"), part("Yes.", "是的。"), part("Yes.", "是的。")];
  expect(findPart(parts, place)).toBe(1);
});

test("a note isn't put on another paragraph when the site has changed its own", () => {
  expect(findPart([part("Title", "标题"), part("Yes, sir.", "是，先生。")], place)).toBe(-1);
});

test("a note stays with its paragraph when that is translated again", () => {
  expect(findPart([part("Title"), part("Yes.")], place)).toBe(1);
  expect(findPart([part("Title", "标题"), part("Yes.", "对。")], place)).toBe(1);
});

test("a note marks its own words in a new translation, and no others", () => {
  const cat = { part: 0, original: "The cat saw a cat.", start: 5, quote: "猫" };
  expect(findQuote("猫看见了一只猫。", cat)).toBe(6);
  expect(findQuote("这猫看见了另外的一只猫。", cat)).toBe(1);
  expect(findQuote("猫咪睡了。", cat)).toBe(0);
  expect(findQuote("它睡了。", cat)).toBe(-1);
});
