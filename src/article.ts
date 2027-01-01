import { Readability } from "@mozilla/readability";
import { notesKey } from "./notes";
import { findAiModel, loadSettings, type Settings } from "./settings";

export type ArticlePart = {
  kind: "title" | "heading" | "paragraph" | "list item" | "quote" | "picture" | "code";
  // A picture's caption, which can be empty.
  text: string;
  picture?: Picture;
  // Missing until the part is translated. Code never is.
  // The model and time, in milliseconds, are for each part, because an article can be finished later with another model.
  // Parts translated before these were kept don't have them.
  // In an article that was already in Chinese, the text is the article's own, and it gets its English and the meanings
  // of its phrases only when the reader asks for them.
  translation?: { text: string; phrases: Phrase[]; english?: string; aiModel?: string; translatedAt?: number };
};

// Joined, an article part's phrases are its whole translation. One the AI gave no English for has an empty meaning.
export type Phrase = { text: string; words: string[]; meaning: string };

// The size is missing until the picture has loaded, if the page doesn't give it.
export type Picture = { url: string; urlsBySize: string; description: string; width?: number; height?: number };

export type Article = {
  // Of its page, or the ID of a text the reader added.
  url: string;
  // For an article that was already in Chinese, the kind it's written in, not the one chosen in Settings.
  language: Settings["learningLanguage"];
  isChinese?: boolean;
  // When the reader last clicked Read in Chinese for it, in milliseconds. Switching articles doesn't change it, so lists keep their order.
  openedAt: number;
  // When the reader first did, which stays the same. Articles saved before this was kept don't have it.
  addedAt?: number;
  // The saved AI model the reader chose for it. Missing for the default.
  aiModelId?: string;
  parts: ArticlePart[];
};

const keyStart = "article:";

// Kept until the reader removes them, so coming back to an article doesn't pay for the translation again.
export async function loadArticle(url: string): Promise<Article | undefined> {
  const key = keyStart + url;
  const stored = await chrome.storage.local.get<Record<string, Article | undefined>>(key);
  return stored[key];
}

export async function loadArticles(): Promise<Article[]> {
  const keys = (await chrome.storage.local.getKeys()).filter((key) => key.startsWith(keyStart));
  return Object.values(await chrome.storage.local.get<Record<string, Article>>(keys));
}

export async function saveArticle(article: Article): Promise<void> {
  await chrome.storage.local.set({ [keyStart + article.url]: article });
}

// Keeps an article for reading, with the translations it already has if it was kept before.
export async function addArticle(url: string, foundParts: ArticlePart[], aiModelId?: string): Promise<void> {
  const settings = await loadSettings();
  const ownChinese = findChinese(foundParts);
  const isChinese = Boolean(ownChinese);
  // Says so here if there is none yet. An article in Chinese can be read without one.
  if (!isChinese) findAiModel(settings, aiModelId);
  const language = ownChinese ?? settings.learningLanguage;
  const parts = isChinese ? useOwnChinese(foundParts) : foundParts;
  const saved = await loadArticle(url);
  const canKeep = saved?.language === language && Boolean(saved.isChinese) === isChinese;
  const savedParts = canKeep ? saved.parts : [];
  const openedAt = Date.now();
  const addedAt = saved ? (saved.addedAt ?? saved.openedAt) : openedAt;
  await saveArticle({
    url,
    language,
    isChinese,
    openedAt,
    addedAt,
    aiModelId,
    parts: keepTranslations(parts, savedParts),
  });
}

// Also when it's removed in another tab.
export function onArticleRemoved(url: string, react: () => void) {
  chrome.storage.local.onChanged.addListener((changes) => {
    const change = changes[keyStart + url];
    if (change && !change.newValue) react();
  });
}

// The parts are translated again with this AI model, as they're read or, in an article that was already in Chinese, when
// the reader asks. Its own text stays.
export async function removeTranslations(article: Article, aiModelId?: string): Promise<void> {
  const parts = article.parts.map((part) => ({ ...part, translation: undefined }));
  await saveArticle({ ...article, aiModelId, parts: article.isChinese ? useOwnChinese(parts) : parts });
}

// Also when it happens in another tab.
export function onTranslationsRemoved(url: string, react: () => void) {
  const isTranslated = (article?: Article) =>
    article?.parts.some(({ translation }) => (article.isChinese ? translation?.english : translation));
  chrome.storage.local.onChanged.addListener((changes) => {
    const change = changes[keyStart + url] as { oldValue?: Article; newValue?: Article } | undefined;
    if (change?.newValue && isTranslated(change.oldValue) && !isTranslated(change.newValue)) react();
  });
}

// When another tab saves the article with other text. Translations being added don't count.
export function onTextChanged(url: string, react: () => void) {
  const textOf = (article: Article) => JSON.stringify(article.parts.map(({ kind, text }) => [kind, text]));
  chrome.storage.local.onChanged.addListener((changes) => {
    const change = changes[keyStart + url] as { oldValue?: Article; newValue?: Article } | undefined;
    if (change?.oldValue && change.newValue && textOf(change.oldValue) !== textOf(change.newValue)) react();
  });
}

export async function removeArticle(url: string): Promise<void> {
  await chrome.storage.local.remove([keyStart + url, notesKey(url)]);
}

// Sites often edit an article after publishing it, so what hasn't changed keeps its translation.
export function keepTranslations(parts: ArticlePart[], savedParts: ArticlePart[]): ArticlePart[] {
  return parts.map(
    (part) =>
      savedParts.find(
        (saved) => saved.kind === part.kind && saved.text === part.text && saved.picture?.url === part.picture?.url,
      ) ?? part,
  );
}

// The kind of Chinese an article is written in, or undefined if it's in another language.
export function findChinese(parts: ArticlePart[]): Settings["learningLanguage"] | undefined {
  const text = parts.filter(({ kind }) => kind !== "code").map((part) => part.text).join("\n");
  const count = (pattern: RegExp) => text.match(pattern)?.length ?? 0;
  const characters = count(/\p{Script=Han}/gu);
  const otherWords = count(/[^\P{L}\p{Script=Han}]+/gu);
  // Japanese uses Chinese characters too, but always with its own letters between them.
  const japaneseLetters = count(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu);
  if (characters <= otherWords || japaneseLetters > characters / 10) return;
  // Common characters that differ, because pages often don't say which kind they use, or say it wrong.
  return count(/[這國們個來時會說對為]/g) > count(/[这国们个来时会说对为]/g) ? "zh-Hant" : "zh-Hans";
}

// Text that is already Chinese can be shown without the AI, as one phrase whose meaning isn't known yet.
export function useOwnChinese(parts: ArticlePart[]): ArticlePart[] {
  return parts.map((part) =>
    part.kind === "code" || !part.text
      ? part
      : { ...part, translation: { text: part.text, phrases: [{ text: part.text, words: [], meaning: "" }] } },
  );
}

export function extractArticle(html: string, url: string): ArticlePart[] {
  const page = new DOMParser().parseFromString(html, "text/html");
  // Without this, short picture addresses would lead to the extension instead of the site.
  const base = page.createElement("base");
  base.href = new URL(page.querySelector("base")?.getAttribute("href") ?? "", url).href;
  page.head.prepend(base);
  const heading = tidy(page.querySelector("h1")?.textContent ?? "");
  keepMainArticle(page);
  joinSplitText(page);

  const found = new Readability<Node>(page, { serializer: (node) => node }).parse();
  const parts = found?.content ? splitIntoParts(found.content) : [];
  const length = parts.reduce((total, part) => total + textLength(part.text), 0);
  if (!found || length < 500) throw new Error("Doublet couldn't find an article on this page.");

  // Page titles often end with the site's name. The heading doesn't, but on some sites it is only the site's name.
  const pageTitle = tidy(found.title ?? "");
  const title = heading && pageTitle.startsWith(heading) ? heading : pageTitle;
  return title ? [{ kind: "title", text: title }, ...parts] : parts;
}

// Some sites mark up an ad or another story as a second article, and Readability can pick that one.
function keepMainArticle(page: Document) {
  const main = [...page.querySelectorAll("article")].find((article) => article.querySelector("h1"));
  if (main && paragraphLength(main) > 500) page.body.replaceChildren(main);
}

// Some sites split an article into blocks with ads between them, and Readability can keep only one of them.
function joinSplitText(page: Document) {
  const blocks = [...new Set([...page.querySelectorAll("p")].map((paragraph) => paragraph.parentElement!))].filter(
    (block) => block.className && !block.closest("aside, footer") && block.querySelectorAll(":scope > p").length > 1,
  );
  const longest = Math.max(...blocks.map(paragraphLength));
  const main = blocks.find((block) => paragraphLength(block) === longest);
  if (!main) return;
  const [first, ...others] = blocks.filter(
    (block) =>
      block.tagName === main.tagName &&
      block.className === main.className &&
      paragraphLength(block) > 300 &&
      !block.parentElement!.closest(`${main.tagName}[class="${CSS.escape(main.className)}"]`),
  );
  for (const other of others) first.append(...other.childNodes);
}

function paragraphLength(element: Element): number {
  return [...element.querySelectorAll("p")].reduce((total, paragraph) => total + textLength(paragraph.textContent), 0);
}

// A Chinese character says about as much as three English letters.
function textLength(text: string): number {
  return text.length + 2 * (text.match(/\p{Script=Han}/gu)?.length ?? 0);
}

// Such as "4 hours ago" or a photo credit. Chinese has no spaces, and its words are mostly two characters long.
export function isStrayLine(text: string): boolean {
  const words = text.match(/\p{Script=Han}{1,2}|[^\s\p{Script=Han}]+/gu) ?? [];
  return words.length < 5 && !/[.!?:…。！？：]["”’)」』）]*$/.test(text);
}

function splitIntoParts(content: Node): ArticlePart[] {
  const parts: ArticlePart[] = [];
  let text = "";

  function finishPart(kind: ArticlePart["kind"]) {
    // Brackets around a footnote number stay behind when the number is left out.
    const partText = tidy(text.replace(/\[\s*\]|^\s*\]/g, ""));
    text = "";
    if (!/\p{L}/u.test(partText)) return;
    if (kind !== "paragraph" || !isStrayLine(partText)) parts.push({ kind, text: partText });
  }

  function addText(parent: Node, kind: ArticlePart["kind"]) {
    for (const node of parent.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) text += node.nodeValue!.replace(/\s+/g, " ");
      if (!(node instanceof Element) || node.matches("figcaption, table, svg, button")) continue;
      if (node.matches("figure") && !node.querySelector("pre")) {
        finishPart(kind);
        const images = [...node.querySelectorAll("img")];
        const caption = tidy(node.querySelector("figcaption")?.textContent ?? "");
        images.forEach((image, index) => addPicture(image, index === images.length - 1 ? caption : ""));
      } else if (node instanceof HTMLImageElement) {
        finishPart(kind);
        addPicture(node, "");
      } else if (node.matches("pre")) {
        finishPart(kind);
        for (const lineBreak of node.querySelectorAll("br")) lineBreak.replaceWith("\n");
        const code = node.textContent.replace(/^\n+|\s+$/g, "");
        if (code) parts.push({ kind: "code", text: code });
      } else if (node.matches("br")) {
        // Older sites separate paragraphs with two line breaks.
        if (/\n *$/.test(text)) finishPart(kind);
        else text += "\n";
      } else if (node.matches("a") && /^\[?\d+\]?$/.test(tidy(node.textContent))) {
        continue; // A footnote number would end up in the middle of the translation.
      } else if (node.matches("a, abbr, b, cite, code, del, em, font, i, ins, mark, q, s, small, span, strong, sub, sup, time, u")) {
        addText(node, kind);
      } else {
        finishPart(kind);
        const innerKind = kindOf(node) ?? kind;
        addText(node, innerKind);
        finishPart(innerKind);
      }
    }
  }

  function addPicture(image: HTMLImageElement, caption: string) {
    const picture = readPicture(image);
    if (!picture || parts.some((part) => part.picture?.url === picture.url)) return;
    parts.push({ kind: "picture", text: caption, picture });
  }

  addText(content, "paragraph");
  finishPart("paragraph");
  return parts;
}

function readPicture(image: HTMLImageElement): Picture | undefined {
  const width = Number(image.getAttribute("width")) || undefined;
  const height = Number(image.getAttribute("height")) || undefined;
  // Icons, avatars and tracking pixels.
  if ((width && width < 100) || (height && height < 100)) return;
  const source = image.closest("picture")?.querySelector("source[srcset]");
  const urlsBySize = image.srcset || source?.getAttribute("srcset") || "";
  // Some sites put an empty picture here until the reader scrolls to it.
  const url = /^https?:/.test(image.src) ? image.src : "";
  if (!url && !urlsBySize) return;
  return { url, urlsBySize, description: image.alt, ...(width && height && { width, height }) };
}

function kindOf(element: Element): ArticlePart["kind"] | undefined {
  if (element.matches("h1, h2, h3, h4, h5, h6")) return "heading";
  if (element.matches("li")) return "list item";
  if (element.matches("blockquote")) return "quote";
}

function tidy(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
