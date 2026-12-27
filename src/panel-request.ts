import type { Exercise } from "./exercise";

// Passed through session storage because the side panel may still be opening when the click happens.
export type PanelRequest = { windowId: number } & (
  | { action: "swap"; tabId: number }
  | { action: "practise"; exercise: Exercise }
);
