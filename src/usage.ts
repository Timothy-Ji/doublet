import { groupTokenUsage, latestPeriods, loadRecentRequests, loadTokenUsage, type Period, type TokenUsage } from "./token-usage";

const periodChoice = document.querySelector<HTMLElement>("#period")!;
const noTokenUsage = document.querySelector<HTMLElement>("#no-token-usage")!;
const chart = document.querySelector<HTMLElement>("#chart")!;
const chartRange = document.querySelector("#chart-range")!;
const scaleTop = document.querySelector("#scale-top")!;
const scaleMiddle = document.querySelector("#scale-middle")!;
const bars = document.querySelector("#bars")!;
const firstDate = document.querySelector("#first-date")!;
const lastDate = document.querySelector("#last-date")!;
const barDetails = document.querySelector<HTMLElement>("#bar-details")!;
const byTaskSection = document.querySelector<HTMLElement>("#by-task")!;
const totals = document.querySelector<HTMLElement>("#totals")!;
const totalRequests = document.querySelector("#total-requests")!;
const totalInput = document.querySelector("#total-input")!;
const totalOutput = document.querySelector("#total-output")!;
const tokenUsageRows = document.querySelector("#token-usage-rows")!;
const noRecentRequests = document.querySelector<HTMLElement>("#no-recent-requests")!;
const recentRequestsList = document.querySelector<HTMLElement>("#recent-requests")!;
const recentRequestRows = document.querySelector("#recent-request-rows")!;

const taskNames = {
  choose: "Choosing sentences",
  write: "Writing sentences",
  check: "Checking answers",
  read: "Translating articles",
};

async function showTokenUsage() {
  const tokenUsage = await loadTokenUsage();
  const period = periodChoice.querySelector<HTMLInputElement>(":checked")!.value as Period;
  const total = addUp(tokenUsage);
  totalRequests.textContent = total.requests.toLocaleString();
  totalInput.textContent = total.inputTokens.toLocaleString();
  totalOutput.textContent = total.outputTokens.toLocaleString();

  tokenUsageRows.replaceChildren();
  // Stored oldest first; the latest is the most useful to see.
  const rows = groupTokenUsage(tokenUsage, period).reverse();
  for (const date of new Set(rows.map((row) => row.date))) {
    const periodRows = rows.filter((row) => row.date === date);
    if (period !== "all") tokenUsageRows.append(periodRow(periodName(date, period), addUp(periodRows)));
    tokenUsageRows.append(...periodRows.map(taskRow));
  }

  // One bar for all time would only repeat the totals.
  chart.hidden = tokenUsage.length === 0 || period === "all";
  if (period !== "all") showChart(tokenUsage, period);

  totals.hidden = tokenUsage.length === 0;
  periodChoice.hidden = tokenUsage.length === 0;
  byTaskSection.hidden = tokenUsage.length === 0;
  noTokenUsage.hidden = tokenUsage.length > 0;
}

function showChart(tokenUsage: TokenUsage[], period: "day" | "week" | "month") {
  const count = period === "day" ? 30 : 12;
  chartRange.textContent = `Tokens, last ${count} ${period}s`;
  const rows = groupTokenUsage(tokenUsage, period);
  const periods = latestPeriods(new Date().toLocaleDateString("en-CA"), period, count).map((date) => ({
    name: periodName(date, period),
    ...addUp(rows.filter((row) => row.date === date)),
  }));

  const top = roundUp(Math.max(...periods.map(({ inputTokens, outputTokens }) => inputTokens + outputTokens)));
  const scaleNumber = (value: number) => value.toLocaleString(undefined, { notation: top < 10_000 ? "standard" : "compact" });
  scaleTop.textContent = scaleNumber(top);
  scaleMiddle.textContent = scaleNumber(top / 2);
  firstDate.textContent = periods[0].name;
  lastDate.textContent = periods.at(-1)!.name;

  barDetails.hidePopover();
  bars.replaceChildren(
    ...periods.map(({ name, inputTokens, outputTokens }) => {
      const bar = document.createElement("div");
      bar.className = "bar";
      // Output goes on top of input.
      if (outputTokens > 0) bar.append(barPart("output", outputTokens / top));
      if (inputTokens > 0) bar.append(barPart("input", inputTokens / top));
      bar.addEventListener("mouseenter", () => {
        const heading = document.createElement("strong");
        heading.textContent = name;
        barDetails.replaceChildren(
          heading,
          caption(`Input ${inputTokens.toLocaleString()}`),
          caption(`Output ${outputTokens.toLocaleString()}`),
        );
        barDetails.showPopover();
      });
      return bar;
    }),
  );
}

function barPart(className: "input" | "output", share: number): HTMLElement {
  const part = document.createElement("div");
  part.className = className;
  // Without the 2px gap between the parts, so a full bar doesn't pass the top line.
  part.style.height = `max(1px, ${share * 100}% - ${className === "output" ? 2 : 0}px)`;
  return part;
}

// To a number that also has a round half.
function roundUp(value: number): number {
  const magnitude = 10 ** Math.max(1, Math.floor(Math.log10(value)));
  return [1, 2, 4, 6, 8, 10].map((step) => step * magnitude).find((top) => top >= value)!;
}

function addUp(rows: TokenUsage[]) {
  const sum = (column: "requests" | "inputTokens" | "outputTokens") => rows.reduce((total, row) => total + row[column], 0);
  return { requests: sum("requests"), inputTokens: sum("inputTokens"), outputTokens: sum("outputTokens") };
}

function periodName(date: string, period: Period): string {
  // In UTC, because a date without a time is read as UTC.
  const start = new Date(date);
  if (period === "month") return start.toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
  const day = start.toLocaleDateString(undefined, { dateStyle: "medium", timeZone: "UTC" });
  return period === "week" ? `Week of ${day}` : day;
}

async function showRecentRequests() {
  const recentRequests = await loadRecentRequests();
  recentRequestRows.replaceChildren(
    ...recentRequests
      .map(({ time, task, aiModel, inputTokens, outputTokens }) => {
        const madeAt = new Date(time).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
        const row = document.createElement("tr");
        row.insertCell().append(taskNames[task], caption(`${madeAt} · ${aiModel}`));
        addNumbers(row, inputTokens, outputTokens);
        return row;
      })
      .reverse(),
  );
  recentRequestsList.hidden = recentRequests.length === 0;
  noRecentRequests.hidden = recentRequests.length > 0;
}

function periodRow(name: string, { requests, inputTokens, outputTokens }: ReturnType<typeof addUp>): HTMLTableRowElement {
  const row = document.createElement("tr");
  row.className = "group";
  const heading = document.createElement("th");
  heading.textContent = name;
  row.append(heading);
  row.insertCell().className = "wide-only";
  addNumbers(row, requests, inputTokens, outputTokens);
  row.cells[2].classList.add("wide-only");
  return row;
}

function taskRow({ task, aiModel, requests, inputTokens, outputTokens }: TokenUsage): HTMLTableRowElement {
  const row = document.createElement("tr");
  const details = caption(`${aiModel} · ${requests.toLocaleString()} ${requests === 1 ? "request" : "requests"}`);
  details.classList.add("narrow-only");
  row.insertCell().append(taskNames[task], details);
  const model = row.insertCell();
  model.className = "wide-only";
  model.textContent = aiModel;
  addNumbers(row, requests, inputTokens, outputTokens);
  row.cells[2].classList.add("wide-only");
  return row;
}

function caption(text: string): HTMLElement {
  const element = document.createElement("div");
  element.className = "caption";
  element.textContent = text;
  return element;
}

function addNumbers(row: HTMLTableRowElement, ...numbers: number[]) {
  for (const number of numbers) {
    const cell = row.insertCell();
    cell.className = "number";
    cell.textContent = number.toLocaleString();
  }
}

periodChoice.addEventListener("change", showTokenUsage);
bars.addEventListener("mouseleave", () => barDetails.hidePopover());
showTokenUsage();
showRecentRequests();
chrome.storage.local.onChanged.addListener(({ tokenUsage }) => {
  // Both are saved together.
  if (tokenUsage) {
    showTokenUsage();
    showRecentRequests();
  }
});
