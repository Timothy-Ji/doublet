import { articleLink, loadLatestArticles, siteName, translatedShare } from "./article-links";
import { removeButton } from "./remove-article";

const sidebar = document.querySelector<HTMLElement>("#articles")!;
const list = sidebar.querySelector("ul")!;
const toggleButton = document.querySelector<HTMLButtonElement>("#toggle-articles")!;
const url = new URLSearchParams(location.search).get("url");
// The same width as in reader.html. With less room, the sidebar covers the article instead of sitting beside it.
const hasRoom = matchMedia("(min-width: 64rem)");

async function showArticles() {
  const articles = await loadLatestArticles();
  list.replaceChildren(
    ...articles.map((article) => {
      const link = articleLink(article);
      if (article.url === url) link.ariaCurrent = "page";
      const details = document.createElement("span");
      details.lang = "en";
      details.textContent = `${siteName(article)} · ${translatedShare(article)}`;
      link.append(details);
      const item = document.createElement("li");
      item.append(link, removeButton(article, showArticles));
      return item;
    }),
  );
}

function open() {
  toggleButton.ariaExpanded = "true";
  sidebar.hidden = false;
  showArticles();
}

async function close() {
  toggleButton.ariaExpanded = "false";
  await slide("0", "-100%");
  // It may have been opened again meanwhile.
  if (toggleButton.ariaExpanded === "false") sidebar.hidden = true;
}

async function slide(from: string, to: string) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  await sidebar.animate([{ translate: from }, { translate: to }], { duration: 200, easing: "ease-out" }).finished;
}

toggleButton.addEventListener("click", () => {
  const isOpening = toggleButton.ariaExpanded === "false";
  if (hasRoom.matches) localStorage.setItem("articlesSidebar", isOpening ? "open" : "closed");
  if (isOpening) {
    open();
    slide("-100%", "0");
  } else {
    close();
  }
});

document.addEventListener("click", ({ target }) => {
  const isOutside = !(target as Element).closest("#articles, #toggle-articles, dialog");
  if (isOutside && !hasRoom.matches && toggleButton.ariaExpanded === "true") close();
});

document.addEventListener("keydown", ({ key }) => {
  // In a dialog, Escape only closes the dialog.
  if (document.querySelector("dialog[open]")) return;
  if (key === "Escape" && !hasRoom.matches && toggleButton.ariaExpanded === "true") close();
});

chrome.storage.local.onChanged.addListener((changes) => {
  if (sidebar.hidden || !Object.keys(changes).some((key) => key.startsWith("article:"))) return;
  // Replacing the links would take the keyboard focus away.
  if (!sidebar.contains(document.activeElement)) showArticles();
});

// Without sliding, so it seems to stay open while switching articles.
if (hasRoom.matches && localStorage.getItem("articlesSidebar") === "open") open();
