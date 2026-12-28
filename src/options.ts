import { listAiModels } from "./ai";
import { connectDisplayChoices } from "./display-choices";
import { loadSettings, saveSettings, type Settings } from "./settings";
import { showError, showStatus, showSuccess, showWorking } from "./status";

const settingsForm = document.querySelector<HTMLFormElement>("#settings-form")!;
const aiServerPresetSelect = document.querySelector<HTMLSelectElement>("#ai-server-preset")!;
const aiServerUrlField = document.querySelector<HTMLElement>("#ai-server-url-field")!;
const aiServerUrlInput = document.querySelector<HTMLInputElement>("#ai-server-url")!;
const aiModelSelect = document.querySelector<HTMLSelectElement>("#ai-model")!;
const findAiModelsButton = document.querySelector("#find-ai-models")!;
const findAiModelsStatus = document.querySelector("#find-ai-models-status")!;
const aiServerApiKeyField = document.querySelector<HTMLElement>("#ai-server-api-key-field")!;
const aiServerApiKeyInput = document.querySelector<HTMLInputElement>("#ai-server-api-key")!;
const learningLanguageSelect = document.querySelector<HTMLSelectElement>("#learning-language")!;
const saveButton = document.querySelector<HTMLButtonElement>("#save-settings")!;
const saveStatus = document.querySelector("#save-status")!;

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
  showNeededFields();
}

function showNeededFields() {
  aiServerUrlField.hidden = aiServerPresetSelect.value !== "";
  // Ollama doesn't use a key.
  aiServerApiKeyField.hidden = aiServerPresetSelect.selectedIndex === 0;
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
      message = "Click Refresh and allow access to see this server's models.";
    } else {
      const models = await listAiModels({ aiServerUrl, aiServerApiKey });
      // The server or key may have been changed while waiting.
      if (aiServerUrl !== aiServerUrlInput.value.trim() || aiServerApiKey !== aiServerApiKeyInput.value.trim()) return;
      showAiModels(models, aiModelSelect.value);
      message = "Connected, but this server has no models yet.";
      if (models.length > 0) {
        message = `Connected. ${models.length} ${models.length === 1 ? "model" : "models"} available.`;
        show = showSuccess;
      }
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

  showSuccess(saveStatus, "Saved.");
}

aiServerPresetSelect.addEventListener("change", () => {
  aiServerUrlInput.value = aiServerPresetSelect.value;
  showNeededFields();
  showAiModels([], "");
  // A key belongs to one server, so never carry it over to another.
  aiServerApiKeyInput.value = "";
  if (aiServerUrlInput.value) {
    findAiModels(chrome.permissions.contains);
  } else {
    aiServerUrlInput.focus();
  }
});

aiServerUrlInput.addEventListener("input", () => showAiModels([], ""));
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
connectDisplayChoices(settingsForm, savedSettings.learningLanguage);
aiServerUrlInput.value = savedSettings.aiServerUrl;
// The saved model stays selectable even when the server can't be reached.
showAiModels(savedSettings.aiModel ? [savedSettings.aiModel] : [], savedSettings.aiModel);
aiServerApiKeyInput.value = savedSettings.aiServerApiKey;
learningLanguageSelect.value = savedSettings.learningLanguage;
selectMatchingPreset();
findAiModels(chrome.permissions.contains);
saveButton.disabled = false;
