import type { Settings } from "./settings";
import { showError } from "./status";

type Language = Settings["learningLanguage"];
// Where the text is on the page, to highlight it as it's read: from this many characters into the element, without pinyin.
type Place = { element: Element; start: number };
export type Passage = { text: string; places: Place[]; isWord?: boolean };
type Reading = {
  // Scrolls along with the voice.
  follow: boolean;
  onEnd: (problem?: string) => void;
  sentence?: Range;
  // Kept until they end, because Chrome can drop the events of an utterance nothing refers to.
  utterances: SpeechSynthesisUtterance[];
};

let playing: Reading | undefined;

export function listenButton(passage: Passage, language: Language): HTMLButtonElement {
  loadVoices();
  const button = document.createElement("button");
  // In a form, it would submit it otherwise.
  button.type = "button";
  showPlaying(button, false);
  const problem = document.createElement("p");
  let isPlaying = false;
  button.addEventListener("click", () => {
    problem.remove();
    if (isPlaying) {
      stopListening();
      return;
    }
    isPlaying = true;
    showPlaying(button, true);
    listen([passage], language, false, (message) => {
      isPlaying = false;
      showPlaying(button, false);
      if (!message) return;
      showError(problem, message);
      button.after(problem);
    });
  });
  return button;
}

// Chrome loads its voices only once they're asked for, so this has them ready for the first click.
export function loadVoices() {
  speechSynthesis.getVoices();
}

// Reads the passages one after another.
export async function listen(
  passages: Passage[],
  language: Language,
  follow: boolean,
  onEnd: Reading["onEnd"],
) {
  stopListening();
  const reading: Reading = { follow, onEnd, utterances: [] };
  playing = reading;
  // Otherwise Chrome keeps talking after the page is gone.
  window.addEventListener("pagehide", stopListening);
  try {
    const voice = chooseVoice(speechSynthesis.getVoices(), language, localStorage.getItem("voice"));
    if (!voice) {
      throw new Error("Chrome has no Mandarin voice. Add a Chinese voice in your computer's settings, then restart Chrome.");
    }
    for (const passage of passages) {
      if (playing !== reading) return;
      await speak(reading, passage, voice, language);
    }
    if (playing === reading) end();
  } catch (error) {
    // Stopping also counts as an error.
    if (playing === reading) end((error as Error).message);
  }
}

export function stopListening() {
  if (playing) end();
}

function end(problem?: string) {
  const { onEnd } = playing!;
  playing = undefined;
  speechSynthesis.cancel();
  CSS.highlights.delete("spoken-sentence");
  CSS.highlights.delete("spoken-word");
  onEnd(problem);
}

function speak(reading: Reading, { text, places, isWord }: Passage, voice: SpeechSynthesisVoice, language: Language) {
  return new Promise<void>((resolve, reject) => {
    // One sentence at a time, because Chrome's online voices stop after about 15 seconds.
    const sentences = [...new Intl.Segmenter(language, { granularity: "sentence" }).segment(text)];
    reading.utterances = sentences.map(({ segment, index }) => {
      const utterance = new SpeechSynthesisUtterance(segment);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = Number(localStorage.getItem("speed") ?? 1);
      utterance.addEventListener("start", () => {
        if (playing !== reading) return;
        CSS.highlights.delete("spoken-word");
        const sentence = highlight(isWord ? "spoken-word" : "spoken-sentence", places, index, segment.length);
        if (reading.follow && sentence) scrollAlong(reading, sentence);
      });
      // Only some voices tell which word they're at.
      utterance.addEventListener("boundary", ({ name, charIndex, charLength }) => {
        if (playing !== reading || name !== "word" || isWord) return;
        highlight("spoken-word", places, index + charIndex, charLength);
      });
      utterance.addEventListener("error", () =>
        reject(new Error(voice.localService ? "Couldn't play this. Try again." : "Couldn't play this. The voice needs the internet.")),
      );
      return utterance;
    });
    reading.utterances.at(-1)?.addEventListener("end", () => resolve());
    for (const utterance of reading.utterances) speechSynthesis.speak(utterance);
  });
}

function scrollAlong(reading: Reading, sentence: Range) {
  const previous = reading.sentence?.getBoundingClientRect();
  reading.sentence = sentence;
  const { top, bottom } = sentence.getBoundingClientRect();
  // A reader who scrolled away from the voice wants to look at something else.
  if (previous && (previous.bottom < 0 || previous.top > innerHeight)) return;
  // Leaves room for the Stop button at the bottom of the window.
  if (bottom < innerHeight - 64) return;
  scrollBy({
    top: top - innerHeight / 4,
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
  });
}

// Pinyin isn't part of the text that's read.
export function textsWithoutPinyin(element: Element): Text[] {
  const texts: Text[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode as Text;
    if (!text.parentElement!.closest("rt")) texts.push(text);
  }
  return texts;
}

// Where some of an element's text is, counted in characters without pinyin.
export function textRanges(element: Element, start: number, length: number): Range[] {
  const ranges: Range[] = [];
  let position = 0;
  for (const text of textsWithoutPinyin(element)) {
    const from = Math.max(start - position, 0);
    const to = Math.min(start + length - position, text.length);
    if (from < to) {
      const range = document.createRange();
      range.setStart(text, from);
      range.setEnd(text, to);
      ranges.push(range);
    }
    position += text.length;
  }
  return ranges;
}

// Marks the text without changing the page, so an open word popup isn't disturbed. Gives back where it is in the last place.
function highlight(name: string, places: Place[], start: number, length: number): Range | undefined {
  const ranges = places.map((place) => textRanges(place.element, place.start + start, length));
  CSS.highlights.set(name, new Highlight(...ranges.flat()));
  const last = ranges.at(-1);
  if (!last?.length) return undefined;
  const whole = last[0].cloneRange();
  whole.setEnd(last.at(-1)!.endContainer, last.at(-1)!.endOffset);
  return whole;
}

function showPlaying(button: HTMLButtonElement, isPlaying: boolean) {
  button.className = `quiet icon listen ${isPlaying ? "stop" : "volume"}`;
  button.textContent = isPlaying ? "Stop" : "Listen";
  // The word popup shows only the icon.
  button.title = button.textContent;
}

export function mandarinVoices(voices = speechSynthesis.getVoices()): SpeechSynthesisVoice[] {
  // Not every Chinese voice, because zh-HK speaks Cantonese, which doesn't match the pinyin.
  return voices.filter(({ lang }) => /^(zh-(CN|TW)|cmn)/.test(lang));
}

export function chooseVoice(
  voices: SpeechSynthesisVoice[],
  language: Language,
  chosenVoice?: string | null,
): SpeechSynthesisVoice | undefined {
  const mandarin = mandarinVoices(voices);
  const region = language === "zh-Hant" ? "TW" : "CN";
  const score = (voice: SpeechSynthesisVoice) =>
    // Voices on this computer first, because the others send the text to an online service.
    (voice.localService ? 2 : 0) + (voice.lang.endsWith(region) ? 1 : 0);
  return mandarin.find(({ voiceURI }) => voiceURI === chosenVoice) ?? mandarin.sort((a, b) => score(b) - score(a))[0];
}
