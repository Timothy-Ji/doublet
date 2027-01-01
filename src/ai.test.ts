import { afterEach, expect, test, vi } from "vitest";
import { listAiModels, requestAiReply } from "./ai";
import { loadRecentRequests, loadTokenUsage } from "./token-usage";

const ollama = { aiServerUrl: "http://localhost:11434/v1", aiModel: "test-model", aiServerApiKey: "" };
const replyFields = { greeting: { type: "string" } };
const messages = [{ role: "user" as const, content: "你好" }];

function fakeServer(status: number, body: string) {
  const requests: Request[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    requests.push(new Request(url, init));
    return new Response(body, { status });
  });
  return requests;
}

const reply = JSON.stringify({ choices: [{ message: { content: '{"greeting":"Hello"}' } }] });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("models that can't translate are told apart, without hiding any that can", async () => {
  const chat = { supported_parameters: ["structured_outputs"], architecture: { output_modalities: ["text"] }, endpoints: ["/api/v1/chat/completions"] };
  const canTranslate = {
    "gemma4:12b": {},
    "gpt-5-mini": {},
    "maker/image-reader": chat,
    "maker/unlisted-endpoints": { ...chat, endpoints: null },
  };
  const cannot = {
    "gpt-image-1": {},
    "nomic-embed-text": {},
    "gpt-4o-mini-tts": {},
    "maker/painter": { ...chat, architecture: { output_modalities: ["image", "text"] } },
    "maker/no-json": { ...chat, supported_parameters: ["temperature"] },
    "maker/chat:batch": { ...chat, endpoints: ["/api/v1/batches"] },
  };
  const data = Object.entries({ ...canTranslate, ...cannot }).map(([id, details]) => ({ id, ...details }));
  fakeServer(200, JSON.stringify({ data }));
  const usable = (await listAiModels(ollama)).filter((model) => model.canTranslate).map(({ id }) => id);
  expect(usable.sort()).toEqual(Object.keys(canTranslate).sort());
});

test("sends the API key", async () => {
  const requests = fakeServer(200, reply);
  await requestAiReply({ ...ollama, aiServerApiKey: "secret" }, messages, { task: "write", skipReasoning: false, replyFields });
  expect(requests[0].headers.get("Authorization")).toBe("Bearer secret");
});

test("makes the server hold the model to the reply format, so quotation marks can't break it", async () => {
  const requests = fakeServer(200, reply);
  await requestAiReply(ollama, messages, { task: "write", skipReasoning: false, replyFields });
  const { response_format } = await requests[0].json();
  expect(response_format.type).toBe("json_schema");
  expect(response_format.json_schema.schema).toMatchObject({ properties: replyFields, required: ["greeting"] });
});

test("accepts an AI server URL with a trailing slash", async () => {
  const requests = fakeServer(200, reply);
  expect(await requestAiReply({ ...ollama, aiServerUrl: `${ollama.aiServerUrl}/` }, messages, { task: "write", skipReasoning: false, replyFields })).toEqual({ greeting: "Hello" });
  expect(requests[0].url).toBe("http://localhost:11434/v1/chat/completions");
});

test("passes on the server's explanation of a failure", async () => {
  fakeServer(404, JSON.stringify({ error: { message: "model 'x' not found" } }));
  await expect(requestAiReply(ollama, messages, { task: "write", skipReasoning: false, replyFields })).rejects.toThrow("model 'x' not found");
});

test("reads a reply wrapped in a code fence", async () => {
  const content = 'Here you go:\n```json\n{"greeting":"Hello"}\n```';
  fakeServer(200, JSON.stringify({ choices: [{ message: { content } }] }));
  expect(await requestAiReply(ollama, messages, { task: "read", skipReasoning: true, replyFields })).toEqual({ greeting: "Hello" });
});

test("rejects a successful response that isn't a chat reply", async () => {
  fakeServer(200, "<html></html>");
  await expect(requestAiReply(ollama, messages, { task: "write", skipReasoning: false, replyFields })).rejects.toThrow();
});

test("rejects a successful response that isn't a list of models", async () => {
  fakeServer(200, "<html></html>");
  await expect(listAiModels(ollama)).rejects.toThrow("did not return a list of models");
});

test("still works with a model that can't turn reasoning off", async () => {
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) =>
    "reasoning_effort" in JSON.parse(init.body as string)
      ? Response.json({ error: { message: "Unsupported parameter: 'reasoning_effort'" } }, { status: 400 })
      : new Response(reply),
  );
  expect(await requestAiReply(ollama, messages, { task: "write", skipReasoning: true, replyFields })).toEqual({ greeting: "Hello" });
});

test("counts the tokens of every request, even when two finish together", async () => {
  let stored = {};
  const local = { get: async () => structuredClone(stored), set: async (items: object) => void (stored = items) };
  vi.stubGlobal("chrome", { storage: { local } });
  const usage = { prompt_tokens: 100, completion_tokens: 20 };
  fakeServer(200, JSON.stringify({ ...JSON.parse(reply), usage }));

  const ask = () => requestAiReply(ollama, messages, { task: "write", skipReasoning: true, replyFields });
  await Promise.all([ask(), ask()]);

  expect(await loadTokenUsage()).toMatchObject([{ requests: 2, inputTokens: 200, outputTokens: 40 }]);
  expect(await loadRecentRequests()).toHaveLength(2);
});

test("doesn't store missing token counts, which would break the usage table", async () => {
  let stored = {};
  const local = { get: async () => structuredClone(stored), set: async (items: object) => void (stored = items) };
  vi.stubGlobal("chrome", { storage: { local } });
  fakeServer(200, JSON.stringify({ ...JSON.parse(reply), usage: { prompt_tokens: 100 } }));

  expect(await requestAiReply(ollama, messages, { task: "write", skipReasoning: true, replyFields })).toEqual({ greeting: "Hello" });
  expect(await loadTokenUsage()).toEqual([]);
});

test("still returns the reply when the token count can't be saved", async () => {
  const set = async () => {
    throw new Error("Storage is full");
  };
  vi.stubGlobal("chrome", { storage: { local: { get: async () => ({}), set } } });
  vi.spyOn(console, "error").mockImplementation(() => {});
  const usage = { prompt_tokens: 100, completion_tokens: 20 };
  fakeServer(200, JSON.stringify({ ...JSON.parse(reply), usage }));

  expect(await requestAiReply(ollama, messages, { task: "write", skipReasoning: true, replyFields })).toEqual({ greeting: "Hello" });
});
