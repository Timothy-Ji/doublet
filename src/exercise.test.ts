import { afterEach, expect, test, vi } from "vitest";
import { chooseSentences, reviewAnswer, writeExercise } from "./exercise";

const settings = {
  aiServerUrl: "http://localhost:11434/v1",
  aiModel: "test-model",
  aiServerApiKey: "",
  learningLanguage: "zh-Hans" as const,
};

const aiExercise = {
  translatedSentence: "猫很小。",
  translatedWords: ["猫", "很", "小", "。"],
};

const exercise = {
  originalSentence: "The cat is tiny.",
  paragraph: "The cat is tiny.",
  translation: "猫很小。",
  words: ["猫", "很", "小", "。"],
};

function aiReview(understoodParts: boolean[], mainPointUnderstood: boolean) {
  const parts = understoodParts.map((understood) => ({ words: "猫", meaning: "cat", understood }));
  return JSON.stringify({ parts, mainPointUnderstood, explanation: "Well done." });
}

function fakeAiReply(content: string) {
  vi.stubGlobal("fetch", async () => Response.json({ choices: [{ message: { content } }] }));
}

afterEach(() => vi.unstubAllGlobals());

test("reads an exercise wrapped in a code fence", async () => {
  fakeAiReply("Here you go:\n```json\n" + JSON.stringify(aiExercise) + "\n```");
  expect(await writeExercise(settings, "The cat is tiny.", "The cat is tiny.")).toEqual(exercise);
});

test("rejects an exercise that isn't in Chinese", async () => {
  fakeAiReply(JSON.stringify({ ...aiExercise, translatedSentence: "The cat is small." }));
  await expect(writeExercise(settings, "The cat is tiny.", "The cat is tiny.")).rejects.toThrow();
});

test("lets the model reason when checking an answer", async () => {
  let sentRequest = {};
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    sentRequest = JSON.parse(init.body as string);
    return Response.json({ choices: [{ message: { content: aiReview([true], true) } }] });
  });
  await reviewAnswer(settings, exercise, "The cat is small.");
  expect(sentRequest).not.toHaveProperty("reasoning_effort");
});

test.each([
  ["Correct", [true, true], true],
  ["Mostly correct", [true, false], true],
  ["Partly correct", [true, false], false],
  ["Not quite", [false, false], false],
])("gives the verdict %s", async (verdict, understoodParts, mainPointUnderstood) => {
  fakeAiReply(aiReview(understoodParts, mainPointUnderstood));
  expect((await reviewAnswer(settings, exercise, "The cat is small.")).verdict).toBe(verdict);
});

test("still gives an exercise when the AI leaves out the word list", async () => {
  fakeAiReply(JSON.stringify({ ...aiExercise, translatedWords: undefined }));
  expect((await writeExercise(settings, "The cat is tiny.", "The cat is tiny.")).words).toEqual([]);
});

test("ignores chosen numbers that aren't on the page's list", async () => {
  const pageSentences = ["One.", "Two.", "Three.", "Four."].map((sentence) => ({ sentence, paragraph: sentence }));
  fakeAiReply('{"chosen": [2, 9, 2, 0]}');
  expect(await chooseSentences(settings, pageSentences)).toEqual([pageSentences[1]]);
});

test("returns chosen sentences in reading order, so the first one reached is written first", async () => {
  const pageSentences = ["One.", "Two.", "Three.", "Four."].map((sentence) => ({ sentence, paragraph: sentence }));
  fakeAiReply('{"chosen": [4, 1, 3]}');
  const chosen = await chooseSentences(settings, pageSentences);
  expect(chosen.map(({ sentence }) => sentence)).toEqual(["One.", "Three.", "Four."]);
});

test("chooses only one sentence from a paragraph, so the English around it stays", async () => {
  const pageSentences = [
    { sentence: "One.", paragraph: "One. Two." },
    { sentence: "Two.", paragraph: "One. Two." },
    { sentence: "Three.", paragraph: "Three." },
  ];
  fakeAiReply('{"chosen": [1, 2, 3]}');
  expect(await chooseSentences(settings, pageSentences)).toEqual([pageSentences[0], pageSentences[2]]);
});

test("keeps a word list that ends with an English period, so names aren't split up", async () => {
  fakeAiReply(JSON.stringify({ ...aiExercise, translatedWords: ["猫", "很", "小", "."] }));
  expect((await writeExercise(settings, "The cat is tiny.", "The cat is tiny.")).words).toEqual(exercise.words);
});
