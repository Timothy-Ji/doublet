const version = document.querySelector("#version")!;
version.textContent = `Version ${chrome.runtime.getManifest().version}`;
