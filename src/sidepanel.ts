import {
  inOneScript,
  loadDictionary,
  lookUpSentence,
  shortenMeanings,
  type DictionaryEntry,
  type SentenceWord,
} from "./dictionary";
import { chooseSentences, reviewAnswer, writeExercise, type AnswerReview, type Exercise, type PageSentence } from "./exercise";
import { collectSelectedSentences, collectSentences, hasSwappedSentence, markFinished, swapSentence } from "./page";
import type { PanelRequest } from "./panel-request";
import { loadSettings, type Settings } from "./settings";
import { showError, showStatus, showWorking } from "./status";

const writingStatus = document.querySelector("#writing-status")!;
const findSentencesButton = document.querySelector<HTMLButtonElement>("#find-sentences")!;
const exerciseSection = document.querySelector<HTMLElement>("#exercise")!;
const translation = document.querySelector<HTMLElement>("#translation")!;
const dictionaryError = document.querySelector<HTMLElement>("#dictionary-error")!;
const togglePinyinButton = document.querySelector<HTMLButtonElement>("#toggle-pinyin")!;
const wordMeaning = document.querySelector<HTMLElement>("#word-meaning")!;
const originalSentence = document.querySelector<HTMLElement>("#original-sentence")!;
const answerForm = document.querySelector<HTMLFormElement>("#answer-form")!;
const answerInput = document.querySelector<HTMLTextAreaElement>("#answer")!;
const checkAnswerButton = document.querySelector<HTMLButtonElement>("#check-answer")!;
const showAnswerButton = document.querySelector("#show-answer")!;
const reviewStatus = document.querySelector("#review-status")!;
const reviewSection = document.querySelector<HTMLElement>("#review")!;
const verdict = document.querySelector<HTMLElement>("#verdict")!;
const reviewedAnswer = document.querySelector("#reviewed-answer")!;
const sentenceParts = document.querySelector("#sentence-parts")!;
const explanation = document.querySelector("#explanation")!;
const tryAgainButton = document.querySelector<HTMLButtonElement>("#try-again")!;
const openSettingsButton = document.querySelector("#open-settings")!;

const tabId = Number(new URLSearchParams(location.search).get("tabId"));

// Without the dictionary the exercise still works, just without pinyin and word meanings.
const dictionaryLoading = loadDictionary().catch((error) => {
  console.error("Could not load the dictionary.", error);
  return undefined;
});

type Progress = {
  exercise: Exercise;
  answer: string;
  isChecking: boolean;
  isFinished: boolean;
  review?: AnswerReview;
};

// Keyed by the original sentence, so the reader can leave a sentence and come back to it.
const progressBySentence = new Map<string, Progress>();
let currentProgress: Progress | undefined;
// Changes when the page is refreshed or replaced. Undefined while Doublet can't use the page.
let pageDocumentId: string | undefined;
let hasAddedSentences = false;
// Goes up when the panel starts afresh, so work for the page before it stops.
let currentVisit = 0;
let runningTasks = 0;
let isChoosing = false;
// Written one at a time from the front, where the reader's own picks go.
let waitingSentences: PageSentence[] = [];
// So that Doublet doesn't translate a sentence again when the AI chooses it too.
const pickedSentences = new Set<string>();
let writing: Promise<void> | undefined;
// What to say about a selection once its sentences are added.
let selectionNote = "";

async function runInPage<Args extends unknown[], Result>(
  func: (...args: Args) => Result,
  args: Args,
  documentId?: string,
) {
  try {
    const target = documentId ? { tabId, documentIds: [documentId] } : { tabId };
    const [injection] = await chrome.scripting.executeScript({ target, func, args });
    return injection;
  } catch {
    throw new Error("Doublet can't use this page. Open an article and click the Doublet icon there.");
  }
}

// Starts the panel afresh when the page is refreshed or replaced.
async function followPage() {
  const page = await runInPage(hasSwappedSentence, []).catch(() => undefined);
  // Some sites change articles without loading a new document, which removes the swapped sentences.
  const isSameArticle = page?.result || !hasAddedSentences;
  if (page && page.documentId === pageDocumentId && isSameArticle) return;

  pageDocumentId = page?.documentId;
  currentVisit++;
  runningTasks = 0;
  isChoosing = false;
  waitingSentences = [];
  pickedSentences.clear();
  writing = undefined;
  selectionNote = "";
  hasAddedSentences = false;
  progressBySentence.clear();
  currentProgress = undefined;
  exerciseSection.hidden = true;
  findSentencesButton.hidden = !page;
  findSentencesButton.disabled = false;
  findSentencesButton.textContent = "Find sentences";
  findSentencesButton.className = "primary icon search";
  showStatus(
    writingStatus,
    page
      ? "Turn a few sentences on this page into the language you're learning."
      : "To use Doublet on this page, click its icon in the toolbar.",
  );
}

async function loadReadySettings() {
  const settings = await loadSettings();
  if (!settings.aiModel) throw new Error("Choose an AI model in Settings first.");
  return settings;
}

async function swapSelection(visit: number) {
  showWorking(writingStatus, "Reading your selection…");
  // An open exercise can push the status off the screen.
  writingStatus.scrollIntoView({ block: "nearest" });
  const settings = await loadReadySettings();
  const { result: selectedSentences, documentId } = await runInPage(collectSelectedSentences, []);
  if (visit !== currentVisit) return;
  if (!selectedSentences?.length) throw new Error("Select some English text in the article first.");

  const swappable = selectedSentences.filter(({ sentence, canSwap }) => canSwap && sentence.length <= 500);
  if (swappable.length === 0) {
    throw new Error("Doublet can't swap sentences that are very long or have links or formatting in them. Select another one.");
  }
  // Each sentence is an AI request, so selecting a whole page by accident could get expensive.
  const picks = swappable.slice(0, 20);
  const skippedCount = selectedSentences.length - swappable.length;
  if (skippedCount > 0) selectionNote = ` Skipped ${skippedCount} that were very long or had links or formatting.`;
  if (picks.length < swappable.length) selectionNote += " Select the rest to add more.";
  for (const { sentence } of picks) pickedSentences.add(sentence);
  waitingSentences = [...picks, ...waitingSentences.filter((waiting) => !picks.some((pick) => pick.sentence === waiting.sentence))];
  if (writing) showWorking(writingStatus, "Your selection is next…");
  await writeWaitingSentences(settings, documentId, visit);
}

async function findSentences(visit: number) {
  const settings = await loadReadySettings();
  const { result: pageSentences, documentId } = await runInPage(collectSentences, []);
  if (visit !== currentVisit) return;
  if (!pageSentences?.length) {
    throw new Error("No suitable sentences from here down. Scroll up and try again, or select some text and right-click it.");
  }

  isChoosing = true;
  showWorking(writingStatus, "Choosing sentences from this page…");
  let chosenSentences: PageSentence[];
  try {
    chosenSentences = await chooseSentences(settings, pageSentences);
  } finally {
    if (visit === currentVisit) isChoosing = false;
  }
  if (visit !== currentVisit) return;
  waitingSentences.push(...chosenSentences.filter(({ sentence }) => !pickedSentences.has(sentence)));
  await writeWaitingSentences(settings, documentId, visit);
}

async function writeWaitingSentences(settings: Settings, documentId: string, visit: number) {
  // If sentences are already being written, that also covers the ones just added.
  writing ??= writeSentences(settings, documentId, visit).finally(() => {
    if (visit === currentVisit) writing = undefined;
  });
  await writing;
}

async function writeSentences(settings: Settings, documentId: string, visit: number) {
  let lastError: unknown;
  let startedCount = 0;
  let addedCount = 0;
  while (waitingSentences.length > 0) {
    const { sentence, paragraph } = waitingSentences.shift()!;
    startedCount++;
    showWorking(writingStatus, `Writing sentence ${startedCount} of ${startedCount + waitingSentences.length}…`);
    try {
      const exercise = await writeExercise(settings, sentence, paragraph);
      if (visit !== currentVisit) return;
      const { result: isSwapped } = await runInPage(swapSentence, [exercise, settings.learningLanguage], documentId);
      if (isSwapped) addedCount++;
    } catch (error) {
      lastError = error;
    }
    if (visit !== currentVisit) return;
    if (addedCount > 0) hasAddedSentences = true;
  }
  if (addedCount === 0) throw lastError ?? new Error("The page changed before the sentences were ready. Try again.");
  findSentencesButton.textContent = "Add more";
  findSentencesButton.className = "icon plus";
  if (isChoosing) {
    showWorking(writingStatus, "Choosing sentences from this page…");
    return;
  }
  const added = `Added ${addedCount} ${addedCount === 1 ? "sentence" : "sentences"}`;
  showStatus(writingStatus, selectionNote ? `${added}.${selectionNote}` : added);
  selectionNote = "";
}

async function showExercise(exercise: Exercise) {
  const dictionary = await dictionaryLoading;
  const { learningLanguage } = await loadSettings();
  const progress = progressBySentence.get(exercise.originalSentence) ?? {
    exercise,
    answer: "",
    isChecking: false,
    isFinished: false,
  };
  progressBySentence.set(exercise.originalSentence, progress);
  currentProgress = progress;
  translation.lang = learningLanguage;
  setPinyinShown(false);
  hideWordMeaning();
  togglePinyinButton.hidden = !dictionary;
  dictionaryError.hidden = Boolean(dictionary);
  if (dictionary) {
    const words = lookUpSentence(dictionary, exercise.translation, exercise.words);
    translation.replaceChildren();
    for (const word of words) {
      const shownWord = showWord(word, learningLanguage);
      // Without this, a comma or period can start a line, away from the word before it.
      if (/^[\p{Pe}\p{Pf}\p{Po}]/u.test(word.text) && translation.lastElementChild) {
        translation.lastElementChild.append(shownWord);
      } else {
        const unbroken = document.createElement("span");
        unbroken.append(shownWord);
        translation.append(unbroken);
      }
    }
  } else {
    translation.textContent = exercise.translation;
  }
  originalSentence.textContent = exercise.originalSentence;
  answerInput.value = progress.answer;
  showProgress(progress);
  exerciseSection.hidden = false;
  fadeIn(exerciseSection);
  window.scrollTo(0, 0);
  answerInput.focus();
}

function showProgress({ answer, isChecking, isFinished, review }: Progress) {
  answerForm.hidden = isFinished;
  checkAnswerButton.disabled = isChecking;
  if (isChecking) showWorking(reviewStatus, "Checking your answer…");
  else showStatus(reviewStatus, "");
  reviewSection.hidden = !review;
  if (review) showReview(review, answer);
  originalSentence.hidden = !isFinished;
  tryAgainButton.hidden = !isFinished;
}

function showWord(word: SentenceWord, language: Settings["learningLanguage"]): HTMLElement | string {
  if (word.entries.length === 0 && word.parts.length === 0) return word.text;
  const button = document.createElement("button");
  button.className = "word";
  button.ariaExpanded = "false";
  const ruby = document.createElement("ruby");
  const pinyin = document.createElement("rt");
  pinyin.textContent = word.pinyin;
  ruby.append(word.text, pinyin);
  button.append(ruby);
  button.addEventListener("click", () => {
    const isOpen = button.ariaExpanded === "true";
    hideWordMeaning();
    if (isOpen) return;
    button.ariaExpanded = "true";
    showWordMeaning(word, language);
    wordMeaning.showPopover();
    wordMeaning.scrollTop = 0;
    fadeIn(wordMeaning);
  });
  return button;
}

function hideWordMeaning() {
  wordMeaning.hidePopover();
  const openWord = translation.querySelector('[aria-expanded="true"]');
  if (openWord) openWord.ariaExpanded = "false";
}

function fadeIn(element: HTMLElement) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element.animate([{ opacity: 0 }, { opacity: 1 }], 150);
}

function setPinyinShown(isShown: boolean) {
  translation.classList.toggle("show-pinyin", isShown);
  togglePinyinButton.textContent = isShown ? "Hide pinyin" : "Show pinyin";
}

function showWordMeaning(word: SentenceWord, language: Settings["learningLanguage"]) {
  const line = (text: string, entry: DictionaryEntry, meanings: string[]) =>
    paragraph(`${text} ${entry.pinyin}`, inOneScript(meanings.join("; "), language));

  if (word.parts.length > 0) {
    wordMeaning.replaceChildren(
      paragraph(`${word.text} ${word.pinyin}`, "Not in the dictionary. It may be a name. Its parts are:"),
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

function paragraph(word: string, meaning: string): HTMLParagraphElement {
  const element = document.createElement("p");
  const strong = document.createElement("strong");
  strong.textContent = word;
  element.append(strong, ` ${meaning}`);
  return element;
}

function showReview(review: AnswerReview, answer: string) {
  reviewedAnswer.textContent = answer;
  verdict.textContent = review.verdict;
  verdict.dataset.verdict = review.verdict;
  explanation.textContent = review.explanation;
  sentenceParts.replaceChildren(
    ...review.parts.map(({ words, meaning, understood }) => {
      const item = document.createElement("li");
      item.className = understood ? "icon understood" : "icon missed";
      item.textContent = `${words}: ${meaning}`;
      return item;
    }),
  );
}

async function handleRequest(panelRequest: PanelRequest) {
  await chrome.storage.session.remove("panelRequest");
  if (panelRequest.action === "practice") await showExercise(panelRequest.exercise);
  // Clicking the icon or the menu item is what gives Doublet access to a new site.
  else await followPage();
  if (panelRequest.action === "swap") await runTask(swapSelection);
}

async function runTask(task: (visit: number) => Promise<void>) {
  const visit = currentVisit;
  runningTasks++;
  findSentencesButton.disabled = true;
  try {
    await task(visit);
  } catch (error) {
    if (visit === currentVisit) showError(writingStatus, (error as Error).message);
  }
  if (visit !== currentVisit) return;
  runningTasks--;
  findSentencesButton.disabled = runningTasks > 0;
}

findSentencesButton.addEventListener("click", () => runTask(findSentences));

answerInput.addEventListener("input", () => {
  currentProgress!.answer = answerInput.value;
});

answerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const progress = currentProgress!;
  const answer = answerInput.value.trim();
  if (!answer) {
    showStatus(reviewStatus, "Write what you think it means first.");
    return;
  }

  progress.isChecking = true;
  showProgress(progress);
  let errorMessage = "";
  try {
    progress.review = await reviewAnswer(await loadSettings(), progress.exercise, answer);
    progress.answer = answer;
  } catch (error) {
    errorMessage = (error as Error).message;
  }
  progress.isChecking = false;
  if (progress.review) finish(progress);
  // The reader may have moved on to another sentence while waiting.
  else if (progress === currentProgress) {
    showProgress(progress);
    showError(reviewStatus, errorMessage);
  }
});

function finish(progress: Progress) {
  progress.isFinished = true;
  // The page may have closed or changed since, which doesn't matter here.
  runInPage(markFinished, [progress.exercise.originalSentence, progress.review?.verdict ?? "Answer shown"]).catch(() => {});
  if (progress !== currentProgress) return;
  showProgress(progress);
  fadeIn(reviewSection);
  fadeIn(originalSentence);
}

showAnswerButton.addEventListener("click", () => finish(currentProgress!));

tryAgainButton.addEventListener("click", () => {
  const { exercise } = currentProgress!;
  progressBySentence.delete(exercise.originalSentence);
  showExercise(exercise);
});

document.addEventListener("click", ({ target }) => {
  if (!(target as Element).closest(".word, #word-meaning")) hideWordMeaning();
});

document.addEventListener("keydown", ({ key }) => {
  if (key === "Escape") hideWordMeaning();
});

togglePinyinButton.addEventListener("click", () => {
  setPinyinShown(!translation.classList.contains("show-pinyin"));
});

openSettingsButton.addEventListener("click", () => chrome.runtime.openOptionsPage());

await followPage();

chrome.tabs.onUpdated.addListener((updatedTabId, { status }) => {
  if (updatedTabId === tabId && status) followPage();
});

chrome.storage.session.onChanged.addListener(({ panelRequest }) => {
  const newRequest = panelRequest?.newValue as PanelRequest | undefined;
  if (newRequest?.tabId === tabId) handleRequest(newRequest);
});

const { panelRequest } = await chrome.storage.session.get<{ panelRequest?: PanelRequest }>("panelRequest");
if (panelRequest?.tabId === tabId) handleRequest(panelRequest);
