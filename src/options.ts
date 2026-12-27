import { loadSettings, saveSettings, type Settings } from "./settings";

const settingsForm = document.querySelector("#settings-form")!;
const aiServerUrlInput = document.querySelector<HTMLInputElement>("#ai-server-url")!;
const aiModelInput = document.querySelector<HTMLInputElement>("#ai-model")!;
const aiServerApiKeyInput = document.querySelector<HTMLInputElement>("#ai-server-api-key")!;
const learningLanguageSelect = document.querySelector<HTMLSelectElement>("#learning-language")!;
const saveButton = document.querySelector<HTMLButtonElement>("#save-settings")!;
const saveStatus = document.querySelector("#save-status")!;

async function saveForm() {
  const settings: Settings = {
    aiServerUrl: aiServerUrlInput.value.trim(),
    aiModel: aiModelInput.value.trim(),
    aiServerApiKey: aiServerApiKeyInput.value.trim(),
    learningLanguage: learningLanguageSelect.value as Settings["learningLanguage"],
  };
  const parsedServerUrl = URL.parse(settings.aiServerUrl);
  if (!parsedServerUrl || !["http:", "https:"].includes(parsedServerUrl.protocol)) {
    throw new Error("The AI server URL must start with http:// or https://.");
  }
  if (!settings.aiModel) throw new Error("Enter an AI model name.");

  // Chrome only shows the permission prompt right after a click, so ask before anything else.
  const hasServerAccess = await chrome.permissions.request({
    origins: [`${parsedServerUrl.protocol}//${parsedServerUrl.hostname}/*`],
  });
  await saveSettings(settings);
  if (!hasServerAccess) throw new Error(`Saved, but Doublet needs your permission to contact ${parsedServerUrl.hostname}.`);

  saveStatus.textContent = "Saved.";
}

settingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  saveButton.disabled = true;
  saveStatus.textContent = "";
  try {
    await saveForm();
  } catch (error) {
    saveStatus.textContent = (error as Error).message;
  } finally {
    saveButton.disabled = false;
  }
});

const savedSettings = await loadSettings();
aiServerUrlInput.value = savedSettings.aiServerUrl;
aiModelInput.value = savedSettings.aiModel;
aiServerApiKeyInput.value = savedSettings.aiServerApiKey;
learningLanguageSelect.value = savedSettings.learningLanguage;
saveButton.disabled = false;
