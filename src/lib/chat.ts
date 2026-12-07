import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type LanguageModel,
  type UIMessage,
} from "ai";
import { SYSTEM_PROMPT } from "./system-prompt";
import { createTools } from "./tools";

/**
 * Streaming chat handler. The model is passed in so tests can use a scripted
 * model; the real route passes an OpenRouter model.
 *
 * One tool call per request, enforced three ways:
 *  1. the system prompt says so,
 *  2. step 2 runs with toolChoice "none", so the model can only write its answer,
 *  3. createTools() rejects any second call made in the same request.
 */
export async function handleChat(req: Request, model: LanguageModel): Promise<Response> {
  let messages: UIMessage[];
  try {
    const body = await req.json();
    if (!Array.isArray(body?.messages) || body.messages.length === 0) throw new Error("no messages");
    messages = body.messages;
  } catch {
    return Response.json({ error: "Send a JSON body with a non-empty messages array." }, { status: 400 });
  }

  const result = streamText({
    model,
    instructions: SYSTEM_PROMPT,
    messages: await convertToModelMessages(messages),
    tools: createTools(),
    stopWhen: isStepCount(2), // step 1: call the tool. step 2: answer.
    prepareStep: ({ stepNumber }) => (stepNumber >= 1 ? { toolChoice: "none" } : undefined),
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      // Provider/stream errors can echo request details, so the client only sees
      // this generic line. Tool errors (bad dates, second call) are our own safe
      // messages and pass through as written (redactToolErrors: false).
      onError: () => "The model could not answer. Try again, or switch to another free model.",
      redactToolErrors: false,
    }),
  });
}
