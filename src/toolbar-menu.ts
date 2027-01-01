import {
  extractArticle,
  findChinese,
  keepTranslations,
  loadArticle,
  loadArticles,
  saveArticle,
  useOwnChinese,
} from "./article";
import { loadSavedWordKeys } from "./saved-words";
import { findAiModel, loadSettings, showAiModelChoices } from "./settings";
import { showError, showStatus } from "./status";

const readArticleButton = document.querySelector<HTMLButtonElement>("#read-article")!;
const aiModelChoice = document.querySelector<HTMLElement>("#ai-model-choice")!;
const aiModelSelect = aiModelChoice.querySelector("select")!;
const status = document.querySelector("#status")!;
const articleCount = document.querySelector("#article-count")!;
const wordCount = document.querySelector("#word-count")!;

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const tabId = tab.id!;

// Chrome copies the function into the page, so it can't use anything defined outside it.
async function runInPage<Result>(func: () => Result) {
  const [{ result }] = await chrome.scripting.executeScript({ target: { tabId }, func });
  return result!;
}

// Undefined where Chrome doesn't let extensions in, such as its own pages.
async function findPageUrl() {
  try {
    return await runInPage(() => location.href.split("#")[0]);
  } catch {
    return undefined;
  }
}

async function readArticle() {
  const settings = await loadSettings();
  const aiModelId = aiModelSelect.value || undefined;
  const page = await runInPage(() => ({
    url: location.href.split("#")[0],
    html: document.documentElement.outerHTML,
  }));
  const extracted = extractArticle(page.html, page.url);
  const ownChinese = findChinese(extracted);
  const isChinese = Boolean(ownChinese);
  // An article in Chinese can be read without one.
  if (!isChinese) findAiModel(settings, aiModelId);
  const language = ownChinese ?? settings.learningLanguage;
  const parts = isChinese ? useOwnChinese(extracted) : extracted;
  const saved = await loadArticle(page.url);
  const canKeep = saved?.language === language && Boolean(saved.isChinese) === isChinese;
  const savedParts = canKeep ? saved.parts : [];
  const openedAt = Date.now();
  const addedAt = saved ? (saved.addedAt ?? saved.openedAt) : openedAt;
  await saveArticle({
    url: page.url,
    language,
    isChinese,
    openedAt,
    addedAt,
    aiModelId,
    parts: keepTranslations(parts, savedParts),
  });
  const readerUrl = chrome.runtime.getURL(`reader.html?url=${encodeURIComponent(page.url)}`);
  // Chrome closes the menu when the new tab opens.
  await chrome.tabs.create({ url: readerUrl, openerTabId: tabId });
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

const [pageUrl, articles, wordKeys, settings] = await Promise.all([
  findPageUrl(),
  loadArticles(),
  loadSavedWordKeys(),
  loadSettings(),
]);

if (pageUrl) {
  const saved = articles.find(({ url }) => url === pageUrl);
  if (saved) readArticleButton.textContent = "Continue in Chinese";
  showAiModelChoices(aiModelSelect, settings, saved?.aiModelId);
  aiModelChoice.hidden = settings.aiModels.length < 2;
  readArticleButton.hidden = false;
} else {
  showStatus(status, "Open an English or Chinese article to read it in Doublet.");
}
articleCount.textContent = String(articles.length || "");
wordCount.textContent = String(wordKeys.size || "");
