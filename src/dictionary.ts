import type { Settings } from "./settings";

export type DictionaryEntry = { simplified: string; pinyin: string; meanings: string[] };
export type Dictionary = Map<string, DictionaryEntry[]>;
// A word the dictionary doesn't have, such as a name, has no entries but has parts to look up instead.
export type SentenceWord = { text: string; pinyin: string; entries: DictionaryEntry[]; parts: SentenceWord[] };

// Common words whose first dictionary entry isn't the reading a learner will usually meet.
const everydayReadings: Record<string, string> = {
  要: "yào", 宁: "níng", 创: "chuàng", 结: "jié", 载: "zài", 露: "lù", 卷: "juàn", 闷: "mèn",
  得: "de", 着: "zhe", 说: "shuō", 上: "shàng", 行: "xíng", 为: "wèi", 看: "kàn", 重: "zhòng", 几: "jǐ",
  吗: "ma", 吧: "ba", 啊: "a", 差: "chà", 听: "tīng", 数: "shù", 干: "gàn", 更: "gèng", 倒: "dào",
  正: "zhèng", 背: "bèi", 处: "chù", 量: "liàng", 比: "bǐ", 号: "hào", 待: "dài", 落: "luò", 称: "chēng",
  占: "zhàn", 打: "dǎ", 答: "dá", 强: "qiáng", 散: "sàn", 累: "lèi", 圈: "quān", 划: "huà", 尽: "jìn", 禁: "jìn",
  炸: "zhà", 折: "zhé", 场: "chǎng", 斗: "dòu", 缝: "fèng", 吓: "xià", 令: "lìng", 胖: "pàng", 石: "shí",
  便宜: "piányi", 东西: "dōngxi", 地方: "dìfang", 告诉: "gàosu", 生意: "shēngyi", 精神: "jīngshen", 大夫: "dàifu",
};

export async function loadDictionary(): Promise<Dictionary> {
  const response = await fetch("/cedict.txt");
  return parseDictionary(await response.text());
}

// Each line looks like: 關係 关系 [guan1 xi5] /relation/relationship/
export function parseDictionary(text: string): Dictionary {
  const dictionary: Dictionary = new Map();
  for (const line of text.split(/\r?\n/)) {
    const match = /^(\S+) (\S+) \[([^\]]+)\] \/(.*)\/$/.exec(line);
    if (!match) continue;
    const [, traditional, simplified, numberedPinyin, meanings] = match;
    const entry = { simplified, pinyin: addToneMarks(numberedPinyin), meanings: tidyMeanings(meanings) };
    for (const word of new Set([traditional, simplified])) {
      const entries = dictionary.get(word);
      if (entries) entries.push(entry);
      else dictionary.set(word, [entry]);
    }
  }
  return dictionary;
}

export function lookUpSentence(dictionary: Dictionary, sentence: string, aiWords: string[]): SentenceWord[] {
  return splitIntoWords(dictionary, sentence, aiWords).map((word) => lookUpWord(dictionary, word));
}

// Some entries are a paragraph long. The first few meanings are usually enough, and measure words are worth learning.
export function shortenMeanings(entry: DictionaryEntry): { short: string[]; rest: string[] } {
  const short: string[] = [];
  const rest: string[] = [];
  let length = 0;
  for (const meaning of entry.meanings) {
    length += meaning.length;
    const isShort = short.length === 0 || meaning.startsWith("measure word:") || (short.length < 3 && length <= 90);
    (isShort ? short : rest).push(meaning);
  }
  return { short, rest };
}

// The dictionary writes words inside meanings in both scripts, as 個|个.
export function inOneScript(meaning: string, language: Settings["learningLanguage"]): string {
  return meaning.replace(/(\p{Script=Han}+)\|(\p{Script=Han}+)/gu, language === "zh-Hant" ? "$1" : "$2");
}

// The AI understands the sentence, so it splits better, but it sometimes miscopies a character or gives single characters.
function splitIntoWords(dictionary: Dictionary, sentence: string, aiWords: string[]): string[] {
  const chineseWords = aiWords.filter((word) => /\p{Script=Han}/u.test(word));
  if (chineseWords.length > 6 && chineseWords.every((word) => [...word].length === 1)) return splitWithoutAi(dictionary, sentence);

  const words: string[] = [];
  let position = 0;
  for (const word of aiWords) {
    const start = sentence.indexOf(word, position);
    // A word found much further on is probably another use of it, not the one the AI meant.
    if (!word.trim() || start === -1 || start > position + 10) continue;
    words.push(...splitWithoutAi(dictionary, sentence.slice(position, start)), word);
    position = start + word.length;
  }
  return [...words, ...splitWithoutAi(dictionary, sentence.slice(position))];
}

function splitWithoutAi(dictionary: Dictionary, sentence: string): string[] {
  const segmenter = new Intl.Segmenter("zh", { granularity: "word" });
  return [...segmenter.segment(sentence)].flatMap(({ segment }) => splitIntoKnownWords(dictionary, segment));
}

function lookUpWord(dictionary: Dictionary, text: string): SentenceWord {
  const entries = [...(dictionary.get(text) ?? [])].sort((a, b) => entryRank(a) - entryRank(b));
  if (entries.length > 0) return { text, pinyin: entries[0].pinyin, entries, parts: [] };

  const partTexts = splitIntoKnownWords(dictionary, text);
  if (partTexts.length === 1) return { text, pinyin: "", entries, parts: [] };
  const parts = partTexts.map((part) => lookUpWord(dictionary, part));
  return { text, pinyin: parts.map((part) => part.pinyin || part.text).join(""), entries, parts };
}

// Some words, such as 做得 and most foreign names, are only in the dictionary in pieces.
function splitIntoKnownWords(dictionary: Dictionary, segment: string): string[] {
  if (dictionary.has(segment) || !/\p{Script=Han}/u.test(segment)) return [segment];
  const characters = [...segment];
  const words: string[] = [];
  while (characters.length > 0) {
    let length = characters.length;
    while (length > 1 && !dictionary.has(characters.slice(0, length).join(""))) length--;
    words.push(characters.splice(0, length).join(""));
  }
  return words;
}

function entryRank(entry: DictionaryEntry): number {
  if (everydayReadings[entry.simplified] === entry.pinyin) return 0;
  const isNameOrCrossReference =
    /^\p{Lu}/u.test(entry.pinyin) || /^\(?((old|erroneous|Japanese) )?variant of|^(used in|see|surname) /.test(entry.meanings[0]);
  return isNameOrCrossReference ? 2 : 1;
}

// Turns "bridge/CL:座[zuo4]" into "bridge" and "measure word: 座 (zuò)".
function tidyMeanings(meanings: string): string[] {
  return meanings
    .replaceAll("CL:", "measure word: ")
    .replace(/\[([^\]]+)\]/g, (_match, numberedPinyin) => ` (${addToneMarks(numberedPinyin)})`)
    .split("/");
}

function addToneMarks(numberedPinyin: string): string {
  return numberedPinyin
    .split(" ")
    .map((syllable, index) => {
      const match = /^([a-z:]+)([1-5])$/i.exec(syllable);
      if (!match) return syllable;
      const letters = match[1].replace("u:", "ü").replace("U:", "Ü");
      const toneMark = ["\u0304", "\u0301", "\u030c", "\u0300", ""][Number(match[2]) - 1];
      // The mark goes on a or e, on the o of ou, and otherwise on the last vowel.
      const marked = letters.replace(/[ae]|o(?=u)|[iouü](?=[^aeiouü]*$)/i, (vowel) => vowel + toneMark).normalize("NFC");
      // An apostrophe shows where a syllable starting with a vowel begins, as in Xī'ān.
      return index > 0 && /^[aoe]/i.test(letters) ? `'${marked}` : marked;
    })
    .join("");
}
