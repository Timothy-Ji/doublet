import { reviewAnswer, writeExercise, type Exercise } from "./exercise";
import { findUnreadSentence, swapSentence } from "./page";
import type { PanelRequest } from "./panel-request";
import { loadSettings } from "./settings";

const swapStatus = document.querySelector("#swap-status")!;
const exerciseSection = document.querySelector<HTMLElement>("#exercise")!;
const translatedSentence = document.querySelector<HTMLElement>("#translated-sentence")!;
const pinyin = document.querySelector("#pinyin")!;
const originalSentence = document.querySelector("#original-sentence")!;
const answerForm = document.querySelector<HTMLFormElement>("#answer-form")!;
const answerInput = document.querySelector<HTMLTextAreaElement>("#answer")!;
const checkAnswerButton = document.querySelector<HTMLButtonElement>("#check-answer")!;
const feedback = document.querySelector("#feedback")!;
const revealSections = document.querySelectorAll("details");
const originalSection = document.querySelector<HTMLDetailsElement>("#original-section")!;
const openSettingsButton = document.querySelector("#open-settings")!;

let currentExercise: Exercise | undefined;
let isSwapping = false;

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

async function swapUnreadSentence(tabId: number) {
  const settings = await loadSettings();
  if (!settings.aiModel) throw new Error("Choose an AI model in Settings first.");

  const found = await runInPage(tabId, findUnreadSentence, []);
  if (!found) throw new Error("No suitable sentence found further down this page. Try a longer article.");

  swapStatus.textContent = "Writing a sentence further down the page. Keep reading…";
  const exercise = await writeExercise(settings, found.sentence, found.paragraph);
  const isSwapped = await runInPage(tabId, swapSentence, [exercise, settings.learningLanguage]);
  if (!isSwapped) {
    throw new Error("You reached the sentence before it was ready. Click the Doublet icon to try another.");
  }
  swapStatus.textContent = "A highlighted sentence is waiting further down. Click it when you get there.";
}

function showExercise(exercise: Exercise) {
  currentExercise = exercise;
  translatedSentence.textContent = exercise.translatedSentence;
  pinyin.textContent = exercise.pinyin;
  originalSentence.textContent = exercise.originalSentence;
  for (const section of revealSections) section.open = false;
  answerInput.value = "";
  checkAnswerButton.disabled = false;
  feedback.textContent = "";
  swapStatus.textContent = "Click the Doublet icon for another sentence.";
  exerciseSection.hidden = false;
  answerInput.focus();
}

async function handleRequest(panelRequest: PanelRequest) {
  await chrome.storage.session.remove("panelRequest");
  if (panelRequest.action === "practise") {
    showExercise(panelRequest.exercise);
    return;
  }

  if (isSwapping) return;
  isSwapping = true;
  try {
    await swapUnreadSentence(panelRequest.tabId);
  } catch (error) {
    swapStatus.textContent = (error as Error).message;
  } finally {
    isSwapping = false;
  }
}

answerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const exercise = currentExercise!;
  const answer = answerInput.value.trim();
  if (!answer) {
    feedback.textContent = "Write what you think it means first.";
    return;
  }

  checkAnswerButton.disabled = true;
  feedback.textContent = "Checking…";
  let result: string;
  try {
    result = await reviewAnswer(await loadSettings(), exercise, answer);
  } catch (error) {
    result = (error as Error).message;
  }
  // The reader may have moved on to another sentence while waiting.
  if (currentExercise !== exercise) return;
  feedback.textContent = result;
  originalSection.open = true;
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
