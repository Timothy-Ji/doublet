import {
  loadArticle,
  onArticleRemoved,
  onTextChanged,
  onTranslationsRemoved,
  removeTranslations,
  saveArticle,
  type Article,
  type ArticlePart,
  type Picture,
} from "./article";
import { addedOn, articleLink, siteName, translatedBy } from "./article-links";
import "./article-sidebar";
import { bookmarkButton } from "./bookmark-button";
import { confirmAction } from "./confirm";
import { loadDictionary, lookUpSentence } from "./dictionary";
import { connectSelectionMenu } from "./selection-menu";
import { connectNotes } from "./note-cards";
import { textRanges } from "./listen";
import { findPart, findQuote, type NotePlace } from "./notes";
import { isOwnText } from "./own-text";
import { loadSavedWord, loadSavedWordKeys, onSavedWordsChanged, sentenceAt } from "./saved-words";
import { findAiModel, loadSettings, showAiModelChoices } from "./settings";
import { connectDisplayChoices } from "./display-choices";
import { showError, showStatus, showWorking } from "./status";
import { translatePart, translateToEnglish } from "./translate";
import { addWords, fadeIn, hideWordMeaning, keepWordOpen } from "./words";

const originalArticleLink = document.querySelector<HTMLAnchorElement>("#original-article")!;
const displayForm = document.querySelector<HTMLFormElement>("#display")!;
const pinyinChoice = document.querySelector<HTMLElement>("#pinyin-choice")!;
const dictionaryError = document.querySelector<HTMLElement>("#dictionary-error")!;
const articleDetails = document.querySelector<HTMLElement>("#article-details")!;
const translateAgainButton = document.querySelector<HTMLButtonElement>("#translate-again")!;
const articleElement = document.querySelector<HTMLElement>("#article")!;
const translatingStatus = document.querySelector("#translating-status")!;

const searchParams = new URLSearchParams(location.search);
const url = searchParams.get("url") ?? "";
const placeKey = `place:${url}`;
if (/^https?:/.test(url)) originalArticleLink.href = url;
if (isOwnText(url)) {
  originalArticleLink.href = `own-text.html?url=${encodeURIComponent(url)}`;
  originalArticleLink.textContent = "Edit text";
  originalArticleLink.className = "icon pencil";
}

showWorking(translatingStatus, "Opening the article…");
const [article, dictionary] = await Promise.all([
  loadArticle(url),
  // Without the dictionary the article can still be read, just without pinyin and word meanings.
  loadDictionary().catch((error) => {
    console.error("Could not load the dictionary.", error);
    return undefined;
  }),
]);
pinyinChoice.hidden = !dictionary;
dictionaryError.hidden = Boolean(dictionary);

const notes = article && (await connectNotes(article));

let savedWordKeys = await loadSavedWordKeys();
const savedWordHighlight = new Highlight();
// Below the notes, whose line covers this one.
savedWordHighlight.priority = -3;
CSS.highlights.set("saved-word", savedWordHighlight);
onSavedWordsChanged(async () => {
  savedWordKeys = await loadSavedWordKeys();
  savedWordHighlight.clear();
  markSavedWords(articleElement);
});

let isTranslating = false;
let failuresInARow = 0;

// Translates only a little ahead, so the reader doesn't pay for an article they leave halfway.
async function translateAhead(article: Article) {
  if (isTranslating) return;
  isTranslating = true;
  while (articleElement.childElementCount < article.parts.length) {
    const part = article.parts[articleElement.childElementCount];
    const partElement = document.createElement("div");
    partElement.className = "part";
    if (part.translation || part.kind === "code" || !part.text) {
      showPart(article, part, partElement);
    } else {
      // Two failures in a row are probably the server's, so the rest would fail too.
      if (!isEndNear() || failuresInARow === 2) break;
      showWorking(translatingStatus, "Translating…");
      await translate(article, part, partElement);
      fadeIn(partElement);
    }
    articleElement.append(partElement);
  }
  showStatus(translatingStatus, "");
  isTranslating = false;
}

function isEndNear(): boolean {
  return translatingStatus.getBoundingClientRect().top < window.innerHeight * 2;
}

async function translate(article: Article, part: ArticlePart, partElement: HTMLElement) {
  try {
    const aiModel = findAiModel(await loadSettings(), article.aiModelId);
    const translation = await translatePart(aiModel, article.language, part, article.parts[0].text, partBefore(article, part));
    part.translation = { ...translation, aiModel: aiModel.aiModel, translatedAt: Date.now() };
    failuresInARow = 0;
  } catch (error) {
    failuresInARow = Math.min(failuresInARow + 1, 2);
    showFailure(article, part, partElement, (error as Error).message);
    return;
  }
  showPart(article, part, partElement);
  showDetails(article);
  await saveArticle(article).catch((error) => console.error("Could not save the translation.", error));
}

function partBefore(article: Article, part: ArticlePart): ArticlePart | undefined {
  return article.parts
    .slice(0, article.parts.indexOf(part))
    .filter(({ kind, translation }) => translation && kind !== "picture")
    .at(-1);
}

const addingEnglish = new Map<ArticlePart, Promise<void>>();

// For an article that was already in Chinese. It can be asked for in a word's popup and with Show English at once,
// which should be one request.
function addEnglish(article: Article, part: ArticlePart): Promise<void> {
  const adding = addingEnglish.get(part) ?? requestEnglish(article, part, article.aiModelId).finally(() => addingEnglish.delete(part));
  addingEnglish.set(part, adding);
  return adding;
}

async function requestEnglish(article: Article, part: ArticlePart, aiModelId?: string) {
  const aiModel = findAiModel(await loadSettings(), aiModelId);
  const translation = await translateToEnglish(aiModel, article.language, part, article.parts[0].text, partBefore(article, part));
  part.translation = { text: part.text, ...translation, aiModel: aiModel.aiModel, translatedAt: Date.now() };
  await replaceTranslation(article, part);
}

async function requestChinese(article: Article, part: ArticlePart, aiModelId?: string) {
  const aiModel = findAiModel(await loadSettings(), aiModelId);
  const translation = await translatePart(aiModel, article.language, part, article.parts[0].text, partBefore(article, part));
  part.translation = { ...translation, aiModel: aiModel.aiModel, translatedAt: Date.now() };
  // The popup's word may not be in the new translation.
  hideWordMeaning();
  await replaceTranslation(article, part);
}

// Shows a part's new translation in place of what it had, with its original or English still open if it was.
async function replaceTranslation(article: Article, part: ArticlePart) {
  showDetails(article);
  const partElement = articleElement.children[article.parts.indexOf(part)];
  // By its place, because its class is another one while it shows progress or an error.
  const original = partElement.querySelector<HTMLElement>(".show-original + p")!;
  original.textContent = part.translation!.english ?? part.text;
  addTranslator(article, part, original);
  if (article.isChinese) labelEnglishButton(part, partElement.querySelector(".show-original")!);
  original.className = "original";
  const chinese = partElement.querySelector<HTMLElement>(".chinese")!;
  keepWordOpen(chinese, () => {
    showChinese(article, part, chinese);
    notes?.showNotes(article.parts.indexOf(part), chinese);
  });
  if (part.kind === "title") document.title = part.translation!.text;
  await saveArticle(article).catch((error) => console.error("Could not save the translation.", error));
}

function showDetails(article: Article) {
  const translators = translatedBy(article);
  articleDetails.querySelector("span")!.textContent = [siteName(article), addedOn(article), ...translators].join(" · ");
  articleDetails.hidden = false;
  translateAgainButton.hidden = translators.length === 0;
}

async function translateAgain(article: Article) {
  const select = document.createElement("select");
  showAiModelChoices(select, await loadSettings(), article.isChinese ? article.aiModelId : undefined);
  const choice = document.createElement("label");
  choice.append("Translate with", select);
  const title = articleLink(article).textContent;
  const confirmed = article.isChinese
    ? await confirmAction(
        "Reset this article's translations?",
        title,
        "This removes its English and phrases. A paragraph is translated again only when you ask for it. The Chinese text, your notes and your saved words stay.",
        "Reset",
        choice,
      )
    : await confirmAction(
        "Translate this article again?",
        title,
        "Doublet starts over from the beginning and translates as you read, replacing this translation. Notes stay beside their paragraphs, with the Chinese they were about if the new translation words it differently.",
        "Translate again",
        choice,
      );
  if (confirmed) await removeTranslations(article, select.value || undefined);
}

// The icon shows that the AI would be used, and so also that the part isn't translated yet.
function labelEnglishButton(part: ArticlePart, button: HTMLButtonElement) {
  const isOpen = button.ariaExpanded === "true";
  const usesAi = !isOpen && !part.translation!.english;
  button.textContent = isOpen ? "Hide English" : "Show English";
  button.className = `quiet show-original${usesAi ? " icon sparkles" : ""}`;
  button.title = usesAi ? "Uses AI" : "";
}

function showPart(article: Article, part: ArticlePart, partElement: HTMLElement) {
  partElement.replaceChildren();
  if (part.kind === "code") {
    const code = document.createElement("pre");
    code.textContent = part.text;
    partElement.append(code);
    return;
  }
  if (part.picture) partElement.append(pictureElement(article, part.picture));
  if (!part.translation) return;

  const tagName = { title: "h1", heading: "h2", paragraph: "p", "list item": "li", quote: "blockquote", picture: "p" }[part.kind];
  const chinese = document.createElement(tagName);
  chinese.className = part.picture ? "chinese picture-caption" : "chinese";
  chinese.lang = article.language;
  showChinese(article, part, chinese);
  if (part.kind === "title") document.title = part.translation.text;

  const original = originalText(part);
  original.hidden = true;
  if (article.isChinese) original.textContent = part.translation.english ?? "";
  addTranslator(article, part, original);
  const showOriginalButton = document.createElement("button");
  showOriginalButton.className = "quiet show-original";
  showOriginalButton.textContent = "Show original";
  showOriginalButton.ariaExpanded = "false";
  if (article.isChinese) labelEnglishButton(part, showOriginalButton);
  showOriginalButton.addEventListener("click", async () => {
    original.hidden = !original.hidden;
    showOriginalButton.textContent = original.hidden ? "Show original" : "Hide original";
    showOriginalButton.ariaExpanded = String(!original.hidden);
    if (article.isChinese) labelEnglishButton(part, showOriginalButton);
    if (original.hidden) return;
    fadeIn(original);
    if (!article.isChinese || part.translation!.english) return;

    showWorking(original, "Translating…");
    try {
      await addEnglish(article, part);
    } catch (error) {
      // Hiding and showing it again tries again.
      showError(original, (error as Error).message);
    }
  });
  const textElement = document.createElement("div");
  textElement.className = "text";
  const notesElement = document.createElement("div");
  notesElement.className = "notes";
  textElement.append(chinese, showOriginalButton, original, notesElement);
  partElement.append(textElement);
  notes?.showNotes(article.parts.indexOf(part), chinese);
}

function showChinese(article: Article, part: ArticlePart, chinese: HTMLElement) {
  const { text, phrases, english } = part.translation!;
  const explainPhrases = article.isChinese && !english ? () => addEnglish(article, part) : undefined;
  chinese.replaceChildren();
  if (dictionary) {
    let phraseStart = 0;
    for (const phrase of phrases) {
      const start = phraseStart;
      phraseStart += phrase.text.length;
      const phraseElement = document.createElement("span");
      // Without its meaning, it can be a whole paragraph, which shouldn't light up with each word.
      if (phrase.meaning) phraseElement.className = "phrase";
      addWords(phraseElement, lookUpSentence(dictionary, phrase.text, phrase.words), article.language, phrase, (word, startInPhrase) => {
        const wordStart = start + startInPhrase;
        const { sentence, start: sentenceStart } = sentenceAt(text, wordStart, article.language);
        return bookmarkButton({
          word,
          language: article.language,
          place: { part: article.parts.indexOf(part), original: part.text, start: sentenceStart, quote: sentence },
          wordStart: wordStart - sentenceStart,
          phrase: { text: phrase.text, meaning: phrase.meaning },
          article: { url: article.url, title: articleLink(article).textContent },
          savedAt: Date.now(),
        });
      }, explainPhrases);
      chinese.append(phraseElement);
    }
  } else {
    chinese.textContent = text;
  }
  markSavedWords(chinese);
}

function pictureElement(article: Article, picture: Picture): HTMLImageElement {
  const image = document.createElement("img");
  image.alt = picture.description;
  const setSize = () => {
    if (!picture.width || !picture.height) return;
    image.width = picture.width;
    image.height = picture.height;
  };
  setSize();
  image.addEventListener("load", () => {
    // Too small to be part of the article, such as an icon.
    image.hidden = image.naturalWidth < 100 || image.naturalHeight < 100;
    picture.width = image.naturalWidth;
    picture.height = image.naturalHeight;
    setSize();
    // With the size saved, a refresh can leave room for the picture and keep the reader's place.
    saveArticle(article).catch((error) => console.error("Could not save the picture's size.", error));
  });
  image.addEventListener("error", () => (image.hidden = true));
  image.sizes = "42rem";
  image.srcset = picture.urlsBySize;
  if (picture.url) image.src = picture.url;
  return image;
}

function showFailure(article: Article, part: ArticlePart, partElement: HTMLElement, message: string) {
  const error = document.createElement("p");
  showError(error, message);
  const tryAgainButton = document.createElement("button");
  tryAgainButton.className = "icon rotate";
  tryAgainButton.textContent = "Try again";
  tryAgainButton.style.justifySelf = "start";
  tryAgainButton.addEventListener("click", async () => {
    tryAgainButton.disabled = true;
    showWorking(error, "Translating…");
    await translate(article, part, partElement);
    if (part.translation) translateAhead(article);
  });
  partElement.replaceChildren(originalText(part), error, tryAgainButton);
  if (part.picture) partElement.prepend(pictureElement(article, part.picture));
}

function originalText(part: ArticlePart): HTMLElement {
  const original = document.createElement("p");
  original.className = "original";
  original.textContent = part.text;
  return original;
}

// Under the text that shows whether the translation is right, because an article can be translated by several models.
function addTranslator(article: Article, part: ArticlePart, original: HTMLElement) {
  const { aiModel, translatedAt, english } = part.translation!;
  if (article.isChinese && !english) return;
  const translator = document.createElement("span");
  translator.className = "translator";
  if (aiModel && translatedAt) {
    const date = new Date(translatedAt).toLocaleDateString(undefined, { dateStyle: "medium" });
    translator.append(`${aiModel} · ${date} · `);
  }
  const againButton = document.createElement("button");
  againButton.className = "quiet";
  againButton.textContent = "Translate again";
  const status = document.createElement("span");
  status.role = "status";
  againButton.addEventListener("click", () => translatePartAgain(article, part, againButton, status));
  translator.append(againButton, status);
  original.append(translator);
}

// Until this succeeds, the part keeps the translation it has.
async function translatePartAgain(article: Article, part: ArticlePart, button: HTMLButtonElement, status: HTMLElement) {
  const settings = await loadSettings();
  let aiModelId = article.aiModelId;
  if (settings.aiModels.length > 1) {
    const select = document.createElement("select");
    showAiModelChoices(select, settings, aiModelId);
    const choice = document.createElement("label");
    choice.append("Translate with", select);
    const warning = "This replaces only this paragraph's translation. The rest of the article keeps its AI model.";
    if (!(await confirmAction("Translate this paragraph again?", part.text, warning, "Translate again", choice))) return;
    aiModelId = select.value || undefined;
  }
  button.disabled = true;
  showWorking(status, "Translating…");
  try {
    await (article.isChinese ? requestEnglish : requestChinese)(article, part, aiModelId);
  } catch (error) {
    showError(status, (error as Error).message);
    button.disabled = false;
  }
}

function markSavedWords(container: HTMLElement) {
  for (const word of container.querySelectorAll<HTMLElement>(".word")) {
    if (savedWordKeys.has(word.dataset.key!)) textRanges(word, 0, Infinity).forEach((range) => savedWordHighlight.add(range));
  }
}

// For the links on the Words page. Selecting the sentence marks it until the reader clicks somewhere.
function showSentence(article: Article, place: NotePlace) {
  const part = findPart(article.parts, place);
  const chinese = articleElement.children[part]?.querySelector(".chinese");
  if (!chinese) return;
  const start = findQuote(article.parts[part].translation!.text, place);
  if (start === -1) return;
  const ranges = textRanges(chinese, start, place.quote.length);
  const { startContainer, startOffset } = ranges[0];
  const { endContainer, endOffset } = ranges.at(-1)!;
  getSelection()!.setBaseAndExtent(startContainer, startOffset, endContainer, endOffset);
  window.scrollBy(0, ranges[0].getBoundingClientRect().top - window.innerHeight / 3);
  // A refresh should go back to the reader's place, not to this sentence again.
  searchParams.delete("word");
  history.replaceState(null, "", `?${searchParams}`);
}

connectDisplayChoices(displayForm, article?.language ?? "zh-Hans", applyDisplay);

function applyDisplay() {
  const choices = new FormData(displayForm);
  articleElement.classList.toggle("show-pinyin", choices.get("pinyin") === "show");
  articleElement.style.setProperty("--text-size", String(choices.get("textSize")));
}

if (article) {
  showDetails(article);
  // Explains the icon on what would use the AI.
  document.querySelector<HTMLElement>("#ai-note")!.hidden = !article.isChinese;
  translateAhead(article);
  connectSelectionMenu(article.language, notes!.addNote);
  // Chrome can't keep the reader's place on a refresh, because the text appears only after the page has loaded.
  window.scrollTo(0, Number(localStorage.getItem(placeKey)));
  const savePlace = () => localStorage.setItem(placeKey, String(window.scrollY));
  window.addEventListener("pagehide", savePlace);
  // Staying would save it again with the next translated part.
  onArticleRemoved(url, () => {
    window.removeEventListener("pagehide", savePlace);
    location.replace("articles.html");
  });
  if (article.isChinese) translateAgainButton.textContent = "Reset translations";
  translateAgainButton.addEventListener("click", () => translateAgain(article));
  // A tab that stayed would save the old translation or text over the new one.
  onTranslationsRemoved(url, () => location.reload());
  onTextChanged(url, () => location.reload());
  window.addEventListener("scroll", () => translateAhead(article), { passive: true });
  window.addEventListener("resize", () => translateAhead(article));
  const savedWord = await loadSavedWord(searchParams.get("word") ?? "");
  if (savedWord) showSentence(article, savedWord.place);
} else if (isOwnText(url)) {
  originalArticleLink.hidden = true;
  showError(translatingStatus, "This text isn't in Doublet anymore.");
} else {
  showError(translatingStatus, "This article isn't in Doublet anymore. Open the original article and click Read in Chinese again.");
}
