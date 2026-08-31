/**
 * The only place the Anthropic SDK is imported (PRD §4, §12).
 *
 * Server-only by construction: this module reads ANTHROPIC_API_KEY, and any
 * client component that imported it would fail the build — which is the guard
 * we want.
 */
import Anthropic from '@anthropic-ai/sdk';
import type { PromptParts } from './prompt';

let cached: Anthropic | null = null;

function client(): Anthropic {
  if (!cached) cached = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return cached;
}

export interface CompletionResult {
  text: string;
  tokensIn: number;
  tokensOut: number;
}

export async function complete(
  model: string,
  prompt: PromptParts,
  maxTokens = 700,
): Promise<CompletionResult> {
  const response = await client().messages.create({
    model,
    max_tokens: maxTokens,
    system: prompt.system,
    messages: [{ role: 'user', content: prompt.user }],
  });

  const text = response.content
    .filter((block): block is Anthropic.TextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('')
    .trim();

  return {
    text,
    tokensIn: response.usage.input_tokens,
    tokensOut: response.usage.output_tokens,
  };
}

/** Streams the response, yielding text deltas as they arrive (§F7). */
export async function* stream(
  model: string,
  prompt: PromptParts,
  maxTokens = 700,
): AsyncGenerator<string, CompletionResult> {
  const streamed = client().messages.stream({
    model,
    max_tokens: maxTokens,
    system: prompt.system,
    messages: [{ role: 'user', content: prompt.user }],
  });

  for await (const event of streamed) {
    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
      yield event.delta.text;
    }
  }

  const final = await streamed.finalMessage();
  const text = final.content
    .filter((block): block is Anthropic.TextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('')
    .trim();

  return { text, tokensIn: final.usage.input_tokens, tokensOut: final.usage.output_tokens };
}
