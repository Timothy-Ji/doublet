export type Settings = {
  aiServerUrl: string;
  aiModel: string;
  aiServerApiKey: string;
  learningLanguage: "zh-Hans" | "zh-Hant";
};

const defaultSettings: Settings = {
  aiServerUrl: "http://localhost:11434/v1",
  aiModel: "",
  aiServerApiKey: "",
  learningLanguage: "zh-Hans",
};

export async function loadSettings(): Promise<Settings> {
  const { settings } = await chrome.storage.local.get<{ settings?: Settings }>("settings");
  // Settings saved by an older version may lack newer fields.
  return { ...defaultSettings, ...settings };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.local.set({ settings });
}
