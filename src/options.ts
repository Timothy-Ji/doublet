import { listAiModels, type ListedAiModel } from "./ai";
import { confirmAction } from "./confirm";
import { connectDisplayChoices } from "./display-choices";
import { aiModelName, loadSettings, saveSettings, type SavedAiModel, type Settings } from "./settings";
import { showError, showStatus, showSuccess, showWorking } from "./status";

const savedAiModels = document.querySelector<HTMLElement>("#saved-ai-models")!;
const aiModelList = savedAiModels.querySelector("ul")!;
const addAiModelButton = document.querySelector("#add-ai-model")!;
const saveStatus = document.querySelector("#save-status")!;
const aiModelForm = document.querySelector<HTMLFormElement>("#ai-model-form")!;
const aiModelFormHeading = aiModelForm.querySelector("h3")!;
const aiServerPresetSelect = document.querySelector<HTMLSelectElement>("#ai-server-preset")!;
const aiServerUrlField = document.querySelector<HTMLElement>("#ai-server-url-field")!;
const aiServerUrlInput = document.querySelector<HTMLInputElement>("#ai-server-url")!;
const aiModelSelect = document.querySelector<HTMLSelectElement>("#ai-model")!;
const findAiModelsButton = document.querySelector("#find-ai-models")!;
const findAiModelsStatus = document.querySelector("#find-ai-models-status")!;
const showAllAiModelsButton = document.querySelector<HTMLButtonElement>("#show-all-ai-models")!;
const aiServerApiKeyField = document.querySelector<HTMLElement>("#ai-server-api-key-field")!;
const aiServerApiKeyInput = document.querySelector<HTMLInputElement>("#ai-server-api-key")!;
const aiModelNameInput = document.querySelector<HTMLInputElement>("#ai-model-name")!;
const saveButton = document.querySelector<HTMLButtonElement>("#save-ai-model")!;
const cancelButton = document.querySelector<HTMLButtonElement>("#cancel-ai-model")!;
const formStatus = document.querySelector("#ai-model-form-status")!;
const readingChoices = document.querySelector<HTMLFormElement>("#reading-choices")!;
const learningLanguageSelect = document.querySelector<HTMLSelectElement>("#learning-language")!;

let settings = await loadSettings();
// The one in the form, or undefined while adding one.
let editedId: string | undefined;
let listedAiModels: ListedAiModel[] = [];

function serverAccess(aiServerUrl: string): chrome.permissions.Permissions {
  const parsedServerUrl = URL.parse(aiServerUrl);
  if (!parsedServerUrl || !["http:", "https:"].includes(parsedServerUrl.protocol)) {
    throw new Error("The AI server URL must start with http:// or https://.");
  }
  return { origins: [`${parsedServerUrl.protocol}//${parsedServerUrl.hostname}/*`] };
}

function showSavedAiModels() {
  aiModelForm.hidden = true;
  savedAiModels.hidden = false;
  aiModelList.replaceChildren(...settings.aiModels.map(aiModelItem));
}

function aiModelItem(aiModel: SavedAiModel, index: number): HTMLLIElement {
  const name = aiModelName(aiModel);
  const nameElement = document.createElement("strong");
  nameElement.textContent = name;
  const caption = document.createElement("p");
  caption.className = "caption";
  const server = [...aiServerPresetSelect.options].find(({ value }) => value === aiModel.aiServerUrl)?.text ?? aiModel.aiServerUrl;
  caption.textContent = [...(index === 0 ? ["Default"] : []), ...(aiModel.name ? [aiModel.aiModel] : []), server].join(" · ");
  const details = document.createElement("div");
  details.append(nameElement, caption);

  const actions = document.createElement("div");
  actions.className = "actions";
  if (index > 0) {
    const defaultButton = document.createElement("button");
    defaultButton.className = "quiet";
    defaultButton.textContent = "Make default";
    defaultButton.ariaLabel = `Make ${name} the default`;
    defaultButton.addEventListener("click", () =>
      change((aiModels) => [aiModel, ...aiModels.filter(({ id }) => id !== aiModel.id)], `${name} is now the default.`),
    );
    actions.append(defaultButton);
  }
  const editButton = iconButton("Edit", "pencil", name);
  editButton.addEventListener("click", () => showForm(aiModel));
  actions.append(editButton);
  // Another one has to be the default first, so there is always one to translate with.
  if (index > 0) {
    const removeButton = iconButton("Remove", "trash", name);
    removeButton.addEventListener("click", async () => {
      const warning = "Its API key will be deleted from Doublet too. Translations it made stay. Articles you chose it for continue with the default.";
      if (!(await confirmAction("Remove this AI model?", name, warning, "Remove"))) return;
      await change((aiModels) => aiModels.filter(({ id }) => id !== aiModel.id), `Removed ${name}.`);
    });
    actions.append(removeButton);
  }

  const item = document.createElement("li");
  item.append(details, actions);
  return item;
}

function iconButton(action: string, icon: string, name: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.className = `quiet icon icon-only ${icon}`;
  button.textContent = action;
  button.title = action;
  button.ariaLabel = `${action} ${name}`;
  return button;
}

async function change(changeAiModels: (aiModels: SavedAiModel[]) => SavedAiModel[], message: string) {
  // Another tab can have changed them since.
  const latest = await loadSettings();
  settings = { ...latest, aiModels: changeAiModels(latest.aiModels) };
  await saveSettings(settings);
  showSavedAiModels();
  showSuccess(saveStatus, message);
}

function showForm(aiModel?: SavedAiModel) {
  editedId = aiModel?.id;
  aiModelFormHeading.textContent = aiModel ? "Edit AI model" : "Add an AI model";
  aiServerUrlInput.value = aiModel?.aiServerUrl ?? aiServerPresetSelect.options[0].value;
  // The saved model stays selectable even when the server can't be reached.
  showAiModels(aiModel ? [aiModel.aiModel] : [], aiModel?.aiModel ?? "");
  aiServerApiKeyInput.value = aiModel?.aiServerApiKey ?? "";
  aiModelNameInput.value = aiModel?.name ?? "";
  selectMatchingPreset();
  showStatus(formStatus, "");
  showStatus(saveStatus, "");
  savedAiModels.hidden = true;
  aiModelForm.hidden = false;
  cancelButton.hidden = settings.aiModels.length === 0;
  aiServerPresetSelect.focus();
  findAiModels(chrome.permissions.contains);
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
  showAllAiModelsButton.hidden = true;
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
      const found = await listAiModels({ aiServerUrl, aiServerApiKey });
      // The server or key may have been changed while waiting.
      if (aiServerUrl !== aiServerUrlInput.value.trim() || aiServerApiKey !== aiServerApiKeyInput.value.trim()) return;
      listedAiModels = found;
      const selected = aiModelSelect.value;
      // One that's already in use stays, whatever the server says about it.
      const shown = found.filter(({ id, canTranslate }) => canTranslate || id === selected);
      showAiModels(shown.map(({ id }) => id), selected);
      message = "Connected, but this server has no models yet.";
      if (found.length > 0) {
        message = `Connected. ${shown.length} ${shown.length === 1 ? "model" : "models"} available.`;
        show = showSuccess;
      }
      const hiddenCount = found.length - shown.length;
      if (hiddenCount > 0) message += ` ${hiddenCount} that can't translate articles ${hiddenCount === 1 ? "is" : "are"} hidden.`;
      showAllAiModelsButton.hidden = hiddenCount === 0;
    }
  } catch (error) {
    message = (error as Error).message;
    show = showError;
  }
  if (aiServerUrl === aiServerUrlInput.value.trim()) show(findAiModelsStatus, message);
}

async function saveForm() {
  const aiModel: SavedAiModel = {
    id: editedId ?? crypto.randomUUID(),
    name: aiModelNameInput.value.trim(),
    aiServerUrl: aiServerUrlInput.value.trim(),
    aiModel: aiModelSelect.value,
    aiServerApiKey: aiServerApiKeyInput.value.trim(),
  };
  const access = serverAccess(aiModel.aiServerUrl);
  if (!aiModel.aiModel) throw new Error("Choose a model.");

  // Chrome only shows the permission prompt right after a click, so ask before anything else.
  const hasServerAccess = await chrome.permissions.request(access);
  await change(
    (aiModels) =>
      aiModels.some(({ id }) => id === aiModel.id)
        ? aiModels.map((saved) => (saved.id === aiModel.id ? aiModel : saved))
        : [...aiModels, aiModel],
    `Saved ${aiModelName(aiModel)}.`,
  );
  if (!hasServerAccess) showError(saveStatus, `Saved, but Doublet needs your permission to contact ${aiModel.aiServerUrl}.`);
}

aiServerPresetSelect.addEventListener("change", () => {
  aiServerUrlInput.value = aiServerPresetSelect.value;
  showNeededFields();
  showAiModels([], "");
  // A key belongs to one server, so never carry it over to another. One already saved for this server can be used again.
  aiServerApiKeyInput.value =
    settings.aiModels.find(({ aiServerUrl }) => aiServerUrl === aiServerPresetSelect.value)?.aiServerApiKey ?? "";
  if (aiServerUrlInput.value) {
    findAiModels(chrome.permissions.contains);
  } else {
    aiServerUrlInput.focus();
  }
});

aiServerUrlInput.addEventListener("input", () => showAiModels([], ""));
aiServerApiKeyInput.addEventListener("change", () => findAiModels(chrome.permissions.contains));
findAiModelsButton.addEventListener("click", () => findAiModels(chrome.permissions.request));
showAllAiModelsButton.addEventListener("click", () => {
  showAiModels(listedAiModels.map(({ id }) => id), aiModelSelect.value);
  showSuccess(findAiModelsStatus, `Showing all ${listedAiModels.length} models.`);
  aiModelSelect.focus();
});
addAiModelButton.addEventListener("click", () => showForm());
cancelButton.addEventListener("click", showSavedAiModels);

aiModelForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  saveButton.disabled = true;
  showStatus(formStatus, "");
  try {
    await saveForm();
  } catch (error) {
    showError(formStatus, (error as Error).message);
  } finally {
    saveButton.disabled = false;
  }
});

learningLanguageSelect.addEventListener("change", async () => {
  settings = { ...(await loadSettings()), learningLanguage: learningLanguageSelect.value as Settings["learningLanguage"] };
  await saveSettings(settings);
});

connectDisplayChoices(readingChoices, settings.learningLanguage);
learningLanguageSelect.value = settings.learningLanguage;
if (settings.aiModels.length > 0) showSavedAiModels();
else showForm();
