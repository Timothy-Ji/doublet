import type { Exercise, PageSentence } from "./exercise";

// Chrome copies these functions into the page, so they can't use anything defined outside them.

export function collectSentences(): PageSentence[] {
  const maxCharacters = 6000;
  const onOrBelowScreen: PageSentence[] = [];
  const aboveScreen: PageSentence[] = [];
  const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });

  for (const element of document.querySelectorAll("p")) {
    const { bottom, height } = element.getBoundingClientRect();
    if (height === 0) continue;
    if (element.closest("nav, header, footer, aside, form, [contenteditable]")) continue;

    const paragraph = element.textContent;
    const textRanges: { start: number; end: number }[] = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let position = 0;
    while (walker.nextNode()) {
      const start = position;
      position += walker.currentNode.nodeValue!.length;
      if (!walker.currentNode.parentElement!.closest("a, button, [data-doublet]")) {
        textRanges.push({ start, end: position });
      }
    }

    for (const { segment, index } of segmenter.segment(paragraph)) {
      const sentence = segment.trim();
      if (sentence.length < 30 || sentence.length > 200) continue;
      if (!/^["“‘']?[A-Z]/.test(sentence) || !/[.!?]["”’']?$/.test(sentence)) continue;
      // Swapping a sentence that spans several text nodes would destroy the links or formatting in it.
      const start = index + segment.indexOf(sentence);
      const end = start + sentence.length;
      if (!textRanges.some((range) => range.start <= start && end <= range.end)) continue;
      (bottom > 0 ? onOrBelowScreen : aboveScreen).push({ sentence, paragraph });
    }
  }

  // Start where the reader is, and use earlier text only if there isn't enough after it.
  const collected: PageSentence[] = [];
  let characters = 0;
  for (const pageSentence of [...onOrBelowScreen, ...aboveScreen]) {
    characters += pageSentence.sentence.length;
    if (characters > maxCharacters) break;
    collected.push(pageSentence);
  }
  return collected;
}

export function swapSentence(exercise: Exercise, language: string) {
  for (const element of document.querySelectorAll("p")) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const textNode = walker.currentNode as Text;
      const start = textNode.data.indexOf(exercise.originalSentence);
      if (start === -1) continue;

      const swapped = document.createElement("span");
      swapped.dataset.doublet = "";
      swapped.lang = language;
      swapped.textContent = exercise.adjustedTranslation;
      swapped.title = "Swapped by Doublet. Click to practice.";
      swapped.role = "button";
      swapped.tabIndex = 0;
      swapped.style.cssText = "cursor: pointer; background: #f9735233; border-bottom: 2px solid #f97352;";
      swapped.addEventListener("click", () => chrome.runtime.sendMessage(exercise));
      swapped.addEventListener("keydown", (event) => {
        if (event.key === "Enter") chrome.runtime.sendMessage(exercise);
      });

      const sentenceNode = textNode.splitText(start);
      sentenceNode.splitText(exercise.originalSentence.length);
      sentenceNode.replaceWith(swapped);
      return;
    }
  }
}

export function hasSwappedSentence(): boolean {
  return document.querySelector("[data-doublet]") !== null;
}
