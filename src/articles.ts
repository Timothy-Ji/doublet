import { loadArticles, removeArticle, type Article } from "./article";

const noArticles = document.querySelector<HTMLElement>("#no-articles")!;
const articleList = document.querySelector("#articles")!;

async function showArticles() {
  const articles = await loadArticles();
  articles.sort((a, b) => b.openedAt - a.openedAt);
  articleList.replaceChildren(...articles.map(articleItem));
  noArticles.hidden = articles.length > 0;
}

function articleItem({ url, language, openedAt, parts }: Article): HTMLLIElement {
  const [title] = parts;
  const link = document.createElement("a");
  link.href = `reader.html?url=${encodeURIComponent(url)}`;
  // Without a title, an article can start with a picture that has no caption.
  link.textContent = title.translation?.text || title.text || url;
  if (title.translation) link.lang = language;

  const toTranslate = parts.filter(({ kind, text }) => kind !== "code" && text);
  const translated = toTranslate.filter(({ translation }) => translation);
  const share = Math.floor((translated.length / toTranslate.length) * 100);
  const openedOn = new Date(openedAt).toLocaleDateString(undefined, { dateStyle: "medium" });
  const details = document.createElement("div");
  details.append(link);
  if (title.translation) details.append(paragraph(title.text));
  details.append(paragraph(`${new URL(url).hostname.replace(/^www\./, "")} · Opened ${openedOn} · ${share}% translated`, "caption"));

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
