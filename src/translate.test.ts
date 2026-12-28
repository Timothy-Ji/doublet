import { afterEach, expect, test, vi } from "vitest";
import { translatePart } from "./translate";

const settings = {
  aiServerUrl: "http://localhost:11434/v1",
  aiModel: "test-model",
  aiServerApiKey: "",
  learningLanguage: "zh-Hans" as const,
};

afterEach(() => vi.unstubAllGlobals());

test("keeps the whole translation when the AI miscopies or leaves out words", async () => {
  const content = JSON.stringify({
    translatedText: "昨天，猫在旧桥上睡了 10 小时。它醒来后很饿。",
    phrases: [
      { words: ["昨天"], english: "Yesterday," },
      { words: ["猫", "在", "旧侨", "上"], english: "the cat on the old bridge" },
      { words: ["睡", "了", "10", "小时", "."], english: "slept for 10 hours" },
      { words: ["很", "饿", "。"], english: "very hungry" },
    ],
  });
  vi.stubGlobal("fetch", async () => Response.json({ choices: [{ message: { content } }] }));
  const { phrases } = await translatePart(settings, { kind: "paragraph", text: "Yesterday the cat slept on the old bridge for 10 hours. It woke up hungry." }, "Cats");
  expect(phrases.map(({ text, meaning }) => [text, meaning])).toEqual([
    ["昨天，", "Yesterday"],
    ["猫在旧桥上", "the cat on the old bridge"],
    ["睡了 10 小时。", "slept for 10 hours"],
    ["它醒来后", ""],
    ["很饿。", "very hungry"],
  ]);
});
