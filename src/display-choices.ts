import { listenButton, mandarinVoices } from "./listen";
import type { Settings } from "./settings";

const names = ["pinyin", "textSize", "theme", "voice", "speed"];

// The reading page's Reading menu and the Settings page have the same choices, so a change in one shows in the other.
export function connectDisplayChoices(
  form: HTMLFormElement,
  language: Settings["learningLanguage"],
  apply = () => {},
) {
  const voiceSelect = form.elements.namedItem("voice") as HTMLSelectElement;

  function show() {
    for (const name of names) {
      const choices = form.elements.namedItem(name) as RadioNodeList | HTMLSelectElement;
      // The browser's own storage, because it can be read before the page is first shown.
      choices.value = localStorage.getItem(name) ?? choices.value;
      if (name === "theme") document.documentElement.style.colorScheme = choices.value;
    }
    // The chosen voice may have been removed from this computer.
    if (voiceSelect.selectedIndex === -1) voiceSelect.value = "";
    apply();
  }

  function showVoices() {
    voiceSelect.replaceChildren(
      new Option("Automatic", ""),
      ...mandarinVoices().map(
        ({ name, voiceURI, localService }) => new Option(localService ? name : `${name} (online)`, voiceURI),
      ),
    );
    show();
  }

  showVoices();
  // Chrome finds the voices only after the page has loaded.
  speechSynthesis.addEventListener("voiceschanged", showVoices);
  // The same in Simplified and Traditional Chinese.
  voiceSelect.parentElement!.after(listenButton({ text: "你好！今天早上我喝了一杯咖啡。", places: [] }, language));

  // When they're changed in another tab.
  window.addEventListener("storage", show);
  form.addEventListener("change", ({ target }) => {
    const { name, value } = target as HTMLInputElement;
    if (!names.includes(name)) return;
    localStorage.setItem(name, value);
    show();
  });
}
