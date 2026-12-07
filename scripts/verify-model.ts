/**
 * Runs the four test questions against the REAL OpenRouter model configured in
 * .env.local and checks the tool and exact dates the model chose.
 *
 *   npm run verify                    prints the results
 *   npm run verify -- --write-readme  also fills the README results section
 *
 * Needs OPENROUTER_API_KEY and OPENROUTER_MODEL in .env.local. The key is never
 * printed. Exits with code 1 if any check fails.
 */
import fs from "node:fs";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { handleChat } from "../src/lib/chat";
import { repeatCustomers, returnsByProduct, salesByDay, topProducts } from "../src/lib/metrics";
import { LAST_WEEK, THIS_MONTH } from "../src/lib/reporting-periods";
import { LAST_MONTH } from "../src/lib/system-prompt";

interface Case {
  question: string;
  tool: string;
  dates: { start: string; end: string };
  /** Also acceptable (valid, but not the preferred range). */
  alsoOk?: { start: string; end: string };
  /** Metric result for a given range, used to confirm the tool returned the right data. */
  expected: (r: { start: string; end: string }) => unknown;
}

const CASES: Case[] = [
  {
    question: "how were sales last week?",
    tool: "salesByDay",
    dates: LAST_WEEK,
    expected: (r) => salesByDay(r.start, r.end),
  },
  {
    question: "what are our best sellers this month?",
    tool: "topProducts",
    dates: THIS_MONTH,
    expected: (r) => topProducts(r.start, r.end),
  },
  {
    question: "which products got sent back last week?",
    tool: "returnsByProduct",
    dates: LAST_WEEK,
    expected: (r) => returnsByProduct(r.start, r.end),
  },
  {
    question: "are repeat customers growing?",
    tool: "repeatCustomers",
    dates: THIS_MONTH,
    alsoOk: LAST_MONTH,
    expected: (r) => repeatCustomers(r.start, r.end),
  },
];

type Chunk = { type: string; toolName?: string; input?: { start?: string; end?: string }; output?: { data?: unknown }; delta?: string; errorText?: string };

async function ask(model: Parameters<typeof handleChat>[1], question: string): Promise<Chunk[]> {
  const res = await handleChat(
    new Request("http://verify/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messages: [{ id: "u1", role: "user", parts: [{ type: "text", text: question }] }] }),
    }),
    model,
  );
  const raw = await res.text();
  return raw
    .split("\n")
    .filter((l) => l.startsWith("data: ") && !l.includes("[DONE]"))
    .map((l) => JSON.parse(l.slice(6)) as Chunk);
}

export async function runChecks(model: Parameters<typeof handleChat>[1], label: string) {
  const lines: string[] = [`Model: \`${label}\``, ""];
  let failed = 0;

  for (const c of CASES) {
    const chunks = await ask(model, c.question);
    const calls = chunks.filter((x) => x.type === "tool-input-available");
    const outputs = chunks.filter((x) => x.type === "tool-output-available");
    const answer = chunks.filter((x) => x.type === "text-delta").map((x) => x.delta).join("").trim();
    const streamError = chunks.find((x) => x.type === "error")?.errorText;
    const first = calls[0];

    const got = first ? `${first.toolName}(${first.input?.start}, ${first.input?.end})` : "no tool call";
    const sameDates = (r: { start: string; end: string }) => first?.input?.start === r.start && first?.input?.end === r.end;
    const toolOk = first?.toolName === c.tool;
    const datesOk = sameDates(c.dates);
    const datesAlt = !datesOk && c.alsoOk !== undefined && sameDates(c.alsoOk);
    const oneCall = calls.length === 1;
    const chosen = { start: first?.input?.start ?? "", end: first?.input?.end ?? "" };
    const dataOk =
      datesOk || datesAlt
        ? outputs.length === 1 && JSON.stringify(outputs[0].output?.data) === JSON.stringify(c.expected(chosen))
        : false;
    const pass = toolOk && (datesOk || datesAlt) && oneCall && dataOk;
    if (!pass) failed++;

    lines.push(
      `### "${c.question}" ${pass ? "PASS" : "FAIL"}`,
      `- Expected: \`${c.tool}("${c.dates.start}", "${c.dates.end}")\`${c.alsoOk ? ` (also fine: ${c.alsoOk.start} to ${c.alsoOk.end})` : ""}`,
      `- Model chose: \`${got}\`; tool calls: ${calls.length}${datesAlt ? " (valid alternative range)" : ""}`,
      `- Tool data matches the metric function: ${dataOk ? "yes" : "NO"}`,
      ...(streamError ? [`- Stream error: ${streamError}`] : []),
      `- Answer: ${answer || "(no text)"}`,
      "",
    );
  }
  lines.push(failed === 0 ? "All four checks passed." : `${failed} of ${CASES.length} checks FAILED. Try another free model that supports tool calling.`);

  return { block: lines.join("\n"), failed };
}

async function main() {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const modelId = process.env.OPENROUTER_MODEL;
  if (!apiKey || !modelId) {
    console.error("Set OPENROUTER_API_KEY and OPENROUTER_MODEL in .env.local first (see README setup).");
    process.exit(1);
  }
  const model = createOpenRouter({ apiKey })(modelId, { parallelToolCalls: false });
  const { block, failed } = await runChecks(model, modelId);
  console.log(block);

  if (process.argv.includes("--write-readme")) {
    const readme = fs.readFileSync("README.md", "utf8");
    const re = /<!-- MODEL-RUN:START -->[\s\S]*<!-- MODEL-RUN:END -->/;
    if (!re.test(readme)) throw new Error("README markers not found");
    fs.writeFileSync(
      "README.md",
      readme.replace(re, () => `<!-- MODEL-RUN:START -->\n${block}\n<!-- MODEL-RUN:END -->`),
    );
    console.log("\nREADME.md updated.");
  }
  process.exit(failed === 0 ? 0 : 1);
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : "verify failed");
    process.exit(1);
  });
}
