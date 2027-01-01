import { removeArticle, type Article } from "./article";
import { articleLink } from "./article-links";
import { confirmAction } from "./confirm";
import { isOwnText } from "./own-text";

export function removeButton(article: Article, onRemoved?: () => void): HTMLButtonElement {
  const title = articleLink(article).textContent;
  const button = document.createElement("button");
  button.className = "quiet remove";
  button.textContent = "Remove";
  button.ariaLabel = `Remove ${title}`;
  button.addEventListener("click", async () => {
    const warning = isOwnText(article.url)
      ? "The text itself will be deleted, with its translation and your notes, but not your saved words. You can't undo this."
      : "Its translation and your notes will be deleted too, but not your saved words. Reading it again means translating it again.";
    if (!(await confirmAction("Remove this article?", title, warning, "Remove"))) return;
    localStorage.removeItem(`place:${article.url}`);
    await removeArticle(article.url);
    onRemoved?.();
  });
  return button;
}
