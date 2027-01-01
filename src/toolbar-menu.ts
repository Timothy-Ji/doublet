import { extractArticle, keepTranslations, loadArticle, saveArticle, type Article } from "./article";
import { articleLink, loadLatestArticles, siteName, translatedShare } from "./article-links";
import { loadSettings } from "./settings";
import { showError, showStatus } from "./status";

const pageSection = document.querySelector<HTMLElement>("#page")!;
const pageTitle = document.querySelector("#page-title")!;
const pageDetails = document.querySelector("#page-details")!;
const readArticleButton = document.querySelector<HTMLButtonElement>("#read-article")!;
const status = document.querySelector("#status")!;
const latestSection = document.querySelector<HTMLElement>("#latest")!;
const latestList = document.querySelector("#latest-articles")!;

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const tabId = tab.id!;

// Chrome copies the function into the page, so it can't use anything defined outside it.
async function runInPage<Result>(func: () => Result) {
  const [{ result }] = await chrome.scripting.executeScript({ target: { tabId }, func });
  return result!;
}

// Undefined where Chrome doesn't let extensions in, such as its own pages.
async function findPage() {
  try {
    return await runInPage(() => ({ url: location.href.split("#")[0], title: document.title }));
  } catch {
    return undefined;
  }
}

async function readArticle() {
  const { aiModel, learningLanguage: language } = await loadSettings();
  if (!aiModel) throw new Error("Choose an AI model in Settings first.");
  const page = await runInPage(() => ({
    url: location.href.split("#")[0],
    html: document.documentElement.outerHTML,
  }));
  const parts = extractArticle(page.html, page.url);
  const saved = await loadArticle(page.url);
  const savedParts = saved?.language === language ? saved.parts : [];
  const openedAt = Date.now();
  const addedAt = saved ? (saved.addedAt ?? saved.openedAt) : openedAt;
  await saveArticle({ url: page.url, language, openedAt, addedAt, parts: keepTranslations(parts, savedParts) });
  const readerUrl = chrome.runtime.getURL(`reader.html?url=${encodeURIComponent(page.url)}`);
  // Chrome closes the menu when the new tab opens.
  await chrome.tabs.create({ url: readerUrl, openerTabId: tabId });
}

function latestItem(article: Article): HTMLLIElement {
  const link = articleLink(article);
  link.target = "_blank";
  const title = document.createElement("span");
  title.textContent = link.textContent;
  // Only the title is in Chinese, not the details below it.
  title.lang = link.lang;
  link.removeAttribute("lang");
  const details = document.createElement("span");
  details.className = "caption";
  details.textContent = `${siteName(article)} · ${translatedShare(article)}`;
  link.replaceChildren(title, details);

  const item = document.createElement("li");
  item.append(link);
  return item;
}

readArticleButton.addEventListener("click", async () => {
  readArticleButton.disabled = true;
  showStatus(status, "");
  try {
    await readArticle();
  } catch (error) {
    showError(status, (error as Error).message);
  }
  readArticleButton.disabled = false;
});

const [page, articles, settings] = await Promise.all([findPage(), loadLatestArticles(), loadSettings()]);

if (page) {
  const saved = articles.find(({ url, language }) => url === page.url && language === settings.learningLanguage);
  const site = siteName(page);
  pageTitle.textContent = page.title || page.url;
  pageDetails.textContent = saved ? `${site} · ${translatedShare(saved)}` : site;
  if (saved) readArticleButton.textContent = "Continue in Chinese";
  pageSection.hidden = false;
} else {
  showStatus(status, "To read in Chinese, open an English article and click the Doublet icon there.");
}

const latest = articles.filter(({ url }) => url !== page?.url).slice(0, 3);
latestList.replaceChildren(...latest.map(latestItem));
latestSection.hidden = latest.length === 0;
