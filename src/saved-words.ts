import type { SentenceWord } from "./dictionary";
import type { NotePlace } from "./notes";
import type { Settings } from "./settings";

// Copies everything it needs from the article, so it stays complete after the article is removed.
export type SavedWord = {
  word: SentenceWord;
  language: Settings["learningLanguage"];
  // The sentence it was found in, and how many characters into that it starts.
  place: NotePlace;
  wordStart: number;
  phrase: { text: string; meaning: string };
  article: { url: string; title: string };
  savedAt: number;
};

const keyStart = "word:";

// The Simplified form, so a word is the same one in both kinds of Chinese. Words the dictionary doesn't have get it from their parts.
export function wordKey({ text, entries, parts }: SentenceWord): string {
  if (entries.length > 0) return entries[0].simplified;
  return parts.length > 0 ? parts.map(wordKey).join("") : text;
}

export async function loadSavedWord(key: string): Promise<SavedWord | undefined> {
  const stored = await chrome.storage.local.get<Record<string, SavedWord | undefined>>(keyStart + key);
  return stored[keyStart + key];
}

export async function loadSavedWordKeys(): Promise<Set<string>> {
  const keys = (await chrome.storage.local.getKeys()).filter((key) => key.startsWith(keyStart));
  return new Set(keys.map((key) => key.slice(keyStart.length)));
}

// Also when it happens in another tab.
export function onSavedWordsChanged(listener: () => void) {
  chrome.storage.local.onChanged.addListener((changes) => {
    if (Object.keys(changes).some((key) => key.startsWith(keyStart))) listener();
  });
}

export async function loadSavedWords(): Promise<SavedWord[]> {
  const keys = [...(await loadSavedWordKeys())].map((key) => keyStart + key);
  return Object.values(await chrome.storage.local.get<Record<string, SavedWord>>(keys)).sort((a, b) => b.savedAt - a.savedAt);
}

export async function saveWord(savedWord: SavedWord): Promise<void> {
  await chrome.storage.local.set({ [keyStart + wordKey(savedWord.word)]: savedWord });
}

export async function removeWord({ word }: SavedWord): Promise<void> {
  await chrome.storage.local.remove(keyStart + wordKey(word));
}

// The sentence with the character at this position, and where in the text it starts.
export function sentenceAt(text: string, position: number, language: SavedWord["language"]): { sentence: string; start: number } {
  const { segment, index } = new Intl.Segmenter(language, { granularity: "sentence" }).segment(text).containing(position)!;
  return { sentence: segment.trim(), start: index + segment.search(/\S/) };
}
