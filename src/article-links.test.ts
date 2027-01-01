import { expect, test } from "vitest";
import type { Article, ArticlePart } from "./article";
import { translatedBy } from "./article-links";

test("an article finished later with another model names both, each with its own date", () => {
  const part = (aiModel?: string, translatedAt?: number): ArticlePart =>
    ({ kind: "paragraph", text: "Cats.", translation: { text: "猫。", phrases: [], aiModel, translatedAt } });
  const article: Article = {
    url: "https://example.com/cats",
    language: "zh-Hans",
    openedAt: 0,
    parts: [
      part(),
      part("model-a", new Date(2026, 2, 5, 9).getTime()),
      part("model-a", new Date(2026, 2, 5, 18).getTime()),
      part("model-b", new Date(2027, 3, 6).getTime()),
      { kind: "paragraph", text: "Not translated yet." },
    ],
  };

  const [unknown, first, second, ...others] = translatedBy(article);

  expect(unknown).not.toMatch(/\d/);
  expect(first).toContain("model-a");
  expect(first.match(/2026/g)).toHaveLength(1);
  expect(first).not.toContain("2027");
  expect(second).toContain("model-b");
  expect(second).toContain("2027");
  expect(others).toEqual([]);
});
