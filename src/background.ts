chrome.action.onClicked.addListener((tab) => {
  const tabId = tab.id!;
  // Each tab gets its own panel, which Chrome hides and brings back as the reader switches tabs.
  // Chrome only opens the panel right after a click, so don't wait for anything first.
  chrome.sidePanel.setOptions({ tabId, path: `sidepanel.html?tabId=${tabId}`, enabled: true });
  chrome.sidePanel.open({ tabId });
  // Passed through session storage because the side panel may still be opening when the click happens.
  chrome.storage.session.set({ clickedTabId: tabId });
});
