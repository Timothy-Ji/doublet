import { listen, loadVoices, stopListening, textsWithoutPinyin, type Passage } from "./listen";
import type { Settings } from "./settings";
import { showError } from "./status";
import { hideWordMeaning } from "./words";

const menu = document.querySelector<HTMLElement>("#selection-menu")!;
const listenButton = document.querySelector("#listen")!;
const listenFromHereButton = document.querySelector("#listen-from-here")!;
const addNoteButton = document.querySelector("#add-note")!;
const stopButton = document.querySelector<HTMLElement>("#stop-listening")!;
const problem = document.querySelector<HTMLElement>("#listening-problem")!;

export type SelectedText = { element: Element; start: number; end: number };

// The menu for selected Chinese text. Reading on needs the next Chinese text after the one it's at, until there is none.
export function connectSelectionMenu(
  language: Settings["learningLanguage"],
  nextChinese: (element: Element) => Promise<Element | undefined>,
  addNote: (selected: SelectedText[]) => void,
) {
  loadVoices();
  let selected: SelectedText[] = [];

  function showMenu() {
    selected = selectedChinese();
    if (selected.length === 0) {
      menu.hidePopover();
      return;
    }
    hideWordMeaning();
    problem.hidden = true;
    menu.showPopover();
    placeMenu();
  }

  // Edge shows its own menu over this one, unless the mouse release that ends the selecting is blocked.
  // Other releases aren't, because clicking selected text clears the selection that way.
  let hasSelected = false;
  document.addEventListener("pointerdown", () => (hasSelected = false));
  document.addEventListener("mouseup", (event) => {
    if (hasSelected && selectedChinese().length > 0) event.preventDefault();
  });

  // After the click, because clicking selected text clears the selection only then.
  document.addEventListener("pointerup", () => setTimeout(showMenu));
  document.addEventListener("keyup", ({ key, shiftKey, ctrlKey, metaKey }) => {
    if (shiftKey || ctrlKey || metaKey || ["Shift", "Control", "Meta"].includes(key)) showMenu();
  });
  document.addEventListener("selectionchange", () => {
    hasSelected = true;
    const selection = getSelection()!;
    document.body.classList.toggle("selecting", !selection.isCollapsed);
    if (selection.isCollapsed) {
      menu.hidePopover();
      CSS.highlights.delete("selected");
      return;
    }
    const highlight = new Highlight(selection.getRangeAt(0));
    // Over the listening highlights.
    highlight.priority = 1;
    CSS.highlights.set("selected", highlight);
  });
  document.addEventListener("keydown", ({ key }) => {
    if (key === "Escape" && menu.matches(":popover-open")) getSelection()!.removeAllRanges();
  });
  // Otherwise the click clears the selection first.
  menu.addEventListener("pointerdown", (event) => event.preventDefault());
  menu.addEventListener("mousedown", (event) => event.preventDefault());

  function start(passages: Iterable<Passage> | AsyncIterable<Passage>) {
    // The browser's own highlight would hide the one that follows the voice.
    getSelection()!.removeAllRanges();
    // Before showing the Stop button, because ending an earlier reading hides it.
    stopListening();
    stopButton.hidden = false;
    listen(passages, language, true, (message) => {
      stopButton.hidden = true;
      problem.hidden = !message;
      if (message) showError(problem, message);
    });
  }

  listenButton.addEventListener("click", () => start(selected.map(passage)));
  listenFromHereButton.addEventListener("click", () => start(readOn(selected[0])));
  stopButton.addEventListener("click", stopListening);
  addNoteButton.addEventListener("click", () => {
    getSelection()!.removeAllRanges();
    addNote(selected);
  });

  async function* readOn({ element, start }: SelectedText) {
    yield passage({ element, start });
    for (let next = await nextChinese(element); next; next = await nextChinese(next)) yield passage({ element: next, start: 0 });
  }
}

function passage({ element, start, end }: { element: Element; start: number; end?: number }): Passage {
  const text = textsWithoutPinyin(element).map(({ data }) => data).join("");
  return { text: text.slice(start, end), places: [{ element, start }] };
}

function selectedChinese(): SelectedText[] {
  const selection = getSelection()!;
  if (selection.isCollapsed) return [];
  const range = selection.getRangeAt(0);
  const selected: SelectedText[] = [];
  for (const element of document.querySelectorAll(".chinese")) {
    if (!range.intersectsNode(element)) continue;
    let position = 0;
    let start = -1;
    let end = -1;
    let selectedText = "";
    for (const text of textsWithoutPinyin(element)) {
      if (range.intersectsNode(text)) {
        const from = text === range.startContainer ? range.startOffset : 0;
        const to = text === range.endContainer ? range.endOffset : text.length;
        if (from < to) {
          if (start === -1) start = position + from;
          end = position + to;
          selectedText += text.data.slice(from, to);
        }
      }
      position += text.length;
    }
    // Punctuation alone has no sound.
    if (/[\p{L}\p{N}]/u.test(selectedText)) selected.push({ element, start, end });
  }
  return selected;
}

// Above the selection, or below it where there's no room, but always in the window.
function placeMenu() {
  const selection = getSelection()!.getRangeAt(0).getBoundingClientRect();
  const { width, height } = menu.getBoundingClientRect();
  const headerBottom = document.querySelector("header")!.getBoundingClientRect().bottom;
  const gap = 8;
  let top = selection.top - height - gap;
  if (top < headerBottom) top = selection.bottom + gap;
  top = Math.max(headerBottom + gap, Math.min(top, innerHeight - height - gap));
  const left = Math.max(gap, Math.min(selection.left, document.documentElement.clientWidth - width - gap));
  // From the top of the page, so it scrolls along with the text.
  menu.style.top = `${top + scrollY}px`;
  menu.style.left = `${left + scrollX}px`;
}
