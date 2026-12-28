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
  let start = 0;
  for (const word of words) {
    const shownWord = showWord(word, start, language, phrase);
    start += word.text.length;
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

function showWord(
  word: SentenceWord,
  start: number,
  language: Settings["learningLanguage"],
  phrase?: Phrase,
): HTMLElement | string {
  if (word.entries.length === 0 && word.parts.length === 0) return word.text;
  // Not a real button, because Chrome can't select text in those.
  const button = document.createElement("span");
  button.role = "button";
  button.tabIndex = 0;
  button.className = "word";
  button.ariaExpanded = "false";
  const ruby = document.createElement("ruby");
  const pinyin = document.createElement("rt");
  pinyin.textContent = word.pinyin;
  ruby.append(word.text, pinyin);
  button.append(ruby);
  // Chrome drops a selection that starts at the word's edge if pressing the mouse there also focuses the word.
  button.addEventListener("pointerdown", () => {
    button.removeAttribute("tabindex");
    setTimeout(() => (button.tabIndex = 0));
  });
  button.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    // Space would scroll the page.
    event.preventDefault();
    button.click();
  });
  button.addEventListener("click", () => {
    // The end of selecting text, not a click on the word.
    if (!getSelection()!.isCollapsed) return;
    const isOpen = button.ariaExpanded === "true";
    hideWordMeaning();
    if (isOpen) return;
    button.ariaExpanded = "true";
    showWordMeaning(word, language);
    if (phrase?.meaning) addPhraseTab(phrase, word, start, button, language);
    else wordMeaning.prepend(listenToWord(word, wordMeaning, button, language));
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
    paragraph(text, inOneScript(meanings.join("; "), language), language, entry.pinyin);

  if (word.parts.length > 0) {
    wordMeaning.replaceChildren(
      paragraph(word.text, "Not in the dictionary. It may be a name. Its parts are:", language, word.pinyin),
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

function listenToWord(
  word: SentenceWord,
  dictionaryPart: HTMLElement,
  wordButton: HTMLElement,
  language: Settings["learningLanguage"],
) {
  const inPopup = dictionaryPart.querySelector("strong")!;
  const places = [inPopup, wordButton].map((element) => ({ element, start: 0 }));
  return listenButton({ text: word.text, places, isWord: true }, language);
}

function addPhraseTab(
  { text, meaning }: Phrase,
  word: SentenceWord,
  wordStart: number,
  wordButton: HTMLElement,
  language: Settings["learningLanguage"],
) {
  const wordPart = document.createElement("div");
  wordPart.append(...wordMeaning.childNodes);

  const phraseText = text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%]+$/gu, "");
  const phrasePart = paragraph(phraseText, meaning, language);
  phrasePart.className = "phrase-meaning";
  // By its place, because a phrase can have the same word twice.
  const phraseStart = text.search(/[\p{L}\p{N}]/u);
  const start = wordStart - phraseStart;
  const end = start + word.text.length;
  const clickedWord = document.createElement("mark");
  clickedWord.textContent = word.text;
  const phraseElement = phrasePart.querySelector("strong")!;
  phraseElement.replaceChildren(phraseText.slice(0, start), clickedWord, phraseText.slice(end));

  const tabs = document.createElement("fieldset");
  tabs.className = "switch";
  tabs.ariaLabel = "Meaning";
  tabs.innerHTML = `
    <label><input type="radio" name="meaning" value="word" />Dictionary</label>
    <label><input type="radio" name="meaning" value="phrase" />In this article</label>`;
  const phrasePlaces = [
    { element: phraseElement, start: 0 },
    { element: wordButton.closest(".phrase")!, start: phraseStart },
  ];
  const listening = document.createElement("div");
  listening.className = "listening";
  const showTab = (tab: string) => {
    tabs.querySelector<HTMLInputElement>(`[value=${tab}]`)!.checked = true;
    // Still takes up its space, so the popup keeps its height and the tabs stay under the mouse.
    wordPart.style.visibility = tab === "word" ? "" : "hidden";
    phrasePart.style.visibility = tab === "phrase" ? "" : "hidden";
    listening.replaceChildren(
      tab === "word" ? listenToWord(word, wordPart, wordButton, language) : listenButton({ text: phraseText, places: phrasePlaces }, language),
    );
  };
  tabs.addEventListener("change", ({ target }) => {
    const { value } = target as HTMLInputElement;
    localStorage.setItem("meaningTab", value);
    // Its Stop button is about to go.
    listening.querySelector<HTMLButtonElement>(".stop")?.click();
    showTab(value);
  });
  // The one used last, so a reader who prefers one doesn't have to switch for every word.
  showTab(localStorage.getItem("meaningTab") ?? "word");

  const topRow = document.createElement("div");
  topRow.className = "top-row";
  topRow.append(tabs, listening);
  const parts = document.createElement("div");
  parts.className = "parts";
  parts.append(wordPart, phrasePart);
  wordMeaning.replaceChildren(topRow, parts);
}

function paragraph(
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

document.addEventListener("click", ({ target }) => {
  if (!(target as Element).closest(".word, #word-meaning")) hideWordMeaning();
});

document.addEventListener("keydown", ({ key }) => {
  if (key === "Escape") hideWordMeaning();
});
