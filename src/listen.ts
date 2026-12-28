import type { Settings } from "./settings";
import { showError } from "./status";

type Language = Settings["learningLanguage"];

// Kept until it ends, because Chrome can drop the events of an utterance nothing refers to.
let playing: { button: HTMLButtonElement; utterances: SpeechSynthesisUtterance[] } | undefined;

export function listenButton(text: string, language: Language): HTMLButtonElement {
  // Chrome loads its voices only once they're asked for, so this has them ready for the click.
  speechSynthesis.getVoices();
  const button = document.createElement("button");
  // In a form, it would submit it otherwise.
  button.type = "button";
  showPlaying(button, false);
  const problem = document.createElement("p");
  button.addEventListener("click", () => {
    problem.remove();
    const wasPlaying = playing?.button === button;
    stop();
    if (wasPlaying) return;
    play(button, text, language, (message) => {
      showError(problem, message);
      button.after(problem);
    });
  });
  return button;
}

function play(button: HTMLButtonElement, text: string, language: Language, onProblem: (message: string) => void) {
  const voice = chooseVoice(speechSynthesis.getVoices(), language, localStorage.getItem("voice"));
  if (!voice) {
    onProblem("Chrome has no Mandarin voice. Add a Chinese voice in your computer's settings, then restart Chrome.");
    return;
  }
  // One sentence at a time, because Chrome's online voices stop after about 15 seconds.
  const sentences = [...new Intl.Segmenter(language, { granularity: "sentence" }).segment(text)];
  const utterances = sentences.map(({ segment }) => {
    const utterance = new SpeechSynthesisUtterance(segment);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = Number(localStorage.getItem("speed") ?? 1);
    utterance.addEventListener("error", () => {
      // Stopping also counts as an error.
      if (playing?.utterances !== utterances) return;
      stop();
      onProblem(voice.localService ? "Couldn't play this. Try again." : "Couldn't play this. The voice needs the internet.");
    });
    return utterance;
  });
  utterances.at(-1)?.addEventListener("end", () => {
    if (playing?.utterances === utterances) stop();
  });
  playing = { button, utterances };
  showPlaying(button, true);
  // Otherwise Chrome keeps talking after the page is gone.
  window.addEventListener("pagehide", stop);
  for (const utterance of utterances) speechSynthesis.speak(utterance);
}

function stop() {
  if (!playing) return;
  showPlaying(playing.button, false);
  playing = undefined;
  speechSynthesis.cancel();
}

function showPlaying(button: HTMLButtonElement, isPlaying: boolean) {
  button.className = `quiet icon listen ${isPlaying ? "stop" : "volume"}`;
  button.textContent = isPlaying ? "Stop" : "Listen";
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
