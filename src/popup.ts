const extensionVersion = document.querySelector("#extension-version")!;
extensionVersion.textContent = `Version ${chrome.runtime.getManifest().version}`;

const openSettingsButton = document.querySelector("#open-settings")!;
openSettingsButton.addEventListener("click", () => chrome.runtime.openOptionsPage());
