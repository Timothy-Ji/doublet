// Only "read" is still used. The others are in usage saved before sentence practice was removed.
export type AiTask = "choose" | "write" | "check" | "read";

export type TokenUsage = {
  date: string;
  task: AiTask;
  aiModel: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
};

export type RecentRequest = Pick<TokenUsage, "task" | "aiModel" | "inputTokens" | "outputTokens"> & { time: number };

export type Period = "day" | "week" | "month" | "all";

export async function loadTokenUsage(): Promise<TokenUsage[]> {
  const { tokenUsage } = await chrome.storage.local.get<{ tokenUsage?: TokenUsage[] }>("tokenUsage");
  return tokenUsage ?? [];
}

export async function loadRecentRequests(): Promise<RecentRequest[]> {
  const { recentRequests } = await chrome.storage.local.get<{ recentRequests?: RecentRequest[] }>("recentRequests");
  return recentRequests ?? [];
}

export async function recordTokenUsage(request: RecentRequest): Promise<void> {
  const { time, task, aiModel, inputTokens, outputTokens } = request;
  const date = new Date(time).toLocaleDateString("en-CA");
  // Requests can finish at the same time, and without a lock one would overwrite the other's count.
  await navigator.locks.request("token-usage", async () => {
    const tokenUsage = addUp([...(await loadTokenUsage()), { date, task, aiModel, requests: 1, inputTokens, outputTokens }]);
    // The totals keep everything, so the list only needs enough to look into recent use.
    const recentRequests = [...(await loadRecentRequests()), request].slice(-200);
    await chrome.storage.local.set({ tokenUsage, recentRequests });
  });
}

// Each row's date becomes the start of its period.
export function groupTokenUsage(tokenUsage: TokenUsage[], period: Period): TokenUsage[] {
  return addUp(tokenUsage.map((row) => ({ ...row, date: periodStart(row.date, period) })));
}

// Includes periods without any usage. Oldest first.
export function latestPeriods(today: string, period: "day" | "week" | "month", count: number): string[] {
  return Array.from({ length: count }, (_, index) => {
    const stepsBack = count - 1 - index;
    const date = new Date(today);
    // From the 1st, because going back a month from the 31st can skip one.
    if (period === "month") date.setUTCMonth(date.getUTCMonth() - stepsBack, 1);
    else date.setUTCDate(date.getUTCDate() - stepsBack * (period === "week" ? 7 : 1));
    return periodStart(date.toISOString().slice(0, 10), period);
  });
}

function periodStart(date: string, period: Period): string {
  if (period === "day") return date;
  if (period === "month") return date.slice(0, 7);
  if (period === "all") return "";
  // In UTC, because a date without a time is read as UTC.
  const monday = new Date(date);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return monday.toISOString().slice(0, 10);
}

// Combines the rows with the same date, task and model.
function addUp(rows: TokenUsage[]): TokenUsage[] {
  const totals = new Map<string, TokenUsage>();
  for (const row of rows) {
    const key = JSON.stringify([row.date, row.task, row.aiModel]);
    const total = totals.get(key);
    if (total) {
      total.requests += row.requests;
      total.inputTokens += row.inputTokens;
      total.outputTokens += row.outputTokens;
    } else {
      totals.set(key, { ...row });
    }
  }
  return [...totals.values()];
}
