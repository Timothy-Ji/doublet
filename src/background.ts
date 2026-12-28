import type { Exercise } from "./exercise";
import type { PanelRequest } from "./panel-request";

function openPanel(panelRequest: PanelRequest) {
  const { tabId } = panelRequest;
  // Each tab gets its own panel, which Chrome hides and brings back as the reader switches tabs.
  // Chrome only opens the panel right after a click, so don't wait for anything first.
  chrome.sidePanel.setOptions({ tabId, path: `sidepanel.html?tabId=${tabId}`, enabled: true });
  chrome.sidePanel.open({ tabId });
  chrome.storage.session.set({ panelRequest });
}

chrome.action.onClicked.addListener((tab) => {
  openPanel({ action: "open", tabId: tab.id! });
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "practice-selection",
    title: "Practice with Doublet",
    contexts: ["selection"],
    documentUrlPatterns: ["http://*/*", "https://*/*"],
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  openPanel({ action: "write", tabId: tab!.id!, selectedText: info.selectionText! });
});

chrome.runtime.onMessage.addListener((exercise: Exercise, sender) => {
  openPanel({ action: "practice", tabId: sender.tab!.id!, exercise });
});
