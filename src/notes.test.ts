import { expect, test } from "vitest";
import type { ArticlePart } from "./article";
import { findPart } from "./notes";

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

test("a note isn't put on other words when its paragraph has changed", () => {
  expect(findPart([part("Title", "标题"), part("Yes.", "對。")], place)).toBe(-1);
  expect(findPart([part("Title", "标题"), part("Yes, sir.", "是，先生。")], place)).toBe(-1);
  expect(findPart([part("Title", "标题"), part("Yes.")], place)).toBe(-1);
});
