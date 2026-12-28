import type { Phrase } from "./article";
import { inOneScript, shortenMeanings, type DictionaryEntry, type SentenceWord } from "./dictionary";
import { listenButton } from "./listen";
import type { Settings } from "./settings";

const wordMeaning = document.querySelector<HTMLElement>("#word-meaning")!;

export function addWords(
  container: HTMLElement,
  words: SentenceWord[],
  language: Settings["learningLanguage"],
  phrase?: Phrase,
) {
  for (const word of words) {
    const shownWord = showWord(word, language, phrase);
    // Without this, a comma or period can start a line, away from the word before it.
    if (/^[\p{Pe}\p{Pf}\p{Po}]/u.test(word.text) && container.lastChild instanceof Element) {
      container.lastChild.append(shownWord);
    } else if (typeof shownWord === "string") {
      // English names and spaces, which can wrap as usual.
      container.append(shownWord);
    } else {
      const unbroken = document.createElement("span");
      unbroken.className = "unbroken";
      unbroken.append(shownWord);
      container.append(unbroken);
    }
  }
}

function showWord(word: SentenceWord, language: Settings["learningLanguage"], phrase?: Phrase): HTMLElement | string {
  if (word.entries.length === 0 && word.parts.length === 0) return word.text;
  const button = document.createElement("button");
  button.className = "word";
  button.ariaExpanded = "false";
  const ruby = document.createElement("ruby");
  const pinyin = document.createElement("rt");
  pinyin.textContent = word.pinyin;
  ruby.append(word.text, pinyin);
  button.append(ruby);
  button.addEventListener("click", () => {
    const isOpen = button.ariaExpanded === "true";
    hideWordMeaning();
    if (isOpen) return;
    button.ariaExpanded = "true";
    showWordMeaning(word, language);
    if (phrase?.meaning) addPhraseMeaning(phrase, word, language);
    wordMeaning.prepend(listenButton(word.text, language));
    wordMeaning.showPopover();
    wordMeaning.scrollTop = 0;
    fadeIn(wordMeaning);
  });
  return button;
}

export function hideWordMeaning() {
  wordMeaning.hidePopover();
  const openWord = document.querySelector('.word[aria-expanded="true"]');
  if (openWord) openWord.ariaExpanded = "false";
}

export function fadeIn(element: HTMLElement) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element.animate([{ opacity: 0 }, { opacity: 1 }], 150);
}

function showWordMeaning(word: SentenceWord, language: Settings["learningLanguage"]) {
  const line = (text: string, entry: DictionaryEntry, meanings: string[]) =>
    paragraph(`${text} ${entry.pinyin}`, inOneScript(meanings.join("; "), language));

  if (word.parts.length > 0) {
    wordMeaning.replaceChildren(
      paragraph(`${word.text} ${word.pinyin}`, "Not in the dictionary. It may be a name. Its parts are:"),
      ...word.parts
        .filter((part) => part.entries.length > 0)
        .map((part) => line(part.text, part.entries[0], shortenMeanings(part.entries[0]).short)),
    );
    return;
  }

  const [everydayEntry, ...otherEntries] = word.entries;
  const { short, rest } = shortenMeanings(everydayEntry);
  wordMeaning.replaceChildren(line(word.text, everydayEntry, short));
  if (rest.length === 0 && otherEntries.length === 0) return;

  const more = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "More";
  more.append(summary);
  if (rest.length > 0) more.append(line(word.text, everydayEntry, rest));
  more.append(...otherEntries.map((entry) => line(word.text, entry, entry.meanings)));
  wordMeaning.append(more);
}

function addPhraseMeaning({ text, meaning }: Phrase, word: SentenceWord, language: Settings["learningLanguage"]) {
  const phraseText = text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%]+$/gu, "");
  const phraseMeaning = paragraph(phraseText === word.text ? "Here:" : phraseText, meaning);
  phraseMeaning.className = "phrase-meaning";
  // The word has its own button already.
  if (phraseText !== word.text) phraseMeaning.prepend(listenButton(phraseText, language));
  // Above the rarer meanings, which can be long.
  wordMeaning.insertBefore(phraseMeaning, wordMeaning.querySelector("details"));
}

function paragraph(word: string, meaning: string): HTMLParagraphElement {
  const element = document.createElement("p");
  const strong = document.createElement("strong");
  strong.textContent = word;
  element.append(strong, ` ${meaning}`);
  return element;
}

document.addEventListener("click", ({ target }) => {
  if (!(target as Element).closest(".word, #word-meaning")) hideWordMeaning();
});

document.addEventListener("keydown", ({ key }) => {
  if (key === "Escape") hideWordMeaning();
});
