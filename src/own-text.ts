import type { ArticlePart } from "./article";

// A text the reader added is kept as an article, with this in place of a page's address.
// The ID never changes, because the text's notes and the reader's place in it are kept under it.
const urlStart = "text:";

export function newOwnTextUrl(): string {
  return urlStart + crypto.randomUUID();
}

export function isOwnText(url: string): boolean {
  return url.startsWith(urlStart);
}

// Each line is a paragraph. The title can be empty.
export function splitOwnText(title: string, text: string): ArticlePart[] {
  const paragraphs = text.split("\n").map((line) => line.trim()).filter(Boolean);
  const parts = paragraphs.map((paragraph): ArticlePart => ({ kind: "paragraph", text: paragraph }));
  return title.trim() ? [{ kind: "title", text: title.trim() }, ...parts] : parts;
}

// The other way around, for editing it.
export function joinOwnText(parts: ArticlePart[]): { title: string; text: string } {
  const paragraphs = parts.filter(({ kind }) => kind !== "title");
  return {
    title: parts.find(({ kind }) => kind === "title")?.text ?? "",
    text: paragraphs.map(({ text }) => text).join("\n\n"),
  };
}
