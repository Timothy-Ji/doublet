import { removeArticle, type Article } from "./article";
import { articleLink, loadLatestArticles, siteName, translatedShare } from "./article-links";

const noArticles = document.querySelector<HTMLElement>("#no-articles")!;
const articleList = document.querySelector("#articles")!;

async function showArticles() {
  const articles = await loadLatestArticles();
  articleList.replaceChildren(...articles.map(articleItem));
  noArticles.hidden = articles.length > 0;
}

function articleItem(article: Article): HTMLLIElement {
  const { url, openedAt, parts } = article;
  const [title] = parts;
  const addedOn = new Date(openedAt).toLocaleDateString(undefined, { dateStyle: "medium" });
  const details = document.createElement("div");
  details.append(articleLink(article));
  if (title.translation) details.append(paragraph(title.text));
  details.append(paragraph(`${siteName(article)} · Added ${addedOn} · ${translatedShare(article)}`, "caption"));

  const removeButton = document.createElement("button");
  removeButton.className = "quiet";
  removeButton.textContent = "Remove";
  removeButton.ariaLabel = `Remove ${title.text}`;
  removeButton.addEventListener("click", async () => {
    if (!confirm(`Remove “${title.text}” and its translation?`)) return;
    await removeArticle(url);
    localStorage.removeItem(`place:${url}`);
  });

  const item = document.createElement("li");
  item.append(details, removeButton);
  return item;
}

function paragraph(text: string, className = ""): HTMLParagraphElement {
  const element = document.createElement("p");
  element.className = className;
  element.textContent = text;
  return element;
}

showArticles();
// Reading in another tab changes the list too.
chrome.storage.local.onChanged.addListener((changes) => {
  if (Object.keys(changes).some((key) => key.startsWith("article:"))) showArticles();
});
