import { addArticle, loadArticle } from "./article";
import { isOwnText, joinOwnText, newOwnTextUrl, splitOwnText } from "./own-text";
import { loadSettings, showAiModelChoices } from "./settings";
import { showError, showStatus } from "./status";

const heading = document.querySelector("h2")!;
const form = document.querySelector<HTMLFormElement>("#own-text")!;
const titleBox = document.querySelector<HTMLInputElement>("#title")!;
const textBox = document.querySelector<HTMLTextAreaElement>("#text")!;
const aiModelChoice = document.querySelector<HTMLElement>("#ai-model-choice")!;
const aiModelSelect = aiModelChoice.querySelector("select")!;
const readButton = document.querySelector<HTMLButtonElement>("#read")!;
const cancelButton = document.querySelector("#cancel")!;
const status = document.querySelector("#status")!;

// Without an address in the link, it's a new text.
const editedUrl = new URLSearchParams(location.search).get("url");
const [settings, article] = await Promise.all([loadSettings(), editedUrl ? loadArticle(editedUrl) : undefined]);
let savedTitle = "";
let savedText = "";

if (editedUrl) {
  heading.textContent = "Edit text";
  document.title = "Edit text";
}
if (editedUrl && !(article && isOwnText(editedUrl))) {
  document.querySelector<HTMLElement>("#missing")!.hidden = false;
} else {
  if (article) {
    ({ title: savedTitle, text: savedText } = joinOwnText(article.parts));
    titleBox.value = savedTitle;
    textBox.value = savedText;
    if (article.isChinese) form.lang = article.language;
  }
  showAiModelChoices(aiModelSelect, settings, article?.aiModelId);
  aiModelChoice.hidden = settings.aiModels.length < 2;
  form.hidden = false;
  if (!article) titleBox.focus();
}

const readerUrl = (url: string) => `reader.html?url=${encodeURIComponent(url)}`;

function warnAboutUnsavedText(event: BeforeUnloadEvent) {
  if (titleBox.value !== savedTitle || textBox.value !== savedText) event.preventDefault();
}
window.addEventListener("beforeunload", warnAboutUnsavedText);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  readButton.disabled = true;
  showStatus(status, "");
  try {
    if (!textBox.value.trim()) throw new Error("Write or paste a text first.");
    const url = editedUrl ?? newOwnTextUrl();
    await addArticle(url, splitOwnText(titleBox.value, textBox.value), aiModelSelect.value || undefined);
    window.removeEventListener("beforeunload", warnAboutUnsavedText);
    // Going back to this page with the text still in it could add the text twice.
    location.replace(readerUrl(url));
  } catch (error) {
    showError(status, (error as Error).message);
  }
  readButton.disabled = false;
});

cancelButton.addEventListener("click", () => (location.href = editedUrl ? readerUrl(editedUrl) : "articles.html"));
