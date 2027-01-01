import type { ArticlePart } from "./article";
import type { Settings } from "./settings";

export type Note = {
  id: string;
  text: string;
  places: NotePlace[];
  // The language of the quotes, because the article can be translated again into the other kind of Chinese.
  // The first notes were saved without it and without a time.
  language?: Settings["learningLanguage"];
  // In milliseconds. A note that was never edited has no editedAt.
  createdAt?: number;
  editedAt?: number;
};
// Which text of which part a note is about. Selecting across paragraphs gives one place for each.
export type NotePlace = { part: number; original: string; start: number; quote: string };

export function notesKey(url: string): string {
  return `notes:${url}`;
}

// Apart from the article, because another tab that is still translating would save its older copy over them.
export async function loadNotes(url: string): Promise<Note[]> {
  const key = notesKey(url);
  const stored = await chrome.storage.local.get<Record<string, Note[] | undefined>>(key);
  return stored[key] ?? [];
}

export async function saveNote(url: string, note: Note): Promise<void> {
  const notes = await loadNotes(url);
  const index = notes.findIndex(({ id }) => id === note.id);
  if (index === -1) notes.push(note);
  else notes[index] = note;
  await chrome.storage.local.set({ [notesKey(url)]: notes });
}

export async function deleteNote(url: string, id: string): Promise<void> {
  const notes = await loadNotes(url);
  await chrome.storage.local.set({ [notesKey(url)]: notes.filter((note) => note.id !== id) });
}

// The number of the part a place is in now, or -1 if the site has changed its text. The site can have added or removed
// parts before it, and short parts can repeat, so this takes the nearest match.
export function findPart(parts: ArticlePart[], place: NotePlace): number {
  let nearest = -1;
  parts.forEach(({ text }, index) => {
    if (text !== place.original) return;
    if (nearest === -1 || Math.abs(index - place.part) < Math.abs(nearest - place.part)) nearest = index;
  });
  return nearest;
}

// Where a place's quote starts in the part's translation now, or -1 if a new translation words it differently.
// It takes the nearest match, because the same word can be there more than once.
export function findQuote(translation: string, { start, quote }: NotePlace): number {
  const before = translation.lastIndexOf(quote, start);
  const after = translation.indexOf(quote, start);
  if (before === -1 || after === -1) return Math.max(before, after);
  return start - before < after - start ? before : after;
}
