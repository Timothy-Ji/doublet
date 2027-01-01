// Asks before something that can't be undone. The subject is what it happens to, such as a title.
// It can have a choice to make first, below the warning.
export function confirmAction(
  question: string,
  subject: string,
  warning: string,
  action: string,
  choice: HTMLElement | "" = "",
): Promise<boolean> {
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-labelledby", "dialog-heading");
  // Lets a click outside cancel, as Escape does.
  dialog.setAttribute("closedby", "any");
  dialog.innerHTML = `
    <form method="dialog">
      <h2 id="dialog-heading"></h2>
      <p class="subject"></p>
      <p class="warning"></p>
      <div class="actions">
        <button class="primary" value="confirm"></button>
        <button value="cancel" autofocus>Cancel</button>
      </div>
    </form>`;
  dialog.querySelector("h2")!.textContent = question;
  dialog.querySelector(".subject")!.textContent = subject;
  dialog.querySelector(".warning")!.textContent = warning;
  dialog.querySelector(".warning")!.after(choice);
  dialog.querySelector(".primary")!.textContent = action;
  document.body.append(dialog);
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(dialog.returnValue === "confirm");
    });
  });
}
