import type { Article } from "./article";
import { confirmAction } from "./confirm";
import { textRanges } from "./listen";
import { deleteNote, findPart, findQuote, loadNotes, saveNote, type Note } from "./notes";
import type { SelectedText } from "./selection-menu";
import { showError } from "./status";
import { fadeIn } from "./words";

// The parts are the numbers of the article's parts its places are in, or -1 for text the site has changed.
// The lost quotes are the Chinese it was about that isn't in the article anymore.
type ShownNote = { note: Note; parts: number[]; card: HTMLElement; lostQuotes: HTMLElement; ranges: Range[] };

const changedSection = document.querySelector<HTMLElement>("#changed-notes")!;

// The notes of an article, beside its paragraphs. The text they're about is marked.
export async function connectNotes(article: Article) {
  const chineseByPart: Element[] = [];
  const notes: ShownNote[] = (await loadNotes(article.url)).map((note) => {
    const shownNote = createNote(note, note.places.map((place) => findPart(article.parts, place)));
    findText(shownNote);
    showText(shownNote);
    return shownNote;
  });
  let clicked: ShownNote | undefined;
  let pointedAt: ShownNote | undefined;

  for (const { parts, card } of notes) {
    if (parts.some((part) => part !== -1)) continue;
    changedSection.append(card);
    changedSection.hidden = false;
  }

  function createNote(note: Note, parts: number[]): ShownNote {
    const card = document.createElement("div");
    card.className = "note";
    const lostQuotes = document.createElement("p");
    lostQuotes.className = "lost-quotes";
    lostQuotes.hidden = true;
    const shownNote = { note, parts, card, lostQuotes, ranges: [] };
    card.addEventListener("pointerenter", () => {
      pointedAt = shownNote;
      markText();
    });
    card.addEventListener("pointerleave", () => {
      pointedAt = undefined;
      markText();
    });
    card.addEventListener("focusin", () => choose(shownNote));
    return shownNote;
  }

  // Called for each part once its Chinese is on the page.
  function showNotes(part: number, chinese: Element) {
    chineseByPart[part] = chinese;
    for (const shownNote of notes) {
      if (!shownNote.parts.includes(part)) continue;
      if (firstPart(shownNote) === part) placeCard(shownNote);
      findText(shownNote);
    }
    markText();
  }

  function addNote(selected: SelectedText[]) {
    const places = selected.map(({ element, start, end }) => {
      const part = chineseByPart.indexOf(element);
      const { text, translation } = article.parts[part];
      return { part, original: text, start, quote: translation!.text.slice(start, end) };
    });
    const shownNote = createNote({ id: crypto.randomUUID(), text: "", places, language: article.language }, places.map(({ part }) => part));
    notes.push(shownNote);
    findText(shownNote);
    placeCard(shownNote);
    showForm(shownNote);
    fadeIn(shownNote.card);
  }

  // In the order of the text.
  function placeCard({ note, parts, card }: ShownNote) {
    const start = ({ note, parts }: Pick<ShownNote, "note" | "parts">) => {
      const index = parts.findIndex((part) => part !== -1);
      const found = findQuote(article.parts[parts[index]].translation!.text, note.places[index]);
      return found === -1 ? note.places[index].start : found;
    };
    const container = chineseByPart[firstPart({ parts })!].parentElement!.querySelector(".notes")!;
    const next = [...container.children].find((other) => start(notes.find((shown) => shown.card === other)!) > start({ note, parts }));
    container.insertBefore(card, next ?? null);
  }

  // Finds the text to mark, and shows what can't be marked in the note instead.
  function findText(shownNote: ShownNote) {
    const { note, parts, lostQuotes } = shownNote;
    const lost: string[] = [];
    shownNote.ranges = note.places.flatMap((place, index) => {
      const part = parts[index];
      const chinese = chineseByPart[part];
      // Not translated yet.
      if (part !== -1 && !chinese) return [];
      const start = part === -1 ? -1 : findQuote(article.parts[part].translation!.text, place);
      if (start !== -1) return textRanges(chinese, start, place.quote.length);
      lost.push(place.quote);
      return [];
    });
    const quotes = document.createElement("span");
    quotes.lang = note.language ?? article.language;
    quotes.textContent = lost.join(" … ");
    lostQuotes.replaceChildren("About earlier text: ", quotes);
    lostQuotes.hidden = lost.length === 0;
  }

  function showText(shownNote: ShownNote) {
    const { note, card } = shownNote;
    const text = document.createElement("p");
    text.textContent = note.text;
    const editButton = document.createElement("button");
    editButton.className = "quiet icon icon-only pencil";
    editButton.textContent = "Edit";
    editButton.title = "Edit";
    editButton.addEventListener("click", () => showForm(shownNote));
    const deleteButton = document.createElement("button");
    deleteButton.className = "quiet icon icon-only trash";
    deleteButton.textContent = "Delete";
    deleteButton.title = "Delete";
    const problem = document.createElement("p");
    problem.hidden = true;
    deleteButton.addEventListener("click", async () => {
      if (!(await confirmAction("Delete this note?", note.text, "You can't undo this.", "Delete"))) return;
      try {
        await deleteNote(article.url, note.id);
      } catch (error) {
        console.error("Could not delete the note.", error);
        problem.hidden = false;
        showError(problem, "Couldn't delete the note. Try again.");
        return;
      }
      remove(shownNote);
    });
    const actions = document.createElement("div");
    actions.className = "note-actions";
    actions.append(editButton, deleteButton);
    const textRow = document.createElement("div");
    textRow.className = "note-text";
    textRow.append(text, actions);
    card.replaceChildren(shownNote.lostQuotes, textRow, noteTime(note), problem);
  }

  function showForm(shownNote: ShownNote) {
    const { note, card } = shownNote;
    const form = document.createElement("form");
    form.innerHTML = `
      <textarea aria-label="Note" rows="2" required></textarea>
      <div class="note-actions">
        <button class="primary">Save</button>
        <button type="button">Cancel</button>
      </div>
      <p hidden></p>`;
    const textBox = form.querySelector("textarea")!;
    const [saveButton, cancelButton] = form.querySelectorAll("button");
    const problem = form.querySelector("p")!;
    textBox.value = note.text;
    textBox.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) form.requestSubmit();
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      textBox.value = textBox.value.trim();
      if (!form.reportValidity()) return;
      saveButton.disabled = true;
      const text = textBox.value;
      if (text === note.text) {
        showText(shownNote);
        return;
      }
      const time = note.text ? { editedAt: Date.now() } : { createdAt: Date.now() };
      try {
        await saveNote(article.url, { ...note, ...time, text });
      } catch (error) {
        console.error("Could not save the note.", error);
        problem.hidden = false;
        showError(problem, "Couldn't save the note. Try again.");
        saveButton.disabled = false;
        return;
      }
      Object.assign(note, time, { text });
      showText(shownNote);
    });
    cancelButton.addEventListener("click", () => {
      if (note.text) showText(shownNote);
      else remove(shownNote);
    });
    card.replaceChildren(shownNote.lostQuotes, form);
    textBox.focus();
  }

  function remove(shownNote: ShownNote) {
    notes.splice(notes.indexOf(shownNote), 1);
    shownNote.card.remove();
    changedSection.hidden = !changedSection.querySelector(".note");
    if (pointedAt === shownNote) pointedAt = undefined;
    if (clicked === shownNote) clicked = undefined;
    markText();
  }

  function choose(shownNote: ShownNote | undefined) {
    clicked?.card.classList.remove("chosen");
    clicked = shownNote;
    clicked?.card.classList.add("chosen");
    markText();
  }

  // By word, as clicking looks up words, so all of a word and its pinyin counts. Between words, it's what's at the click.
  function noteAt(target: Element, x: number, y: number): ShownNote | undefined {
    const word = target.closest(".word");
    const found = notes.filter(({ ranges }) =>
      ranges.some((range) => (word ? range.intersectsNode(word) : target.closest(".chinese") && isAt(range, x, y))),
    );
    // The shortest, because a longer one around it can still be clicked elsewhere.
    const length = ({ note }: ShownNote) => note.places.reduce((total, { quote }) => total + quote.length, 0);
    return found.sort((a, b) => length(a) - length(b))[0];
  }

  function markText() {
    const chosen = pointedAt ?? clicked;
    const marked = new Highlight(...notes.flatMap(({ ranges }) => ranges));
    const markedStronger = new Highlight(...(chosen?.ranges ?? []));
    // Under everything that shows only for a moment.
    marked.priority = -2;
    markedStronger.priority = -1;
    CSS.highlights.set("note", marked);
    CSS.highlights.set("chosen-note", markedStronger);
  }

  document.addEventListener("click", ({ target, clientX, clientY }) => {
    // The end of selecting text.
    if (!(target instanceof Element) || !getSelection()!.isCollapsed) return;
    const card = target.closest(".note");
    if (card) choose(notes.find((shownNote) => shownNote.card === card));
    // Pressing a button in a card or the menu can take that button off the page, and the click isn't on the article then.
    // Popups can be over the text of a note, and using one isn't a click on that text.
    else if (target.isConnected && !target.closest("[popover], dialog")) choose(noteAt(target, clientX, clientY));
  });

  window.addEventListener("beforeunload", (event) => {
    const hasUnsavedText = notes.some(({ note, card }) => {
      const textBox = card.querySelector("textarea");
      return textBox && textBox.value.trim() !== note.text;
    });
    if (hasUnsavedText) event.preventDefault();
  });

  return { showNotes, addNote };
}

function firstPart({ parts }: Pick<ShownNote, "parts">): number | undefined {
  return parts.find((part) => part !== -1);
}

function noteTime({ createdAt, editedAt }: Note): HTMLElement | string {
  const date = (time?: number) => time && new Date(time).toLocaleDateString(undefined, { dateStyle: "medium" });
  const created = date(createdAt);
  const edited = date(editedAt);
  if (!created && !edited) return "";
  const element = document.createElement("p");
  element.className = "note-time";
  if (!edited) element.textContent = `${created}`;
  else if (!created) element.textContent = `Edited ${edited}`;
  else element.textContent = created === edited ? `${created}, edited` : `${created}, edited ${edited}`;
  return element;
}

function isAt(range: Range, x: number, y: number): boolean {
  return [...range.getClientRects()].some(({ left, right, top, bottom }) => x >= left && x <= right && y >= top && y <= bottom);
}
