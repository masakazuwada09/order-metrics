import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { handleChat } from "@/lib/chat";

export async function POST(req: Request) {
  // Server-only. Never log or return these values.
  const apiKey = process.env.OPENROUTER_API_KEY;
  const modelId = process.env.OPENROUTER_MODEL;
  if (!apiKey || !modelId) {
    return Response.json(
      { error: "Server is missing OPENROUTER_API_KEY or OPENROUTER_MODEL. See the README setup." },
      { status: 500 },
    );
  }
  const openrouter = createOpenRouter({ apiKey });
  // parallelToolCalls: false asks the model for one tool call at a time.
  return handleChat(req, openrouter(modelId, { parallelToolCalls: false }));
}
