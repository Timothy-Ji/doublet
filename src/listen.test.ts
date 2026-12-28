import { expect, test } from "vitest";
import { chooseVoice } from "./listen";

const voice = (lang: string, localService: boolean) => ({ lang, localService }) as SpeechSynthesisVoice;

test("never reads Mandarin with a Cantonese voice", () => {
  const cantonese = voice("zh-HK", true);
  const mandarin = voice("zh-CN", false);
  expect(chooseVoice([cantonese, mandarin], "zh-Hant")).toBe(mandarin);
  expect(chooseVoice([cantonese], "zh-Hant")).toBeUndefined();
});

test("doesn't send text online when this computer has a Mandarin voice", () => {
  const online = voice("zh-CN", false);
  const local = voice("zh-TW", true);
  expect(chooseVoice([online, local], "zh-Hans")).toBe(local);
});
