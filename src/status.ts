export function showStatus(element: Element, message: string) {
  element.textContent = message;
  element.className = "";
}

export function showWorking(element: Element, message: string) {
  element.textContent = message;
  element.className = "working";
}

export function showSuccess(element: Element, message: string) {
  element.textContent = message;
  element.className = "success";
}

export function showError(element: Element, message: string) {
  element.textContent = message;
  element.className = "error";
}
