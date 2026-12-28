import { loadArticles, type Article } from "./article";

export async function loadLatestArticles(): Promise<Article[]> {
  return (await loadArticles()).sort((a, b) => b.openedAt - a.openedAt);
}

export function articleLink({ url, language, parts: [title] }: Article): HTMLAnchorElement {
  const link = document.createElement("a");
  link.href = `reader.html?url=${encodeURIComponent(url)}`;
  // Without a title, an article can start with a picture that has no caption.
  link.textContent = title.translation?.text || title.text || url;
  if (title.translation) link.lang = language;
  return link;
}

export function siteName({ url }: Article): string {
  return new URL(url).hostname.replace(/^www\./, "");
}

export function addedOn({ addedAt, openedAt }: Article): string {
  return `Added ${new Date(addedAt ?? openedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}`;
}

export function translatedShare({ parts }: Article): string {
  const toTranslate = parts.filter(({ kind, text }) => kind !== "code" && text);
  const translated = toTranslate.filter(({ translation }) => translation);
  return `${Math.floor((translated.length / toTranslate.length) * 100)}% translated`;
}
