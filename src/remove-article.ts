import { removeArticle, type Article } from "./article";
import { articleLink } from "./article-links";

export function removeButton(article: Article, onRemoved?: () => void): HTMLButtonElement {
  const title = articleLink(article).textContent;
  const button = document.createElement("button");
  button.className = "quiet remove";
  button.textContent = "Remove";
  button.ariaLabel = `Remove ${title}`;
  button.addEventListener("click", async () => {
    if (!(await confirmRemoval(title))) return;
    localStorage.removeItem(`place:${article.url}`);
    await removeArticle(article.url);
    onRemoved?.();
  });
  return button;
}

function confirmRemoval(title: string): Promise<boolean> {
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-labelledby", "dialog-heading");
  // Lets a click outside cancel, as Escape does.
  dialog.setAttribute("closedby", "any");
  dialog.innerHTML = `
    <form method="dialog">
      <h2 id="dialog-heading">Remove this article?</h2>
      <p class="article-title"></p>
      <p>Its translation will be deleted too. Reading it again means translating it again.</p>
      <div class="actions">
        <button class="primary" value="remove">Remove</button>
        <button value="cancel" autofocus>Cancel</button>
      </div>
    </form>`;
  dialog.querySelector(".article-title")!.textContent = title;
  document.body.append(dialog);
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(dialog.returnValue === "remove");
    });
  });
}
