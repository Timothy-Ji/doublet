import { loadArticles, type Article } from "./article";
import { isOwnText } from "./own-text";

export async function loadLatestArticles(): Promise<Article[]> {
  return (await loadArticles()).sort((a, b) => b.openedAt - a.openedAt);
}

export function articleLink({ url, language, parts: [title] }: Article): HTMLAnchorElement {
  const link = document.createElement("a");
  link.href = `reader.html?url=${encodeURIComponent(url)}`;
  // Without a title, an article can start with a picture that has no caption.
  const text = title.translation?.text || title.text || url;
  // A text the reader added without a title starts with a paragraph, which can be long.
  link.textContent = title.kind === "paragraph" && text.length > 60 ? `${text.slice(0, 60)}…` : text;
  if (title.translation) link.lang = language;
  return link;
}

export function siteName({ url }: Article): string {
  if (isOwnText(url)) return "Your own text";
  return new URL(url).hostname.replace(/^www\./, "");
}

export function addedOn({ addedAt, openedAt }: Article): string {
  return `Added ${new Date(addedAt ?? openedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}`;
}

// One text for each model, in the order they were first used in the article.
export function translatedBy({ isChinese, parts }: Article): string[] {
  const timesByModel = new Map<string, number[]>();
  for (const { translation } of parts) {
    if (!translation || (isChinese && !translation.english)) continue;
    const { aiModel = "an unknown model", translatedAt } = translation;
    const times = timesByModel.get(aiModel) ?? [];
    if (translatedAt) times.push(translatedAt);
    timesByModel.set(aiModel, times);
  }
  const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
  return [...timesByModel].map(([aiModel, times]) => {
    const dates = times.length ? ` on ${dateFormat.formatRange(Math.min(...times), Math.max(...times))}` : "";
    return `Translated by ${aiModel}${dates}`;
  });
}

export function translatedShare({ isChinese, parts }: Article): string {
  if (isChinese) return "Written in Chinese";
  const toTranslate = parts.filter(({ kind, text }) => kind !== "code" && text);
  const translated = toTranslate.filter(({ translation }) => translation);
  return `${Math.floor((translated.length / toTranslate.length) * 100)}% translated`;
}
