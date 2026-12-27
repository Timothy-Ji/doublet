import { afterEach, expect, test, vi } from "vitest";
import { reviewAnswer, writeExercise } from "./exercise";

const settings = {
  aiServerUrl: "http://localhost:11434/v1",
  aiModel: "test-model",
  aiServerApiKey: "",
  learningLanguage: "zh-Hans" as const,
};

function fakeAiReply(content: string) {
  vi.stubGlobal("fetch", async () => Response.json({ choices: [{ message: { content } }] }));
}

afterEach(() => vi.unstubAllGlobals());

test("reads an exercise wrapped in a code fence", async () => {
  fakeAiReply('Here you go:\n```json\n{"sentence": "猫很小。", "pinyin": "Māo hěn xiǎo."}\n```');
  expect(await writeExercise(settings, "The cat is tiny.", "The cat is tiny.")).toEqual({
    originalSentence: "The cat is tiny.",
    translatedSentence: "猫很小。",
    pinyin: "Māo hěn xiǎo.",
  });
});

test("rejects an exercise that isn't in Chinese", async () => {
  fakeAiReply('{"sentence": "The cat is small.", "pinyin": ""}');
  await expect(writeExercise(settings, "The cat is tiny.", "The cat is tiny.")).rejects.toThrow();
});

test("lets the model reason when checking an answer", async () => {
  let sentRequest = {};
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    sentRequest = JSON.parse(init.body as string);
    return Response.json({ choices: [{ message: { content: "Correct." } }] });
  });
  const exercise = { originalSentence: "The cat is tiny.", translatedSentence: "猫很小。", pinyin: "Māo hěn xiǎo." };
  await reviewAnswer(settings, exercise, "The cat is small.");
  expect(sentRequest).not.toHaveProperty("reasoning_effort");
});
