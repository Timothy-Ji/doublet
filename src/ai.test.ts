import { afterEach, expect, test, vi } from "vitest";
import { listAiModels, requestAiReply } from "./ai";

const ollama = { aiServerUrl: "http://localhost:11434/v1", aiModel: "test-model", aiServerApiKey: "" };
const messages = [{ role: "user" as const, content: "你好" }];

function fakeServer(status: number, body: string) {
  const requests: Request[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    requests.push(new Request(url, init));
    return new Response(body, { status });
  });
  return requests;
}

const reply = JSON.stringify({ choices: [{ message: { content: "Hello" } }] });

afterEach(() => vi.unstubAllGlobals());

test("sends the API key", async () => {
  const requests = fakeServer(200, reply);
  await requestAiReply({ ...ollama, aiServerApiKey: "secret" }, messages, { skipReasoning: false });
  expect(requests[0].headers.get("Authorization")).toBe("Bearer secret");
});

test("accepts an AI server URL with a trailing slash", async () => {
  const requests = fakeServer(200, reply);
  expect(await requestAiReply({ ...ollama, aiServerUrl: `${ollama.aiServerUrl}/` }, messages, { skipReasoning: false })).toBe("Hello");
  expect(requests[0].url).toBe("http://localhost:11434/v1/chat/completions");
});

test("passes on the server's explanation of a failure", async () => {
  fakeServer(404, JSON.stringify({ error: { message: "model 'x' not found" } }));
  await expect(requestAiReply(ollama, messages, { skipReasoning: false })).rejects.toThrow("model 'x' not found");
});

test("rejects a successful response that isn't a chat reply", async () => {
  fakeServer(200, "<html></html>");
  await expect(requestAiReply(ollama, messages, { skipReasoning: false })).rejects.toThrow();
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
  expect(await requestAiReply(ollama, messages, { skipReasoning: true })).toBe("Hello");
});
