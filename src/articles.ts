import type { Article } from "./article";
import { addedOn, articleLink, loadLatestArticles, siteName, translatedBy, translatedShare } from "./article-links";
import { removeButton } from "./remove-article";

const noArticles = document.querySelector<HTMLElement>("#no-articles")!;
const articleList = document.querySelector("#articles")!;

async function showArticles() {
  const articles = await loadLatestArticles();
  articleList.replaceChildren(...articles.map(articleItem));
  noArticles.hidden = articles.length > 0;
}

function articleItem(article: Article): HTMLLIElement {
  const [title] = article.parts;
  const details = document.createElement("div");
  details.append(articleLink(article));
  if (title.translation && !article.isChinese) details.append(paragraph(title.text));
  details.append(paragraph([siteName(article), addedOn(article), translatedShare(article), ...translatedBy(article)].join(" · "), "caption"));

  const item = document.createElement("li");
  item.append(details, removeButton(article));
  return item;
}

function paragraph(text: string, className = ""): HTMLParagraphElement {
  const element = document.createElement("p");
  element.className = className;
  element.textContent = text;
  return element;
}

document.querySelector("#add-text")!.addEventListener("click", () => (location.href = "own-text.html"));
showArticles();
// Reading in another tab changes the list too.
chrome.storage.local.onChanged.addListener((changes) => {
  if (Object.keys(changes).some((key) => key.startsWith("article:"))) showArticles();
});
