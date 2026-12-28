const names = ["pinyin", "textSize", "theme"];

// The reading page's Display menu and the Settings page have the same choices, so a change in one shows in the other.
export function connectDisplayChoices(form: HTMLFormElement, apply = () => {}) {
  function show() {
    for (const name of names) {
      const choices = form.elements.namedItem(name) as RadioNodeList;
      // The browser's own storage, because it can be read before the page is first shown.
      choices.value = localStorage.getItem(name) ?? choices.value;
      if (name === "theme") document.documentElement.style.colorScheme = choices.value;
    }
    apply();
  }

  show();
  // When they're changed in another tab.
  window.addEventListener("storage", show);
  form.addEventListener("change", ({ target }) => {
    const { name, value } = target as HTMLInputElement;
    if (!names.includes(name)) return;
    localStorage.setItem(name, value);
    show();
  });
}
