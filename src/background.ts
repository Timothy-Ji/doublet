import type { Exercise } from "./exercise";
import type { PanelRequest } from "./panel-request";

function openPanel(panelRequest: PanelRequest) {
  // Chrome only opens the panel right after a click, so don't wait for anything first.
  chrome.sidePanel.open({ windowId: panelRequest.windowId });
  chrome.storage.session.set({ panelRequest });
}

chrome.action.onClicked.addListener((tab) => {
  openPanel({ action: "swap", windowId: tab.windowId, tabId: tab.id! });
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "practise-selection",
    title: "Practise with Doublet",
    contexts: ["selection"],
    documentUrlPatterns: ["http://*/*", "https://*/*"],
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  openPanel({ action: "write", windowId: tab!.windowId, selectedText: info.selectionText! });
});

chrome.runtime.onMessage.addListener((exercise: Exercise, sender) => {
  openPanel({ action: "practise", windowId: sender.tab!.windowId, exercise });
});
