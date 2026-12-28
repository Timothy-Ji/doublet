import type { Exercise } from "./exercise";

// Passed through session storage because the side panel may still be opening when the click happens.
export type PanelRequest = { tabId: number } & (
  | { action: "open" }
  | { action: "write"; selectedText: string }
  | { action: "practice"; exercise: Exercise }
);
