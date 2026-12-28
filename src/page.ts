import type { AnswerReview, Exercise, PageSentence } from "./exercise";

// Chrome copies these functions into the page, so they can't use anything defined outside them.

export function collectSentences(): PageSentence[] {
  const maxCharacters = 6000;
  const found: PageSentence[] = [];
  const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });

  for (const element of document.querySelectorAll("p")) {
    const { bottom, height } = element.getBoundingClientRect();
    // The reader has already passed what is above the screen.
    if (height === 0 || bottom <= 0) continue;
    // A second swap would take away the English that helps with the first.
    if (element.querySelector("[data-doublet]")) continue;
    if (element.closest("nav, header, footer, aside, form, [contenteditable]")) continue;

    const paragraph = element.textContent;
    const textRanges: { start: number; end: number }[] = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let position = 0;
    while (walker.nextNode()) {
      const start = position;
      position += walker.currentNode.nodeValue!.length;
      if (!walker.currentNode.parentElement!.closest("a, button")) {
        textRanges.push({ start, end: position });
      }
    }

    // Line breaks and titles look like sentence ends. The replacements keep every position the same.
    const splittable = paragraph.replace(/\n/g, " ").replace(/\b(Mr|Mrs|Ms|Dr|Prof|St)\./g, "$1 ");
    for (const { segment, index } of segmenter.segment(splittable)) {
      const start = index + segment.length - segment.trimStart().length;
      const end = start + segment.trim().length;
      const sentence = paragraph.slice(start, end);
      if (sentence.length < 30 || sentence.length > 200) continue;
      if (!/^["“‘']?[A-Z]/.test(sentence) || !/[.!?]["”’']?$/.test(sentence)) continue;
      // Swapping a sentence that spans several text nodes would destroy the links or formatting in it.
      if (!textRanges.some((range) => range.start <= start && end <= range.end)) continue;
      found.push({ sentence, paragraph });
    }
  }

  // Skip sentences evenly in a long article, so the ones sent still cover all of it.
  const characters = found.reduce((total, { sentence }) => total + sentence.length, 0);
  const interval = Math.ceil(characters / maxCharacters);
  return found.filter((_, index) => index % interval === 0);
}

export function collectSelectedSentences(): (PageSentence & { canSwap: boolean })[] {
  for (const element of document.querySelectorAll("[data-doublet-selected]")) {
    element.removeAttribute("data-doublet-selected");
  }
  const selection = getSelection();
  if (!selection?.rangeCount) return [];
  const selected = selection.getRangeAt(0);

  // The selection can be in a heading or a list, not only in a paragraph.
  const elements = new Set<Element>();
  const selectedWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (selectedWalker.nextNode()) {
    const node = selectedWalker.currentNode;
    if (!selected.intersectsNode(node) || !node.nodeValue!.trim()) continue;
    let element = node.parentElement!;
    if (!element.checkVisibility() || element.closest("[contenteditable]")) continue;
    while (getComputedStyle(element).display.startsWith("inline")) element = element.parentElement!;
    elements.add(element);
  }

  const found: (PageSentence & { canSwap: boolean })[] = [];
  const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
  for (const element of elements) {
    const text = element.textContent;
    const textRanges: { start: number; end: number }[] = [];
    const selectedRanges: { start: number; end: number }[] = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let position = 0;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const start = position;
      position += node.nodeValue!.length;
      if (node.parentElement!.closest("[data-doublet]")) continue;
      if (!node.parentElement!.closest("a, button")) textRanges.push({ start, end: position });
      if (!selected.intersectsNode(node)) continue;
      selectedRanges.push({
        start: node === selected.startContainer ? start + selected.startOffset : start,
        end: node === selected.endContainer ? start + selected.endOffset : position,
      });
    }

    // The AI needs the English that earlier swaps replaced.
    const original = element.cloneNode(true) as Element;
    for (const swapped of original.querySelectorAll<HTMLElement>("[data-doublet]")) {
      swapped.replaceWith(swapped.dataset.doublet!);
    }

    // The same splitting as in collectSentences.
    const splittable = text.replace(/\n/g, " ").replace(/\b(Mr|Mrs|Ms|Dr|Prof|St)\./g, "$1 ");
    for (const { segment, index } of segmenter.segment(splittable)) {
      const start = index + segment.length - segment.trimStart().length;
      const end = start + segment.trim().length;
      const sentence = text.slice(start, end);
      if (!/[a-z]/i.test(sentence)) continue;
      if (!selectedRanges.some((range) => Math.max(range.start, start) < Math.min(range.end, end))) continue;
      const canSwap = textRanges.some((range) => range.start <= start && end <= range.end);
      found.push({ sentence, paragraph: original.textContent, canSwap });
    }
    // Lets swapSentence look here first, in case the same sentence is elsewhere on the page.
    element.setAttribute("data-doublet-selected", "");
  }
  return found;
}

export function swapSentence(exercise: Exercise, language: string): boolean {
  const elements = [...document.querySelectorAll("[data-doublet-selected]"), ...document.querySelectorAll("p")];
  for (const element of elements) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const textNode = walker.currentNode as Text;
      const start = textNode.data.indexOf(exercise.originalSentence);
      if (start === -1) continue;

      const swapped = document.createElement("span");
      swapped.dataset.doublet = exercise.originalSentence;
      swapped.lang = language;
      swapped.textContent = exercise.translation;
      swapped.title = "Swapped by Doublet. Click to practice.";
      swapped.role = "button";
      swapped.tabIndex = 0;
      swapped.style.cssText = "cursor: pointer; border-bottom: 2px solid #dd5630;";
      swapped.addEventListener("click", () => chrome.runtime.sendMessage(exercise));
      swapped.addEventListener("keydown", (event) => {
        if (event.key === "Enter") chrome.runtime.sendMessage(exercise);
      });

      const sentenceNode = textNode.splitText(start);
      sentenceNode.splitText(exercise.originalSentence.length);
      sentenceNode.replaceWith(swapped);
      return true;
    }
  }
  return false;
}

export function markFinished(originalSentence: string, result: AnswerReview["verdict"] | "Answer shown") {
  // Fixed colors that show up on both light and dark pages.
  const color = {
    Correct: "#1f9348",
    "Mostly correct": "#6b8e14",
    "Partly correct": "#b07d0c",
    "Not quite": "#cf4a68",
    "Answer shown": "#828282",
  }[result];
  for (const swapped of document.querySelectorAll<HTMLElement>("[data-doublet]")) {
    if (swapped.dataset.doublet !== originalSentence) continue;
    swapped.style.background = `${color}26`;
    swapped.style.borderBottomColor = color;
    swapped.title = `${result}. Click to see it again.`;
  }
}

export function hasSwappedSentence(): boolean {
  return document.querySelector("[data-doublet]") !== null;
}
