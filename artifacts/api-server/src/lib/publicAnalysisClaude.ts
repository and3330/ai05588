import type Anthropic from "@anthropic-ai/sdk";
import { getAnthropicClient, CLAUDE_VISION_MODEL } from "./anthropic-client";

/** Shared provider for the public industry and AI staffing advisors. */
export async function generatePublicAnalysis(
  system: string,
  messages: Anthropic.MessageParam[],
  client = getAnthropicClient(),
): Promise<string> {
  const completion = await client.messages.create({
    model: CLAUDE_VISION_MODEL,
    max_tokens: 8192,
    system,
    messages,
  });
  if (completion.stop_reason === "max_tokens") {
    throw new Error("Claude analysis response was truncated");
  }
  const reply = completion.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("")
    .trim();
  if (!reply) throw new Error("Claude analysis returned no text");
  return reply;
}
