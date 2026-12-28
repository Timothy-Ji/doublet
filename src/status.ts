export function showStatus(element: Element, message: string) {
  element.textContent = message;
  element.classList.remove("error");
}

export function showError(element: Element, message: string) {
  element.textContent = message;
  element.classList.add("error");
}
