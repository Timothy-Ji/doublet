/// <reference types="vite/client" />
import { expect, test } from "vitest";
import cedict from "../public/cedict.txt?raw";
import { inOneScript, lookUpSentence, parseDictionary, shortenMeanings } from "./dictionary";

const dictionary = parseDictionary(cedict);

test.each([
  ["words the AI has got wrong", "法院所有申请", "fǎyuàn suǒyǒu shēnqǐng"],
  ["everyday readings", "他们都说要来看你吗", "tāmen dōu shuō yào lái kàn nǐ ma"],
  ["打 on its own, which the dictionary first has as a dozen", "打他", "dǎ tā"],
  ["words the dictionary only has in pieces", "保护河流做得不够", "bǎohù héliú zuò de bùgòu"],
  ["traditional characters", "兩國的關係現在不太好", "liǎngguó de guānxi xiànzài bùtàihǎo"],
  ["tone marks on ü and before an apostrophe", "女儿去西安", "nǚ'ér qù Xī'ān"],
])("gives the right pinyin for %s", (_case, sentence, pinyin) => {
  const words = lookUpSentence(dictionary, sentence, []);
  expect(words.map((word) => word.pinyin).join(" ")).toBe(pinyin);
});

test.each([
  ["uses the AI's words", "他明天才能来", ["他", "明天", "才", "能", "来"], "他/明天/才/能/来"],
  ["ignores AI words that change the sentence", "酒店开门", ["旅店", "开门"], "酒店/开门"],
  ["ignores AI words that are all single characters", "市长说学校有老师", [..."市长说学校有老师"], "市长/说/学校/有/老师"],
  ["keeps the AI's other words when it miscopies one", "斯塔默在酒店开门", ["斯塔默", "在", "旅店", "开门"], "斯塔默/在/酒店/开门"],
  ["keeps a name whole", "斯塔默在伦敦", ["斯塔默", "在", "伦敦"], "斯塔默/在/伦敦"],
])("%s", (_case, sentence, aiWords, expected) => {
  const words = lookUpSentence(dictionary, sentence, aiWords);
  expect(words.map((word) => word.text).join("/")).toBe(expected);
});

test("gives the pinyin of a name that isn't in the dictionary", () => {
  expect(lookUpSentence(dictionary, "斯塔默", ["斯塔默"])[0].pinyin).toBe("sītǎmò");
});

test("keeps every meaning of a long entry reachable", () => {
  const [entry] = lookUpSentence(dictionary, "座", ["座"])[0].entries;
  const { short, rest } = shortenMeanings(entry);
  expect(rest).not.toEqual([]);
  expect([...short, ...rest].sort()).toEqual([...entry.meanings].sort());
});

test("shows a measure word in the script being learned", () => {
  const [entry] = lookUpSentence(dictionary, "政府", ["政府"])[0].entries;
  const meanings = shortenMeanings(entry).short.join("; ");
  expect(inOneScript(meanings, "zh-Hans")).toBe("government; measure word: 个 (gè)");
  expect(inOneScript(meanings, "zh-Hant")).toBe("government; measure word: 個 (gè)");
});
