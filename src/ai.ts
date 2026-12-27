export type AiConnection = { aiServerUrl: string; aiModel: string; aiServerApiKey: string };
export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function requestAiReply(connection: AiConnection, messages: ChatMessage[]): Promise<string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (connection.aiServerApiKey) headers.Authorization = `Bearer ${connection.aiServerApiKey}`;

  let response: Response;
  try {
    response = await fetch(`${connection.aiServerUrl.replace(/\/+$/, "")}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({ model: connection.aiModel, messages }),
    });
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

  const reply = body?.choices?.[0]?.message?.content;
  if (typeof reply !== "string" || !reply.trim()) {
    throw new Error("The AI server did not return a reply. Check the AI server URL and model.");
  }
  return reply;
}
