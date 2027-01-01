import type { AiConnection } from "./ai";

// One the reader has set up. The name is their own, and can be empty.
export type SavedAiModel = AiConnection & { id: string; name: string };

export type Settings = {
  // The first one is the default.
  aiModels: SavedAiModel[];
  learningLanguage: "zh-Hans" | "zh-Hant";
};

export async function loadSettings(): Promise<Settings> {
  const { settings } = await chrome.storage.local.get<{ settings?: Partial<Settings & AiConnection> }>("settings");
  const { aiModels, learningLanguage = "zh-Hans", aiServerUrl = "", aiModel = "", aiServerApiKey = "" } = settings ?? {};
  if (aiModels) return { aiModels, learningLanguage };
  // Older versions had only one model. Its ID has to be the same every time, until the settings are saved again.
  return { aiModels: aiModel ? [{ id: "first", name: "", aiServerUrl, aiModel, aiServerApiKey }] : [], learningLanguage };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.local.set({ settings });
}

// The default if none was chosen, or if the chosen one has been removed.
export function findAiModel({ aiModels }: Settings, id?: string): SavedAiModel {
  const found = aiModels.find((aiModel) => aiModel.id === id) ?? aiModels[0];
  if (!found) throw new Error("Add an AI model in Settings first.");
  return found;
}

export function aiModelName({ name, aiModel }: SavedAiModel): string {
  return name || aiModel;
}

// The default's value is empty, so an article it's chosen for follows a later change of the default.
export function showAiModelChoices(select: HTMLSelectElement, { aiModels }: Settings, chosenId = "") {
  select.replaceChildren(
    ...aiModels.map((aiModel, index) =>
      index === 0 ? new Option(`${aiModelName(aiModel)} (default)`, "") : new Option(aiModelName(aiModel), aiModel.id),
    ),
  );
  select.value = chosenId;
  if (select.selectedIndex === -1) select.value = "";
}
