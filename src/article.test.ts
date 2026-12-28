import { expect, test } from "vitest";
import { keepTranslations, type ArticlePart } from "./article";

test("keeps the translations of unchanged parts when the site edits the article", () => {
  const translation = { text: "猫很小。", phrases: [] };
  const saved: ArticlePart[] = [
    { kind: "paragraph", text: "The cat is tiny.", translation },
    { kind: "paragraph", text: "It sleep all day.", translation: { text: "它整天睡觉。", phrases: [] } },
  ];
  const edited: ArticlePart[] = [
    { kind: "paragraph", text: "Updated on Monday." },
    { kind: "paragraph", text: "The cat is tiny." },
    { kind: "paragraph", text: "It sleeps all day." },
  ];
  expect(keepTranslations(edited, saved).map((part) => part.translation)).toEqual([undefined, translation, undefined]);
});
