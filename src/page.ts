import type { Exercise } from "./exercise";

// Chrome copies these functions into the page, so they can't use anything defined outside them.

export function findUnreadSentence(): { sentence: string; paragraph: string } | null {
  const candidates: { sentence: string; paragraph: string; top: number }[] = [];
  const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });

  for (const element of document.querySelectorAll("p")) {
    const { top, height } = element.getBoundingClientRect();
    if (top < innerHeight || height === 0) continue;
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
      candidates.push({ sentence, paragraph, top });
      break;
    }
  }

  // Aim a screen ahead, so the reader doesn't reach the sentence while the AI is still writing.
  const chosen = candidates.find(({ top }) => top > 2 * innerHeight) ?? candidates.at(-1);
  return chosen ? { sentence: chosen.sentence, paragraph: chosen.paragraph } : null;
}

export function swapSentence(exercise: Exercise, language: string): boolean {
  for (const element of document.querySelectorAll("p")) {
    if (element.getBoundingClientRect().top < innerHeight) continue;

    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const textNode = walker.currentNode as Text;
      const start = textNode.data.indexOf(exercise.originalSentence);
      if (start === -1) continue;

      const swapped = document.createElement("span");
      swapped.dataset.doublet = "";
      swapped.lang = language;
      swapped.textContent = exercise.adjustedTranslation;
      swapped.title = "Swapped by Doublet. Click to practise.";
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
      return true;
    }
  }
  return false;
}
