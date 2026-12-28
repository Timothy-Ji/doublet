import { loadSavedWord, removeWord, saveWord, wordKey, type SavedWord } from "./saved-words";
import { showError } from "./status";

// Saves a word, or removes it if it's already saved, whichever article that was in.
export function bookmarkButton(newWord: SavedWord): HTMLButtonElement {
  // Kept after removing it, so another click puts it back as it was.
  let savedWord = newWord;
  let isSaved = false;
  const button = document.createElement("button");
  const problem = document.createElement("p");

  function show(isSavedNow: boolean) {
    isSaved = isSavedNow;
    button.className = `quiet icon icon-only bookmark ${isSaved ? "saved" : ""}`;
    button.textContent = isSaved ? "Remove from saved words" : "Save word";
    button.title = button.textContent;
  }

  show(false);
  button.disabled = true;
  loadSavedWord(wordKey(newWord.word)).then((existingWord) => {
    if (existingWord) savedWord = existingWord;
    show(Boolean(existingWord));
    button.disabled = false;
  });
  button.addEventListener("click", async () => {
    problem.remove();
    // A second click would act on the old state.
    button.disabled = true;
    try {
      await (isSaved ? removeWord(savedWord) : saveWord(savedWord));
      show(!isSaved);
    } catch (error) {
      console.error("Could not change the saved word.", error);
      showError(problem, isSaved ? "Couldn't remove the word. Try again." : "Couldn't save the word. Try again.");
      button.after(problem);
    }
    button.disabled = false;
    button.focus();
  });
  return button;
}
