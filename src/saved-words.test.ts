import { expect, test, vi } from "vitest";
import { removeArticle } from "./article";
import { lookUpSentence, parseDictionary } from "./dictionary";
import { loadSavedWord, saveWord, sentenceAt, wordKey, type SavedWord } from "./saved-words";

const dictionary = parseDictionary(`學習 学习 [xue2 xi2] /to learn/
煙霧 烟雾 [yan1 wu4] /smoke/
報警器 报警器 [bao4 jing3 qi4] /alarm/`);
const lookUp = (word: string) => lookUpSentence(dictionary, word, [word])[0];

test("a word saved in Simplified counts as saved in Traditional, also when the dictionary doesn't have it", () => {
  expect(wordKey(lookUp("學習"))).toBe(wordKey(lookUp("学习")));
  expect(lookUp("煙霧報警器").entries).toEqual([]);
  expect(wordKey(lookUp("煙霧報警器"))).toBe(wordKey(lookUp("烟雾报警器")));
});

test("removing an article keeps the words saved from it", async () => {
  const stored = new Map<string, unknown>();
  const local = {
    get: async (key: string) => ({ [key]: stored.get(key) }),
    set: async (items: object) => Object.entries(items).forEach(([key, value]) => stored.set(key, value)),
    remove: async (keys: string | string[]) => [keys].flat().forEach((key) => stored.delete(key)),
  };
  vi.stubGlobal("chrome", { storage: { local } });
  const url = "https://example.com/a";
  const savedWord: SavedWord = {
    word: lookUp("学习"),
    language: "zh-Hans",
    place: { part: 0, original: "I learn.", start: 0, quote: "我学习。" },
    wordStart: 1,
    phrase: { text: "我学习", meaning: "I learn" },
    article: { url, title: "学习" },
    savedAt: 1,
  };
  await local.set({ [`article:${url}`]: {} });
  await saveWord(savedWord);

  await removeArticle(url);

  expect(stored.has(`article:${url}`)).toBe(false);
  expect(await loadSavedWord("学习")).toEqual(savedWord);
});

test("a word that appears twice is saved with the sentence it was clicked in", () => {
  const text = "他学习。 我也学习！";
  const { sentence, start } = sentenceAt(text, text.lastIndexOf("学习"), "zh-Hans");
  expect(sentence).toBe("我也学习！");
  expect(text.startsWith(sentence, start)).toBe(true);
});
