export type AiTask = "choose" | "write" | "check";

export type TokenUsage = {
  date: string;
  task: AiTask;
  aiModel: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
};

export async function loadTokenUsage(): Promise<TokenUsage[]> {
  const { tokenUsage } = await chrome.storage.local.get<{ tokenUsage?: TokenUsage[] }>("tokenUsage");
  return tokenUsage ?? [];
}

export async function recordTokenUsage(used: Omit<TokenUsage, "requests">): Promise<void> {
  // Requests can finish at the same time, and without a lock one would overwrite the other's count.
  await navigator.locks.request("token-usage", async () => {
    const tokenUsage = await loadTokenUsage();
    const row = tokenUsage.find(
      ({ date, task, aiModel }) => date === used.date && task === used.task && aiModel === used.aiModel,
    );
    if (row) {
      row.requests += 1;
      row.inputTokens += used.inputTokens;
      row.outputTokens += used.outputTokens;
    } else {
      tokenUsage.push({ ...used, requests: 1 });
    }
    await chrome.storage.local.set({ tokenUsage });
  });
}
