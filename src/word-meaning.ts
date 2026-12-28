import { inOneScript, shortenMeanings, type DictionaryEntry, type SentenceWord } from "./dictionary";
import type { Settings } from "./settings";

export function describeWord(word: SentenceWord, language: Settings["learningLanguage"]): HTMLElement[] {
  const line = (text: string, entry: DictionaryEntry, meanings: string[]) =>
    paragraph(text, inOneScript(meanings.join("; "), language), language, entry.pinyin);

  if (word.parts.length > 0) {
    return [
      paragraph(word.text, "Not in the dictionary. It may be a name. Its parts are:", language, word.pinyin),
      ...word.parts
        .filter((part) => part.entries.length > 0)
        .map((part) => line(part.text, part.entries[0], shortenMeanings(part.entries[0]).short)),
    ];
  }

  const [everydayEntry, ...otherEntries] = word.entries;
  const { short, rest } = shortenMeanings(everydayEntry);
  const mainLine = line(word.text, everydayEntry, short);
  if (rest.length === 0 && otherEntries.length === 0) return [mainLine];

  const more = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "More";
  more.append(summary);
  if (rest.length > 0) more.append(line(word.text, everydayEntry, rest));
  more.append(...otherEntries.map((entry) => line(word.text, entry, entry.meanings)));
  return [mainLine, more];
}

export function paragraph(
  chinese: string,
  meaning: string,
  language: Settings["learningLanguage"],
  pinyin?: string,
): HTMLParagraphElement {
  const element = document.createElement("p");
  const strong = document.createElement("strong");
  strong.lang = language;
  strong.textContent = chinese;
  element.append(strong, " ");
  if (pinyin) {
    const pronunciation = document.createElement("span");
    pronunciation.className = "pronunciation";
    pronunciation.textContent = pinyin;
    element.append(pronunciation, " ");
  }
  const meaningElement = document.createElement("span");
  meaningElement.className = "meaning";
  meaningElement.textContent = meaning;
  element.append(meaningElement);
  return element;
}
