import { loadArticles } from "./article";
import { bookmarkButton } from "./bookmark-button";
import { listenButton } from "./listen";
import { isOwnText } from "./own-text";
import { loadSavedWords, wordKey, type SavedWord } from "./saved-words";
import { describeWord } from "./word-meaning";

const noWords = document.querySelector<HTMLElement>("#no-words")!;
const wordList = document.querySelector("#saved-words")!;

const [savedWords, articles] = await Promise.all([loadSavedWords(), loadArticles()]);
const keptUrls = new Set(articles.map(({ url }) => url));
// A removed word stays until the page is left, so its bookmark can put it back.
wordList.replaceChildren(...savedWords.map(wordCard));
noWords.hidden = savedWords.length > 0;

function wordCard(savedWord: SavedWord): HTMLLIElement {
  const { word, language, place, phrase, article, savedAt } = savedWord;

  const [mainMeaning, ...otherMeanings] = describeWord(word, language);
  const wordElement = mainMeaning.querySelector("strong")!;
  const wordAndPinyin = document.createElement("div");
  wordAndPinyin.append(wordElement, mainMeaning.querySelector(".pronunciation") ?? "");
  const listenToWord = listenButton({ text: word.text, places: [{ element: wordElement, start: 0 }], isWord: true }, language);
  const face = row(wordAndPinyin, listenToWord, bookmarkButton(savedWord));
  face.classList.add("face");

  const meanings = document.createElement("div");
  meanings.className = "meanings";
  meanings.append(mainMeaning.querySelector(".meaning")!, ...otherMeanings);

  const sentence = markedSentence(savedWord);
  const phraseMeaning = document.createElement("p");
  phraseMeaning.textContent = phrase.meaning;
  const example = document.createElement("div");
  example.append(sentence, phraseMeaning);
  const listenToSentence = listenButton({ text: place.quote, places: [{ element: sentence, start: 0 }] }, language);

  const details = document.createElement("div");
  details.className = "details";
  details.append(meanings, row(example, listenToSentence));

  const link = document.createElement("a");
  link.lang = language;
  link.textContent = article.title;
  link.title = article.title;
  if (keptUrls.has(article.url)) link.href = `reader.html?${new URLSearchParams({ url: article.url, word: wordKey(word) })}`;
  // A text the reader added is nowhere else, so once it's removed there is nothing to open.
  else if (!isOwnText(article.url)) link.href = article.url;
  const savedOn = document.createElement("span");
  savedOn.textContent = new Date(savedAt).toLocaleDateString(undefined, { dateStyle: "medium" });
  savedOn.title = "Date saved";
  const source = document.createElement("p");
  source.className = "source caption";
  source.append(link, savedOn);

  const card = document.createElement("li");
  card.append(face, details, source);
  return card;
}

// Marks the word, and the phrase around it that the English is for.
function markedSentence({ word, language, place, wordStart, phrase }: SavedWord): HTMLParagraphElement {
  const wordEnd = wordStart + word.text.length;
  const mark = document.createElement("mark");
  mark.textContent = word.text;
  const sentence = document.createElement("p");
  sentence.className = "sentence";
  sentence.lang = language;

  const phraseText = phrase.text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%]+$/gu, "");
  const phraseStart = place.quote.lastIndexOf(phraseText, wordStart);
  const phraseEnd = phraseStart + phraseText.length;
  // A phrase can run past the end of its sentence.
  if (!phrase.meaning || phraseStart === -1 || phraseEnd < wordEnd) {
    sentence.append(place.quote.slice(0, wordStart), mark, place.quote.slice(wordEnd));
    return sentence;
  }
  const phraseElement = document.createElement("span");
  phraseElement.className = "phrase";
  phraseElement.append(place.quote.slice(phraseStart, wordStart), mark, place.quote.slice(wordEnd, phraseEnd));
  sentence.append(place.quote.slice(0, phraseStart), phraseElement, place.quote.slice(phraseEnd));
  return sentence;
}

function row(content: HTMLElement, ...buttons: HTMLElement[]): HTMLDivElement {
  const element = document.createElement("div");
  element.className = "row";
  element.append(content, ...buttons);
  return element;
}
