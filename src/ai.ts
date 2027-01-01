import { recordTokenUsage, type AiTask } from "./token-usage";

export type AiConnection = { aiServerUrl: string; aiModel: string; aiServerApiKey: string };
export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

// The reply is a JSON object with these fields, each described in JSON Schema.
export async function requestAiReply(
  connection: AiConnection,
  messages: ChatMessage[],
  { task, skipReasoning, replyFields }: { task: AiTask; skipReasoning: boolean; replyFields: Record<string, object> },
): Promise<Record<string, unknown>> {
  // The server holds the model to this format. Models that are only asked for JSON often break it, such as with Chinese quotation marks.
  const response_format = { type: "json_schema", json_schema: { name: "reply", strict: true, schema: objectSchema(replyFields) } };
  const chatRequest = { model: connection.aiModel, messages, response_format };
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
        time: Date.now(),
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
  // Some servers ignore the format, and their models often wrap JSON in a code fence or a remark.
  const json = reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1);
  try {
    return JSON.parse(json);
  } catch {
    throw new Error("The AI's reply wasn't in the expected format. Try again, or try another model.");
  }
}

export function objectSchema(fields: Record<string, object>) {
  return { type: "object", properties: fields, required: Object.keys(fields), additionalProperties: false };
}

function postChat(connection: AiConnection, chatRequest: object) {
  return requestAiServer(connection, "/chat/completions", { method: "POST", body: JSON.stringify(chatRequest) });
}

export type ListedAiModel = { id: string; canTranslate: boolean };
// Only some servers, such as OpenRouter, say more than the ID.
type ServerModel = {
  id: string;
  architecture?: { output_modalities?: string[] };
  supported_parameters?: string[];
  endpoints?: string[] | null;
};

export async function listAiModels(connection: Omit<AiConnection, "aiModel">): Promise<ListedAiModel[]> {
  const body = await requestAiServer(connection, "/models", { method: "GET" });
  if (!Array.isArray(body?.data)) {
    throw new Error("The AI server did not return a list of models. Check the AI server URL.");
  }
  return body.data
    .map((model: ServerModel) => ({ id: model.id, canTranslate: canTranslate(model) }))
    .sort((a: ListedAiModel, b: ListedAiModel) => (a.id < b.id ? -1 : 1));
}

function canTranslate({ id, architecture, supported_parameters, endpoints }: ServerModel): boolean {
  if (endpoints && !endpoints.some((endpoint) => endpoint.endsWith("/chat/completions"))) return false;
  if (supported_parameters && !supported_parameters.includes("structured_outputs")) return false;
  if (architecture?.output_modalities) return architecture.output_modalities.join() === "text";
  // The name is all there is to go by, so this leaves out only what is clearly for something else.
  return !/embed|whisper|transcribe|dall-e|moderation|\b(tts|image|audio|realtime|sora)\b/i.test(id);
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
