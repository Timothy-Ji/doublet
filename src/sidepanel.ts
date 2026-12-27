import {
  inOneScript,
  loadDictionary,
  lookUpSentence,
  shortenMeanings,
  type DictionaryEntry,
  type SentenceWord,
} from "./dictionary";
import { chooseSentences, reviewAnswer, writeExercise, type AnswerReview, type Exercise } from "./exercise";
import { collectSentences, swapSentence } from "./page";
import type { PanelRequest } from "./panel-request";
import { loadSettings, type Settings } from "./settings";

const writingStatus = document.querySelector("#writing-status")!;
const exerciseOptions = document.querySelector("#exercise-options")!;
const exerciseSection = document.querySelector<HTMLElement>("#exercise")!;
const adjustedTranslation = document.querySelector("#adjusted-translation")!;
const adjustedPinyin = document.querySelector("#adjusted-pinyin")!;
const wordMeaning = document.querySelector<HTMLElement>("#word-meaning")!;
const adjustedMeaning = document.querySelector("#adjusted-meaning")!;
const regularTranslation = document.querySelector("#regular-translation")!;
const originalSentence = document.querySelector("#original-sentence")!;
const answerForm = document.querySelector<HTMLFormElement>("#answer-form")!;
const answerInput = document.querySelector<HTMLTextAreaElement>("#answer")!;
const checkAnswerButton = document.querySelector<HTMLButtonElement>("#check-answer")!;
const reviewStatus = document.querySelector("#review-status")!;
const reviewSection = document.querySelector<HTMLElement>("#review")!;
const verdict = document.querySelector("#verdict")!;
const sentenceParts = document.querySelector("#sentence-parts")!;
const explanation = document.querySelector("#explanation")!;
const revealSections = document.querySelectorAll("details");
const answerSection = document.querySelector<HTMLDetailsElement>("#answer-section")!;
const openSettingsButton = document.querySelector("#open-settings")!;

// Without the dictionary the exercise still works, just without pinyin and word meanings.
const dictionaryLoading = loadDictionary().catch((error) => {
  console.error("Could not load the dictionary.", error);
  return undefined;
});

let currentExercise: Exercise | undefined;
let isWriting = false;

async function runInPage<Args extends unknown[], Result>(
  tabId: number,
  func: (...args: Args) => Result,
  args: Args,
) {
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId }, func, args });
    return result;
  } catch {
    throw new Error("Doublet can't use this page. Open an article and click the Doublet icon there.");
  }
}

async function loadReadySettings() {
  const settings = await loadSettings();
  if (!settings.aiModel) throw new Error("Choose an AI model in Settings first.");
  return settings;
}

async function practiceSelection(selectedText: string) {
  const settings = await loadReadySettings();
  const text = selectedText.trim();
  if (!/[a-z]/i.test(text)) throw new Error("Select some English text to practice.");
  if (text.length > 500) throw new Error("That's a lot of text. Select one or two sentences.");

  writingStatus.textContent = "Writing a sentence from your selection…";
  await showExercise(await writeExercise(settings, text, text));
  writingStatus.textContent = "For more sentences, click the Doublet icon, or select text and right-click it.";
}

async function swapSentences(tabId: number) {
  const settings = await loadReadySettings();
  exerciseOptions.replaceChildren();

  const pageSentences = await runInPage(tabId, collectSentences, []);
  if (!pageSentences?.length) {
    throw new Error("No suitable sentences found on this page. Try selecting some text and right-clicking it.");
  }

  writingStatus.textContent = "Choosing sentences from this page…";
  const chosenSentences = await chooseSentences(settings, pageSentences);

  let lastError: unknown;
  for (const [index, { sentence, paragraph }] of chosenSentences.entries()) {
    writingStatus.textContent = `Writing sentence ${index + 1} of ${chosenSentences.length}…`;
    try {
      const exercise = await writeExercise(settings, sentence, paragraph);
      await runInPage(tabId, swapSentence, [exercise, settings.learningLanguage]);
      exerciseOptions.append(exerciseOption(exercise));
    } catch (error) {
      lastError = error;
    }
  }
  if (exerciseOptions.childElementCount === 0) throw lastError;
  writingStatus.textContent = "Pick a sentence here, or click a highlighted one as you read.";
}

function exerciseOption(exercise: Exercise): HTMLLIElement {
  const button = document.createElement("button");
  button.textContent = exercise.adjustedTranslation;
  button.addEventListener("click", () => showExercise(exercise));
  const item = document.createElement("li");
  item.append(button);
  return item;
}

async function showExercise(exercise: Exercise) {
  const dictionary = await dictionaryLoading;
  const { learningLanguage } = await loadSettings();
  currentExercise = exercise;
  if (dictionary) {
    const words = lookUpSentence(dictionary, exercise.adjustedTranslation, exercise.adjustedWords);
    adjustedTranslation.replaceChildren(...words.map((word) => showWord(word, learningLanguage)));
    adjustedPinyin.textContent = words
      .map((word) => word.pinyin || word.text)
      .join(" ")
      .replace(/ (?=\p{P})/gu, "");
  } else {
    adjustedTranslation.textContent = exercise.adjustedTranslation;
    adjustedPinyin.textContent =
      "Pinyin and word meanings aren't available because the dictionary didn't load. Close and reopen this panel to try again.";
  }
  wordMeaning.hidden = true;
  adjustedMeaning.textContent = exercise.adjustedMeaning;
  regularTranslation.textContent = exercise.regularTranslation;
  originalSentence.textContent = exercise.originalSentence;
  for (const section of revealSections) section.open = false;
  answerInput.value = "";
  checkAnswerButton.disabled = false;
  reviewStatus.textContent = "";
  reviewSection.hidden = true;
  exerciseSection.hidden = false;
  answerInput.focus();
}

function showWord(word: SentenceWord, language: Settings["learningLanguage"]): HTMLElement | string {
  if (word.entries.length === 0 && word.parts.length === 0) return word.text;
  const button = document.createElement("button");
  button.className = "word";
  button.textContent = word.text;
  button.addEventListener("click", () => {
    showWordMeaning(word, language);
    wordMeaning.hidden = false;
  });
  return button;
}

function showWordMeaning(word: SentenceWord, language: Settings["learningLanguage"]) {
  const line = (text: string, entry: DictionaryEntry, meanings: string[]) =>
    paragraph(`${text} ${entry.pinyin}: ${inOneScript(meanings.join("; "), language)}`);

  if (word.parts.length > 0) {
    wordMeaning.replaceChildren(
      paragraph(`${word.text} ${word.pinyin}: not in the dictionary. It may be a name. Its parts are:`),
      ...word.parts
        .filter((part) => part.entries.length > 0)
        .map((part) => line(part.text, part.entries[0], shortenMeanings(part.entries[0]).short)),
    );
    return;
  }

  const [everydayEntry, ...otherEntries] = word.entries;
  const { short, rest } = shortenMeanings(everydayEntry);
  wordMeaning.replaceChildren(line(word.text, everydayEntry, short));
  if (rest.length === 0 && otherEntries.length === 0) return;

  const more = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "More";
  more.append(summary);
  if (rest.length > 0) more.append(line(word.text, everydayEntry, rest));
  more.append(...otherEntries.map((entry) => line(word.text, entry, entry.meanings)));
  wordMeaning.append(more);
}

function paragraph(text: string): HTMLParagraphElement {
  const element = document.createElement("p");
  element.textContent = text;
  return element;
}

function showReview(review: AnswerReview) {
  verdict.textContent = review.verdict;
  explanation.textContent = review.explanation;
  sentenceParts.replaceChildren(
    ...review.parts.map(({ words, meaning, understood }) => {
      const item = document.createElement("li");
      item.textContent = `${understood ? "✓" : "✗"} ${words}: ${meaning}`;
      return item;
    }),
  );
  reviewSection.hidden = false;
}

async function handleRequest(panelRequest: PanelRequest) {
  await chrome.storage.session.remove("panelRequest");
  if (panelRequest.action === "practice") {
    await showExercise(panelRequest.exercise);
    return;
  }

  if (isWriting) {
    writingStatus.textContent = "Still writing. Try again in a moment.";
    return;
  }
  isWriting = true;
  try {
    if (panelRequest.action === "write") await practiceSelection(panelRequest.selectedText);
    else await swapSentences(panelRequest.tabId);
  } catch (error) {
    writingStatus.textContent = (error as Error).message;
  } finally {
    isWriting = false;
  }
}

answerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const exercise = currentExercise!;
  const answer = answerInput.value.trim();
  if (!answer) {
    reviewStatus.textContent = "Write what you think it means first.";
    return;
  }

  checkAnswerButton.disabled = true;
  reviewStatus.textContent = "Checking…";
  reviewSection.hidden = true;
  let review: AnswerReview | undefined;
  let errorMessage = "";
  try {
    review = await reviewAnswer(await loadSettings(), exercise, answer);
  } catch (error) {
    errorMessage = (error as Error).message;
  }
  // The reader may have moved on to another sentence while waiting.
  if (currentExercise !== exercise) return;
  reviewStatus.textContent = errorMessage;
  if (review) {
    showReview(review);
    answerSection.open = true;
  }
  checkAnswerButton.disabled = false;
});

openSettingsButton.addEventListener("click", () => chrome.runtime.openOptionsPage());

const { id: panelWindowId } = await chrome.windows.getCurrent();

chrome.storage.session.onChanged.addListener(({ panelRequest }) => {
  const newRequest = panelRequest?.newValue as PanelRequest | undefined;
  if (newRequest && newRequest.windowId === panelWindowId) handleRequest(newRequest);
});

const { panelRequest } = await chrome.storage.session.get<{ panelRequest?: PanelRequest }>("panelRequest");
if (panelRequest && panelRequest.windowId === panelWindowId) handleRequest(panelRequest);
