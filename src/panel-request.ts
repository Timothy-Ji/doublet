import type { Exercise } from "./exercise";

// Passed through session storage because the side panel may still be opening when the click happens.
export type PanelRequest = { tabId: number } & (
  | { action: "open" }
  | { action: "swap" }
  | { action: "practice"; exercise: Exercise }
);
