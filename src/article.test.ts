import { expect, test, vi } from "vitest";
import { findChinese, isStrayLine, keepTranslations, onTextChanged, removeTranslations, type Article, type ArticlePart } from "./article";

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

test("recognizes Chinese and its kind, but not Japanese or English with some Chinese in it", () => {
  const find = (...texts: string[]) => findChinese(texts.map((text) => ({ kind: "paragraph", text })));
  expect(find("这家公司说，新的 JavaScript 工具会在明年发布。")).toBe("zh-Hans");
  expect(find("這家公司說，新的 JavaScript 工具會在明年發布。")).toBe("zh-Hant");
  expect(find("東京都は新型車両の運行計画を発表した。")).toBeUndefined();
  expect(find("The word 猫 means cat, and 狗 means dog in Chinese.")).toBeUndefined();
});

test("keeps Chinese paragraphs, which have no spaces between words, but drops stray lines", () => {
  expect(isStrayLine("猫在旧桥上睡了一整天。")).toBe(false);
  expect(isStrayLine("他说：“不行。”")).toBe(false);
  expect(isStrayLine("猫在旧桥上睡了一整天，直到太阳下山")).toBe(false);
  expect(isStrayLine("4小时前")).toBe(true);
  expect(isStrayLine("4 hours ago")).toBe(true);
});

test("an open article reloads when another tab edits its text, but not each time a part is translated", () => {
  let change: (changes: object) => void = () => {};
  vi.stubGlobal("chrome", { storage: { local: { onChanged: { addListener: (listener: typeof change) => (change = listener) } } } });
  const react = vi.fn();
  onTextChanged("text:1", react);
  vi.unstubAllGlobals();
  const article = (part: Partial<ArticlePart>): Article =>
    ({ url: "text:1", language: "zh-Hans", openedAt: 0, parts: [{ kind: "paragraph", text: "The cat is tiny.", ...part }] });
  change({ "article:text:1": { oldValue: article({}), newValue: article({ translation: { text: "猫很小。", phrases: [] } }) } });
  expect(react).not.toHaveBeenCalled();
  change({ "article:text:1": { oldValue: article({}), newValue: article({ text: "The cat is big." }) } });
  expect(react).toHaveBeenCalledOnce();
});

test("resetting a Chinese article removes its English but keeps its own text, which would otherwise be translated as if it were English", async () => {
  const set = vi.fn();
  vi.stubGlobal("chrome", { storage: { local: { set } } });
  const translation = { text: "猫很小。", phrases: [{ text: "猫很小。", words: ["猫"], meaning: "The cat is tiny" }], english: "The cat is tiny." };
  const parts: ArticlePart[] = [{ kind: "paragraph", text: "猫很小。", translation }];
  await removeTranslations({ url: "text:1", language: "zh-Hans", isChinese: true, openedAt: 0, parts });
  vi.unstubAllGlobals();
  const [saved] = set.mock.calls[0][0]["article:text:1"].parts;
  expect(saved.translation.text).toBe("猫很小。");
  expect(saved.translation.english).toBeUndefined();
});
