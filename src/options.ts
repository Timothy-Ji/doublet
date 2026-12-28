import { listAiModels } from "./ai";
import { loadSettings, saveSettings, type Settings } from "./settings";
import { showError, showStatus, showWorking } from "./status";
import { groupTokenUsage, loadRecentRequests, loadTokenUsage, type Period } from "./token-usage";

const settingsForm = document.querySelector("#settings-form")!;
const aiServerPresetSelect = document.querySelector<HTMLSelectElement>("#ai-server-preset")!;
const aiServerUrlInput = document.querySelector<HTMLInputElement>("#ai-server-url")!;
const aiModelSelect = document.querySelector<HTMLSelectElement>("#ai-model")!;
const findAiModelsButton = document.querySelector("#find-ai-models")!;
const findAiModelsStatus = document.querySelector("#find-ai-models-status")!;
const aiServerApiKeyInput = document.querySelector<HTMLInputElement>("#ai-server-api-key")!;
const learningLanguageSelect = document.querySelector<HTMLSelectElement>("#learning-language")!;
const saveButton = document.querySelector<HTMLButtonElement>("#save-settings")!;
const saveStatus = document.querySelector("#save-status")!;
const noTokenUsage = document.querySelector<HTMLElement>("#no-token-usage")!;
const tokenUsageTable = document.querySelector<HTMLElement>("#token-usage")!;
const tokenUsageRows = document.querySelector("#token-usage-rows")!;
const tokenUsageTotal = document.querySelector("#token-usage-total")!;
const tokenUsagePeriodLabel = document.querySelector<HTMLElement>("#token-usage-period-label")!;
const tokenUsagePeriodSelect = document.querySelector<HTMLSelectElement>("#token-usage-period")!;
const tokenUsagePeriodHeading = document.querySelector("#token-usage-period-heading")!;
const noRecentRequests = document.querySelector<HTMLElement>("#no-recent-requests")!;
const recentRequestsTable = document.querySelector<HTMLElement>("#recent-requests")!;
const recentRequestRows = document.querySelector("#recent-request-rows")!;

function serverAccess(aiServerUrl: string): chrome.permissions.Permissions {
  const parsedServerUrl = URL.parse(aiServerUrl);
  if (!parsedServerUrl || !["http:", "https:"].includes(parsedServerUrl.protocol)) {
    throw new Error("The AI server URL must start with http:// or https://.");
  }
  return { origins: [`${parsedServerUrl.protocol}//${parsedServerUrl.hostname}/*`] };
}

function selectMatchingPreset() {
  aiServerPresetSelect.value = aiServerUrlInput.value.trim();
  if (aiServerPresetSelect.selectedIndex === -1) aiServerPresetSelect.value = "";
}

function showAiModels(models: string[], selectedModel: string) {
  aiModelSelect.replaceChildren(
    new Option("Choose a model", ""),
    ...models.map((model) => new Option(model, model)),
  );
  aiModelSelect.value = models.includes(selectedModel) ? selectedModel : "";
  showStatus(findAiModelsStatus, "");
}

async function findAiModels(getServerAccess: (access: chrome.permissions.Permissions) => Promise<boolean>) {
  const aiServerUrl = aiServerUrlInput.value.trim();
  const aiServerApiKey = aiServerApiKeyInput.value.trim();
  showWorking(findAiModelsStatus, "Finding models…");

  let message: string;
  let show = showStatus;
  try {
    if (!(await getServerAccess(serverAccess(aiServerUrl)))) {
      message = "Click Find models and allow access to see what this server offers.";
    } else {
      const models = await listAiModels({ aiServerUrl, aiServerApiKey });
      // The server or key may have been changed while waiting.
      if (aiServerUrl !== aiServerUrlInput.value.trim() || aiServerApiKey !== aiServerApiKeyInput.value.trim()) return;
      showAiModels(models, aiModelSelect.value);
      message = models.length ? "" : "This server has no models yet.";
    }
  } catch (error) {
    message = (error as Error).message;
    show = showError;
  }
  if (aiServerUrl === aiServerUrlInput.value.trim()) show(findAiModelsStatus, message);
}

async function saveForm() {
  const settings: Settings = {
    aiServerUrl: aiServerUrlInput.value.trim(),
    aiModel: aiModelSelect.value,
    aiServerApiKey: aiServerApiKeyInput.value.trim(),
    learningLanguage: learningLanguageSelect.value as Settings["learningLanguage"],
  };
  const access = serverAccess(settings.aiServerUrl);
  if (!settings.aiModel) throw new Error("Choose an AI model.");

  // Chrome only shows the permission prompt right after a click, so ask before anything else.
  const hasServerAccess = await chrome.permissions.request(access);
  await saveSettings(settings);
  if (!hasServerAccess) throw new Error(`Saved, but Doublet needs your permission to contact ${settings.aiServerUrl}.`);

  showStatus(saveStatus, "Saved.");
}

const taskNames = {
  choose: "Choosing sentences",
  write: "Writing sentences",
  check: "Checking answers",
};

const periodHeadings = { day: "Date", week: "Week of", month: "Month", all: "Period" };

async function showTokenUsage() {
  const tokenUsage = await loadTokenUsage();
  const period = tokenUsagePeriodSelect.value as Period;
  const sum = (column: "requests" | "inputTokens" | "outputTokens") =>
    tokenUsage.reduce((total, row) => total + row[column], 0);

  tokenUsagePeriodHeading.textContent = periodHeadings[period];
  // Stored oldest first; the latest is the most useful to see.
  tokenUsageRows.replaceChildren(
    ...groupTokenUsage(tokenUsage, period)
      .map((row) =>
        tableRow(
          [row.date || "All time", taskNames[row.task], row.aiModel],
          [row.requests, row.inputTokens, row.outputTokens],
        ),
      )
      .reverse(),
  );
  tokenUsageTotal.replaceChildren(
    tableRow(["Total", "", ""], [sum("requests"), sum("inputTokens"), sum("outputTokens")]),
  );
  tokenUsageTable.hidden = tokenUsage.length === 0;
  tokenUsagePeriodLabel.hidden = tokenUsage.length === 0;
  noTokenUsage.hidden = tokenUsage.length > 0;
}

async function showRecentRequests() {
  const recentRequests = await loadRecentRequests();
  recentRequestRows.replaceChildren(
    ...recentRequests
      .map(({ time, task, aiModel, inputTokens, outputTokens }) => {
        const row = tableRow([taskNames[task]], [inputTokens, outputTokens]);
        const details = document.createElement("div");
        details.className = "caption";
        details.textContent = `${new Date(time).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })} · ${aiModel}`;
        row.cells[0].append(details);
        return row;
      })
      .reverse(),
  );
  recentRequestsTable.hidden = recentRequests.length === 0;
  noRecentRequests.hidden = recentRequests.length > 0;
}

function tableRow(texts: string[], numbers: number[]): HTMLTableRowElement {
  const row = document.createElement("tr");
  for (const text of texts) row.insertCell().textContent = text;
  for (const number of numbers) {
    const cell = row.insertCell();
    cell.className = "number";
    cell.textContent = number.toLocaleString();
  }
  return row;
}

aiServerPresetSelect.addEventListener("change", () => {
  aiServerUrlInput.value = aiServerPresetSelect.value;
  showAiModels([], "");
  // A key belongs to one server, so never carry it over to another.
  aiServerApiKeyInput.value = "";
  if (aiServerUrlInput.value) {
    findAiModels(chrome.permissions.contains);
  } else {
    aiServerUrlInput.focus();
  }
});

aiServerUrlInput.addEventListener("input", () => {
  selectMatchingPreset();
  showAiModels([], "");
});
aiServerApiKeyInput.addEventListener("change", () => findAiModels(chrome.permissions.contains));
findAiModelsButton.addEventListener("click", () => findAiModels(chrome.permissions.request));

settingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  saveButton.disabled = true;
  showStatus(saveStatus, "");
  try {
    await saveForm();
  } catch (error) {
    showError(saveStatus, (error as Error).message);
  } finally {
    saveButton.disabled = false;
  }
});

const savedSettings = await loadSettings();
aiServerUrlInput.value = savedSettings.aiServerUrl;
// The saved model stays selectable even when the server can't be reached.
showAiModels(savedSettings.aiModel ? [savedSettings.aiModel] : [], savedSettings.aiModel);
aiServerApiKeyInput.value = savedSettings.aiServerApiKey;
learningLanguageSelect.value = savedSettings.learningLanguage;
selectMatchingPreset();
findAiModels(chrome.permissions.contains);
saveButton.disabled = false;

tokenUsagePeriodSelect.addEventListener("change", showTokenUsage);
showTokenUsage();
showRecentRequests();
chrome.storage.local.onChanged.addListener(({ tokenUsage }) => {
  // Both are saved together.
  if (tokenUsage) {
    showTokenUsage();
    showRecentRequests();
  }
});
