import { extractArticle, keepTranslations, loadArticle, saveArticle } from "./article";
import { loadSettings } from "./settings";
import { showError, showStatus } from "./status";

const pageStatus = document.querySelector("#page-status")!;
const readArticleButton = document.querySelector<HTMLButtonElement>("#read-article")!;
const openArticlesButton = document.querySelector("#open-articles")!;
const openSettingsButton = document.querySelector("#open-settings")!;

const introduction = "Read this article in Chinese, with help for the words you don't know.";
const tabId = Number(new URLSearchParams(location.search).get("tabId"));

// Changes when the page is refreshed or replaced. Undefined while Doublet can't use the page.
let pageDocumentId: string | undefined;

// Chrome copies the function into the page, so it can't use anything defined outside it.
async function runInPage<Result>(func: () => Result) {
  try {
    const [injection] = await chrome.scripting.executeScript({ target: { tabId }, func });
    return injection;
  } catch {
    throw new Error("Doublet can't use this page. Open an article and click the Doublet icon there.");
  }
}

// Starts the panel afresh when the page is refreshed or replaced.
async function followPage() {
  const page = await runInPage(() => {}).catch(() => undefined);
  if (page && page.documentId === pageDocumentId) return;

  pageDocumentId = page?.documentId;
  readArticleButton.hidden = !page;
  showStatus(pageStatus, page ? introduction : "To use Doublet on this page, click its icon in the toolbar.");
}

async function readArticle() {
  const { aiModel, learningLanguage: language } = await loadSettings();
  if (!aiModel) throw new Error("Choose an AI model in Settings first.");
  const { result: page, documentId } = await runInPage(() => ({
    url: location.href.split("#")[0],
    html: document.documentElement.outerHTML,
  }));
  // The reader has left the page they clicked on.
  if (documentId !== pageDocumentId || !page) return;
  const parts = extractArticle(page.html, page.url);
  const saved = await loadArticle(page.url);
  const savedParts = saved?.language === language ? saved.parts : [];
  const openedAt = Date.now();
  const addedAt = saved ? (saved.addedAt ?? saved.openedAt) : openedAt;
  await saveArticle({ url: page.url, language, openedAt, addedAt, parts: keepTranslations(parts, savedParts) });
  const readerUrl = chrome.runtime.getURL(`reader.html?url=${encodeURIComponent(page.url)}`);
  await chrome.tabs.create({ url: readerUrl, openerTabId: tabId });
  // Clears an error from an earlier try.
  showStatus(pageStatus, introduction);
}

// Clicking the icon is what gives Doublet access to a new site.
async function handleIconClick() {
  // Otherwise the next click wouldn't count as a change.
  await chrome.storage.session.remove("clickedTabId");
  await followPage();
}

readArticleButton.addEventListener("click", async () => {
  const clickedDocumentId = pageDocumentId;
  try {
    await readArticle();
  } catch (error) {
    if (clickedDocumentId === pageDocumentId) showError(pageStatus, (error as Error).message);
  }
});

openArticlesButton.addEventListener("click", () => chrome.tabs.create({ url: "articles.html" }));

openSettingsButton.addEventListener("click", () => chrome.runtime.openOptionsPage());

await followPage();

chrome.tabs.onUpdated.addListener((updatedTabId, { status }) => {
  if (updatedTabId === tabId && status) followPage();
});

chrome.storage.session.onChanged.addListener(({ clickedTabId }) => {
  if (clickedTabId?.newValue === tabId) handleIconClick();
});

const { clickedTabId } = await chrome.storage.session.get<{ clickedTabId?: number }>("clickedTabId");
if (clickedTabId === tabId) handleIconClick();
