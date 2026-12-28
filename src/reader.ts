import { loadArticle, onArticleRemoved, saveArticle, type Article, type ArticlePart, type Picture } from "./article";
import "./article-sidebar";
import { loadDictionary, lookUpSentence } from "./dictionary";
import { connectSelectionMenu } from "./selection-menu";
import { connectNotes } from "./note-cards";
import { loadSettings } from "./settings";
import { connectDisplayChoices } from "./display-choices";
import { showError, showStatus, showWorking } from "./status";
import { translatePart } from "./translate";
import { addWords, fadeIn } from "./words";

const originalArticleLink = document.querySelector<HTMLAnchorElement>("#original-article")!;
const displayForm = document.querySelector<HTMLFormElement>("#display")!;
const pinyinChoice = document.querySelector<HTMLElement>("#pinyin-choice")!;
const dictionaryError = document.querySelector<HTMLElement>("#dictionary-error")!;
const articleElement = document.querySelector<HTMLElement>("#article")!;
const translatingStatus = document.querySelector("#translating-status")!;

const url = new URLSearchParams(location.search).get("url") ?? "";
const placeKey = `place:${url}`;
if (/^https?:/.test(url)) originalArticleLink.href = url;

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

let translating: Promise<void> | undefined;
let failuresInARow = 0;

// Translates only a little ahead, so the reader doesn't pay for an article they leave halfway.
function translateAhead(article: Article, partsNeeded = 0): Promise<void> {
  translating ??= translateNextParts(article, partsNeeded).finally(() => (translating = undefined));
  return translating;
}

async function translateNextParts(article: Article, partsNeeded: number) {
  while (articleElement.childElementCount < article.parts.length) {
    const part = article.parts[articleElement.childElementCount];
    const partElement = document.createElement("div");
    partElement.className = "part";
    if (part.translation || part.kind === "code" || !part.text) {
      showPart(article, part, partElement);
    } else {
      const isNeeded = articleElement.childElementCount < partsNeeded;
      // Two failures in a row are probably the server's, so the rest would fail too.
      if (!isNeeded && (!isEndNear() || failuresInARow === 2)) break;
      showWorking(translatingStatus, "Translating…");
      await translate(article, part, partElement);
      fadeIn(partElement);
    }
    articleElement.append(partElement);
  }
  showStatus(translatingStatus, "");
}

// For listening on, which can get ahead of what's translated.
async function nextChinese(article: Article, element: Element): Promise<Element | undefined> {
  let part = element.closest(".part")!;
  while (true) {
    const nextPart = part.nextElementSibling;
    if (nextPart) {
      const chinese = nextPart.querySelector(".chinese");
      if (chinese) return chinese;
      if (nextPart.querySelector(".error")) throw new Error("Stopped, because the next paragraph isn't translated.");
      // Code, or a picture without a caption.
      part = nextPart;
    } else {
      const partsShown = articleElement.childElementCount;
      if (partsShown === article.parts.length) return undefined;
      await translateAhead(article, partsShown + 1);
    }
  }
}

function isEndNear(): boolean {
  return translatingStatus.getBoundingClientRect().top < window.innerHeight * 2;
}

async function translate(article: Article, part: ArticlePart, partElement: HTMLElement) {
  try {
    const settings = { ...(await loadSettings()), learningLanguage: article.language };
    const previousPart = article.parts
      .slice(0, article.parts.indexOf(part))
      .filter(({ kind, translation }) => translation && kind !== "picture")
      .at(-1);
    part.translation = await translatePart(settings, part, article.parts[0].text, previousPart);
    failuresInARow = 0;
  } catch (error) {
    failuresInARow = Math.min(failuresInARow + 1, 2);
    showFailure(article, part, partElement, (error as Error).message);
    return;
  }
  showPart(article, part, partElement);
  await saveArticle(article).catch((error) => console.error("Could not save the translation.", error));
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

  const { text, phrases } = part.translation;
  const tagName = { title: "h1", heading: "h2", paragraph: "p", "list item": "li", quote: "blockquote", picture: "p" }[part.kind];
  const chinese = document.createElement(tagName);
  chinese.className = part.picture ? "chinese picture-caption" : "chinese";
  chinese.lang = article.language;
  if (dictionary) {
    for (const phrase of phrases) {
      const phraseElement = document.createElement("span");
      phraseElement.className = "phrase";
      addWords(phraseElement, lookUpSentence(dictionary, phrase.text, phrase.words), article.language, phrase);
      chinese.append(phraseElement);
    }
  } else {
    chinese.textContent = text;
  }
  if (part.kind === "title") document.title = text;

  const original = originalText(part);
  original.hidden = true;
  const showOriginalButton = document.createElement("button");
  showOriginalButton.className = "quiet show-original";
  showOriginalButton.textContent = "Show original";
  showOriginalButton.ariaExpanded = "false";
  showOriginalButton.addEventListener("click", () => {
    original.hidden = !original.hidden;
    showOriginalButton.textContent = original.hidden ? "Show original" : "Hide original";
    showOriginalButton.ariaExpanded = String(!original.hidden);
    if (!original.hidden) fadeIn(original);
  });
  const textElement = document.createElement("div");
  textElement.className = "text";
  const notesElement = document.createElement("div");
  notesElement.className = "notes";
  textElement.append(chinese, showOriginalButton, original, notesElement);
  partElement.append(textElement);
  notes?.showNotes(article.parts.indexOf(part), chinese);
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

connectDisplayChoices(displayForm, article?.language ?? "zh-Hans", applyDisplay);

function applyDisplay() {
  const choices = new FormData(displayForm);
  articleElement.classList.toggle("show-pinyin", choices.get("pinyin") === "show");
  articleElement.style.setProperty("--text-size", String(choices.get("textSize")));
}

if (article) {
  translateAhead(article);
  connectSelectionMenu(article.language, (element) => nextChinese(article, element), notes!.addNote);
  // Chrome can't keep the reader's place on a refresh, because the text appears only after the page has loaded.
  window.scrollTo(0, Number(localStorage.getItem(placeKey)));
  const savePlace = () => localStorage.setItem(placeKey, String(window.scrollY));
  window.addEventListener("pagehide", savePlace);
  // Staying would save it again with the next translated part.
  onArticleRemoved(url, () => {
    window.removeEventListener("pagehide", savePlace);
    location.replace("articles.html");
  });
  window.addEventListener("scroll", () => translateAhead(article), { passive: true });
  window.addEventListener("resize", () => translateAhead(article));
} else {
  showError(translatingStatus, "This article isn't in Doublet anymore. Open the original article and click Read in Chinese again.");
}
