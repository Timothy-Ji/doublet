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

    for (const { segment, index } of segmenter.segment(paragraph)) {
      const sentence = segment.trim();
      if (sentence.length < 30 || sentence.length > 200) continue;
      if (!/^["“‘']?[A-Z]/.test(sentence) || !/[.!?]["”’']?$/.test(sentence)) continue;
      // Swapping a sentence that spans several text nodes would destroy the links or formatting in it.
      const start = index + segment.indexOf(sentence);
      const end = start + sentence.length;
      if (!textRanges.some((range) => range.start <= start && end <= range.end)) continue;
      found.push({ sentence, paragraph });
    }
  }

  // Skip sentences evenly in a long article, so the ones sent still cover all of it.
  const characters = found.reduce((total, { sentence }) => total + sentence.length, 0);
  const interval = Math.ceil(characters / maxCharacters);
  return found.filter((_, index) => index % interval === 0);
}

export function swapSentence(exercise: Exercise, language: string): boolean {
  for (const element of document.querySelectorAll("p")) {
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
