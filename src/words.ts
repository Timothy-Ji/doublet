import type { Phrase } from "./article";
import type { SentenceWord } from "./dictionary";
import { listenButton, textsWithoutPinyin } from "./listen";
import { wordKey } from "./saved-words";
import { showError, showWorking } from "./status";
import type { Settings } from "./settings";
import { describeWord, paragraph } from "./word-meaning";

const wordMeaning = document.querySelector<HTMLElement>("#word-meaning")!;

// Makes the button that saves a word, which starts this many characters into its phrase.
type Bookmark = (word: SentenceWord, start: number) => HTMLElement;

// Finds the meanings of the phrases around a word when the reader asks for them, and shows the text again with them.
type ExplainPhrases = () => Promise<void>;

export function addWords(
  container: HTMLElement,
  words: SentenceWord[],
  language: Settings["learningLanguage"],
  phrase: Phrase,
  bookmark: Bookmark,
  explainPhrases?: ExplainPhrases,
) {
  let start = 0;
  for (const word of words) {
    const shownWord = showWord(word, start, language, phrase, bookmark, explainPhrases);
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
  phrase: Phrase,
  bookmark: Bookmark,
  explainPhrases?: ExplainPhrases,
): HTMLElement | string {
  if (word.entries.length === 0 && word.parts.length === 0) return word.text;
  // Not a real button, because Chrome can't select text in those.
  const button = document.createElement("span");
  button.role = "button";
  button.tabIndex = 0;
  button.className = "word";
  button.dataset.key = wordKey(word);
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
    wordMeaning.replaceChildren(...describeWord(word, language));
    const bookmarkButton = bookmark(word, start);
    if (phrase.meaning) addPhraseTab(phrase, word, start, button, language, bookmarkButton);
    else if (explainPhrases) addUnexplainedTab(explainPhrases, word, button, language, bookmarkButton);
    else wordMeaning.prepend(bookmarkButton, listenToWord(word, wordMeaning, button, language));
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

// Opens the popup again for what is now at the same place, after the text has been shown again with other words.
export function keepWordOpen(container: HTMLElement, showAgain: () => void) {
  const openWord = container.querySelector('.word[aria-expanded="true"]');
  const openText = openWord && textsWithoutPinyin(openWord)[0];
  let position = 0;
  for (const text of textsWithoutPinyin(container)) {
    if (text === openText) break;
    position += text.length;
  }
  if (openWord) hideWordMeaning();
  showAgain();
  if (!openWord) return;
  for (const text of textsWithoutPinyin(container)) {
    if (position < text.length) {
      text.parentElement!.closest<HTMLElement>(".word")?.click();
      return;
    }
    position -= text.length;
  }
}

export function fadeIn(element: HTMLElement) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element.animate([{ opacity: 0 }, { opacity: 1 }], 150);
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
  bookmarkButton: HTMLElement,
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

  const tabs = meaningTabs();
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

  showTabbedMeaning(tabs, listening, bookmarkButton, wordPart, phrasePart);
}

// For a phrase whose meaning isn't known yet. It starts with the dictionary, whichever tab was used last, because
// choosing the other one uses the AI.
function addUnexplainedTab(
  explainPhrases: ExplainPhrases,
  word: SentenceWord,
  wordButton: HTMLElement,
  language: Settings["learningLanguage"],
  bookmarkButton: HTMLElement,
) {
  const wordPart = document.createElement("div");
  wordPart.append(...wordMeaning.childNodes);
  const phrasePart = document.createElement("div");
  phrasePart.className = "phrase-meaning";
  phrasePart.style.visibility = "hidden";
  const status = document.createElement("p");
  status.role = "status";
  const tryAgainButton = document.createElement("button");
  tryAgainButton.className = "quiet icon rotate";
  tryAgainButton.textContent = "Try again";
  tryAgainButton.hidden = true;
  phrasePart.append(status, tryAgainButton);
  const listening = document.createElement("div");
  listening.className = "listening";
  listening.append(listenToWord(word, wordPart, wordButton, language));
  const tabs = meaningTabs();
  tabs.querySelector<HTMLInputElement>("[value=word]")!.checked = true;
  const phraseTab = tabs.querySelector<HTMLInputElement>("[value=phrase]")!;
  phraseTab.ariaDescription = "Uses AI";
  phraseTab.parentElement!.classList.add("icon", "sparkles");
  phraseTab.parentElement!.title = "Uses AI";

  const explain = async () => {
    tryAgainButton.hidden = true;
    showWorking(status, "Translating this paragraph…");
    try {
      await explainPhrases();
    } catch (error) {
      showError(status, (error as Error).message);
      tryAgainButton.hidden = false;
    }
  };
  tryAgainButton.addEventListener("click", explain);
  let isAsked = false;
  tabs.addEventListener("change", ({ target }) => {
    const { value } = target as HTMLInputElement;
    // The popup opens again at this tab once the phrase is known.
    localStorage.setItem("meaningTab", value);
    listening.querySelector<HTMLButtonElement>(".stop")?.click();
    listening.hidden = value === "phrase";
    wordPart.style.visibility = value === "word" ? "" : "hidden";
    phrasePart.style.visibility = value === "phrase" ? "" : "hidden";
    if (value === "phrase" && !isAsked) explain();
    isAsked ||= value === "phrase";
  });
  showTabbedMeaning(tabs, listening, bookmarkButton, wordPart, phrasePart);
}

function meaningTabs(): HTMLElement {
  const tabs = document.createElement("fieldset");
  tabs.className = "switch";
  tabs.ariaLabel = "Meaning";
  tabs.innerHTML = `
    <label><input type="radio" name="meaning" value="word" />Dictionary</label>
    <label><input type="radio" name="meaning" value="phrase" />In this article</label>`;
  return tabs;
}

function showTabbedMeaning(
  tabs: HTMLElement,
  listening: HTMLElement,
  bookmarkButton: HTMLElement,
  wordPart: HTMLElement,
  phrasePart: HTMLElement,
) {
  const topRow = document.createElement("div");
  topRow.className = "top-row";
  topRow.append(tabs, listening, bookmarkButton);
  const parts = document.createElement("div");
  parts.className = "parts";
  parts.append(wordPart, phrasePart);
  wordMeaning.replaceChildren(topRow, parts);
}

document.addEventListener("click", ({ target }) => {
  if (!(target as Element).closest(".word, #word-meaning")) hideWordMeaning();
});

document.addEventListener("keydown", ({ key }) => {
  if (key === "Escape") hideWordMeaning();
});
