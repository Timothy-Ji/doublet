import { recordTokenUsage, type AiTask } from "./token-usage";

export type AiConnection = { aiServerUrl: string; aiModel: string; aiServerApiKey: string };
export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function requestAiReply(
  connection: AiConnection,
  messages: ChatMessage[],
  { task, skipReasoning }: { task: AiTask; skipReasoning: boolean },
): Promise<string> {
  const chatRequest = { model: connection.aiModel, messages };
  let body;
  try {
    body = await postChat(connection, skipReasoning ? { ...chatRequest, reasoning_effort: "none" } : chatRequest);
  } catch (error) {
    // Some models can't turn reasoning off and reject the option.
    if (!skipReasoning || !/reasoning/i.test((error as Error).message)) throw error;
    body = await postChat(connection, chatRequest);
  }

  // Recorded before checking the reply, because unusable replies cost tokens too.
  const inputTokens = body?.usage?.prompt_tokens;
  const outputTokens = body?.usage?.completion_tokens;
  if (typeof inputTokens === "number" && typeof outputTokens === "number") {
    try {
      await recordTokenUsage({
        date: new Date().toLocaleDateString("en-CA"),
        task,
        aiModel: connection.aiModel,
        inputTokens,
        outputTokens,
      });
    } catch (error) {
      console.error("Could not save the token usage.", error);
    }
  }

  const reply = body?.choices?.[0]?.message?.content;
  if (typeof reply !== "string" || !reply.trim()) {
    throw new Error("The AI server did not return a reply. Check the AI server URL and model.");
  }
  return reply;
}

function postChat(connection: AiConnection, chatRequest: object) {
  return requestAiServer(connection, "/chat/completions", { method: "POST", body: JSON.stringify(chatRequest) });
}

export async function listAiModels(connection: Omit<AiConnection, "aiModel">): Promise<string[]> {
  const body = await requestAiServer(connection, "/models", { method: "GET" });
  if (!Array.isArray(body?.data)) {
    throw new Error("The AI server did not return a list of models. Check the AI server URL.");
  }
  return body.data.map((model: { id: string }) => model.id).sort();
}

async function requestAiServer(connection: Omit<AiConnection, "aiModel">, path: string, request: RequestInit) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (connection.aiServerApiKey) headers.Authorization = `Bearer ${connection.aiServerApiKey}`;

  let response: Response;
  try {
    response = await fetch(`${connection.aiServerUrl.replace(/\/+$/, "")}${path}`, { ...request, headers });
  } catch {
    throw new Error("Could not reach the AI server. Check the AI server URL and that the server is running.");
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const reason = body?.error?.message;
    if (reason) throw new Error(`The AI server returned an error: ${reason}`);
    // Ollama rejects browser extensions with an empty 403 unless they are allowed.
    if (response.status === 403) {
      throw new Error(
        `The AI server refused the request (403). If it is Ollama, set OLLAMA_ORIGINS=chrome-extension://${chrome.runtime.id} and restart it.`,
      );
    }
    throw new Error(`The AI server returned an error (${response.status}).`);
  }
  return body;
}
