import { expect, test, vi } from "vitest";
import { findAiModel, loadSettings, saveSettings } from "./settings";

function storeSettings(settings?: object) {
  let stored: object = { settings };
  const local = { get: async () => stored, set: async (items: object) => (stored = items) };
  vi.stubGlobal("chrome", { storage: { local } });
}

test("the model and key from before there could be several are kept", async () => {
  const connection = { aiServerUrl: "https://example.com/v1", aiModel: "old-model", aiServerApiKey: "test-key" };
  storeSettings({ ...connection, learningLanguage: "zh-Hant" });
  const settings = await loadSettings();
  expect(settings.learningLanguage).toBe("zh-Hant");
  expect(findAiModel(settings)).toMatchObject(connection);

  // An article can already have been translated with it by the time the settings are saved.
  const { id } = findAiModel(settings);
  const added = { ...connection, id: "added", name: "", aiModel: "new-model" };
  await saveSettings({ ...settings, aiModels: [added, ...settings.aiModels] });
  expect(findAiModel(await loadSettings(), id).aiModel).toBe("old-model");
});

test("an article whose model was removed can still be translated, with the default", async () => {
  storeSettings({ aiServerUrl: "https://example.com/v1", aiModel: "only-model", aiServerApiKey: "" });
  expect(findAiModel(await loadSettings(), "removed").aiModel).toBe("only-model");
});
