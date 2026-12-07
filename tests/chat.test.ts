/**
 * Route tests use a SCRIPTED stand-in model (MockLanguageModelV4), not a real
 * LLM. They prove the wiring: streaming, exact dates reaching the tools, and
 * the one-call limit. They do NOT prove a real model picks the right tool;
 * that is checked by hand with `npm run dev` (see README).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { handleChat } from "../src/lib/chat";
import { POST } from "../src/app/api/chat/route";

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};
const finish = (unified: "stop" | "tool-calls") => ({
  type: "finish" as const,
  finishReason: { unified, raw: undefined },
  usage,
});
const toolCall = (id: string, toolName: string, input: object) => ({
  type: "tool-call" as const,
  toolCallId: id,
  toolName,
  input: JSON.stringify(input),
});
const streamOf = (chunks: unknown[]) => ({
  stream: simulateReadableStream({ chunks: chunks as never[] }),
});
const textStep = (text: string) =>
  streamOf([
    { type: "text-start", id: "t1" },
    { type: "text-delta", id: "t1", delta: text },
    { type: "text-end", id: "t1" },
    finish("stop"),
  ]);

const ask = (text: string) =>
  new Request("http://test/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      messages: [{ id: "u1", role: "user", parts: [{ type: "text", text }] }],
    }),
  });

async function readChunks(res: Response) {
  const raw = await res.text();
  return raw
    .split("\n")
    .filter((l) => l.startsWith("data: ") && !l.includes("[DONE]"))
    .map((l) => JSON.parse(l.slice(6)) as { type: string; output?: Record<string, unknown>; errorText?: string });
}

test("streams one tool call with exact dates, then a short answer", async () => {
  const model = new MockLanguageModelV4({
    doStream: [
      streamOf([toolCall("c1", "returnsByProduct", { start: "2025-10-20", end: "2025-10-26" }), finish("tool-calls")]),
      textStep("Three Alpine Down Parkas and one Northridge jacket were returned."),
    ],
  });
  const res = await handleChat(ask("Which products got sent back last week?"), model);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /text\/event-stream/);

  const chunks = await readChunks(res);
  const outputs = chunks.filter((c) => c.type === "tool-output-available");
  assert.equal(outputs.length, 1);
  assert.deepEqual(outputs[0].output, {
    metric: "returnsByProduct",
    start: "2025-10-20",
    end: "2025-10-26",
    data: [
      { product_title: "Alpine Down Parka", returns: 3 },
      { product_title: "Northridge Insulated Jacket", returns: 1 },
    ],
  });
  assert.ok(chunks.some((c) => c.type === "text-delta"));

  // Exactly two model steps: the call, then the answer.
  assert.equal(model.doStreamCalls.length, 2);
  // The answer step may not call tools.
  assert.equal(model.doStreamCalls[1].toolChoice?.type, "none");
  // The fixed date rule reaches the model.
  const sys = JSON.stringify(model.doStreamCalls[0].prompt);
  for (const d of ["2025-10-27", "2025-10-20", "2025-10-26", "2025-10-01", "2025-09-01", "2025-09-30"]) {
    assert.ok(sys.includes(d), `system prompt missing ${d}`);
  }
});

test("a second tool call in the same request is rejected", async () => {
  const model = new MockLanguageModelV4({
    doStream: [
      streamOf([
        toolCall("c1", "salesByDay", { start: "2025-10-20", end: "2025-10-26" }),
        toolCall("c2", "topProducts", { start: "2025-10-20", end: "2025-10-26" }),
        finish("tool-calls"),
      ]),
      textStep("Here are last week's sales. Ask next about best sellers."),
    ],
  });
  const chunks = await readChunks(await handleChat(ask("sales and best sellers last week?"), model));
  const outputs = chunks.filter((c) => c.type === "tool-output-available");
  assert.equal(outputs.length, 1);
  assert.equal(outputs[0].output?.metric, "salesByDay");
  const rejected = chunks.find((c) => c.type === "tool-output-error");
  assert.match(rejected?.errorText ?? "", /Only one metric lookup/);
});

test("words instead of dates never reach a metric function", async () => {
  const model = new MockLanguageModelV4({
    doStream: [
      streamOf([toolCall("c1", "salesByDay", { start: "last week", end: "today" }), finish("tool-calls")]),
      textStep("Sorry, I could not look that up."),
    ],
  });
  const chunks = await readChunks(await handleChat(ask("how were sales last week?"), model));
  assert.equal(chunks.filter((c) => c.type === "tool-output-available").length, 0);
  const err = chunks.find((c) => c.type === "tool-input-error");
  assert.ok(err, "expected the date check to reject the words");
  assert.match(err.errorText ?? "", /YYYY-MM-DD/);
});

test("impossible dates fail with a clear error", async () => {
  const model = new MockLanguageModelV4({
    doStream: [
      streamOf([toolCall("c1", "salesByDay", { start: "2025-02-30", end: "2025-03-01" }), finish("tool-calls")]),
      textStep("That date does not exist."),
    ],
  });
  const chunks = await readChunks(await handleChat(ask("sales?"), model));
  assert.equal(chunks.filter((c) => c.type === "tool-output-available").length, 0);
  const err = chunks.find((c) => c.type === "tool-output-error");
  assert.match(err?.errorText ?? "", /real calendar date/);
});

test("bad request body returns 400", async () => {
  const res = await handleChat(
    new Request("http://test/api/chat", { method: "POST", body: "nope" }),
    new MockLanguageModelV4(),
  );
  assert.equal(res.status, 400);
});

test("route returns 500 without leaking anything when env is missing", async () => {
  const saved = { k: process.env.OPENROUTER_API_KEY, m: process.env.OPENROUTER_MODEL };
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.OPENROUTER_MODEL;
  try {
    const res = await POST(ask("hi"));
    assert.equal(res.status, 500);
    assert.match(JSON.stringify(await res.json()), /OPENROUTER_API_KEY/);
  } finally {
    if (saved.k !== undefined) process.env.OPENROUTER_API_KEY = saved.k;
    if (saved.m !== undefined) process.env.OPENROUTER_MODEL = saved.m;
  }
});
