/** Checks the verify script's own logic with scripted models (not a real LLM). */
import assert from "node:assert/strict";
import test from "node:test";
import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { runChecks } from "../scripts/verify-model";

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};

/** A model that picks `pick(question)` on step 1 and writes a fixed answer on step 2. */
function scripted(pick: (q: string) => { tool: string; start: string; end: string }) {
  return new MockLanguageModelV4({
    doStream: async (opts) => {
      const prompt = opts.prompt as { role: string; content: unknown }[];
      const hasToolResult = prompt.some((m) => m.role === "tool");
      if (hasToolResult) {
        return {
          stream: simulateReadableStream({
            chunks: [
              { type: "text-start", id: "t" },
              { type: "text-delta", id: "t", delta: "Here is the answer." },
              { type: "text-end", id: "t" },
              { type: "finish", finishReason: { unified: "stop", raw: undefined }, usage },
            ] as never[],
          }),
        };
      }
      const user = prompt.filter((m) => m.role === "user").at(-1);
      const q = JSON.stringify(user?.content).toLowerCase();
      const { tool, start, end } = pick(q);
      return {
        stream: simulateReadableStream({
          chunks: [
            { type: "tool-call", toolCallId: "c1", toolName: tool, input: JSON.stringify({ start, end }) },
            { type: "finish", finishReason: { unified: "tool-calls", raw: undefined }, usage },
          ] as never[],
        }),
      };
    },
  });
}

const LW = { start: "2025-10-20", end: "2025-10-26" };
const TM = { start: "2025-10-01", end: "2025-10-27" };

test("verify passes when the model picks the right tool and dates", async () => {
  const model = scripted((q) =>
    q.includes("sales") ? { tool: "salesByDay", ...LW }
    : q.includes("best sellers") ? { tool: "topProducts", ...TM }
    : q.includes("sent back") ? { tool: "returnsByProduct", ...LW }
    : { tool: "repeatCustomers", ...TM },
  );
  const { block, failed } = await runChecks(model, "scripted/model");
  assert.equal(failed, 0, block);
  assert.equal((block.match(/PASS/g) ?? []).length, 4);
});

test("verify accepts last month as a valid range for the repeat-customer question", async () => {
  const model = scripted((q) =>
    q.includes("sales") ? { tool: "salesByDay", ...LW }
    : q.includes("best sellers") ? { tool: "topProducts", ...TM }
    : q.includes("sent back") ? { tool: "returnsByProduct", ...LW }
    : { tool: "repeatCustomers", start: "2025-09-01", end: "2025-09-30" },
  );
  const { failed } = await runChecks(model, "scripted/model");
  assert.equal(failed, 0);
});

test("verify FAILS on the wrong tool or the wrong dates", async () => {
  const wrongTool = scripted((q) =>
    q.includes("sent back") ? { tool: "salesByDay", ...LW } : { tool: "topProducts", ...TM },
  );
  assert.ok((await runChecks(wrongTool, "x")).failed > 0);

  // Returns question answered with ORDER-style dates (the whole month) must fail.
  const wrongDates = scripted((q) =>
    q.includes("sales") ? { tool: "salesByDay", ...LW }
    : q.includes("best sellers") ? { tool: "topProducts", ...TM }
    : q.includes("sent back") ? { tool: "returnsByProduct", ...TM }
    : { tool: "repeatCustomers", ...TM },
  );
  const r = await runChecks(wrongDates, "x");
  assert.equal(r.failed, 1);
  assert.match(r.block, /"which products got sent back last week\?" FAIL/);
});
