/* global document, localStorage, addEventListener */
// A plain script instead of a module, so it runs before the page is first drawn and the wrong theme never flashes.
function applyTheme() {
  document.documentElement.style.colorScheme = localStorage.getItem("theme") ?? "";
}

applyTheme();
// When it's changed on another Doublet page.
addEventListener("storage", applyTheme);
