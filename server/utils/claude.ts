import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

// Winnies' one way to Claude (spec #655, #712): sorting Games into Genres through the official SDK. It sends the list of
// Genres, today's of the database (ADR 0014), and the Games' ids and names, nothing else: only Approved Games' names
// leave Winnies.
//
// The key goes only where `baseURL` points: Anthropic's API, set here so no environment variable of the SDK's moves it.
// Only the test build points it elsewhere: `tests/support/test-build.ts` has its build replace
// `import.meta.claudeStandIn` with the stand-in's origin (`tests/support/claude-stand-in.ts`). Every other build replaces
// it with undefined (`nuxt.config.ts`), and `tests/build/claude-stand-in.test.ts` checks the production build carries no
// stand-in.

/** The model that sorts: Haiku, as the task is small and many Games go at once. */
export const CLAUDE_MODEL = "claude-haiku-5-5";

const CLAUDE_API_ORIGIN = "https://api.anthropic.com";

// How long one request may take, and how often a failed one is tried again (the SDK's own backoff): a press waits for
// its slowest request, within the function's time on the host.
const TIMEOUT_MS = 60_000;
const MAX_RETRIES = 1;

// Room for the answer of a full request and the model's thinking at low effort
const MAX_TOKENS = 8_000;

/** A Genre as Claude is told it: its key and the line of what it covers. */
export interface SortingGenre {
  key: string;
  description: string;
}

/**
 * The answer's shape, sent as its JSON schema (structured outputs): each Game's id and zero or more keys of the list.
 * @param keys the list's keys, at least one
 * @returns the schema
 */
function sortingAnswer(keys: readonly [string, ...string[]]) {
  return z.object({
    games: z.array(z.object({
      id: z.string(),
      genres: z.array(z.enum(keys)),
    })),
  });
}

/** Claude's answer, as the schema reads it: how many keys and which ids are for the caller to check. */
export interface SortingAnswer {
  games: { id: string; genres: string[] }[];
}

/**
 * What Claude is told of the task, with the list of Genres to sort into.
 * @param genres the list, in its order
 * @returns the instructions, each Genre with its key and line among them
 */
function systemPrompt(genres: readonly SortingGenre[]): string {
  return [
    "You sort video games into genres for Winnies, an app for tracking gaming challenges.",
    "",
    "The genres, each as its key and what it covers:",
    ...genres.map(genre => `- ${genre.key}: ${genre.description}`),
    "",
    "You are given games as JSON, each with an id and the name players know it by.",
    "For each game, answer the keys of the one to three genres that fit it best, only keys from the list above.",
    "Answer no keys for a game when no genre of the list fits it, or when you do not know the game.",
    "Answer every game once, with its id exactly as given.",
  ].join("\n");
}

/**
 * A client for the Claude API with this key.
 * @param apiKey the server's `ANTHROPIC_API_KEY`
 * @returns the client, for Anthropic's API or, in the test build, the stand-in
 */
export function claudeClient(apiKey: string): Anthropic {
  return new Anthropic({
    apiKey,
    baseURL: import.meta.claudeStandIn ?? CLAUDE_API_ORIGIN,
    timeout: TIMEOUT_MS,
    maxRetries: MAX_RETRIES,
  });
}

/**
 * Asks Claude for the Genres of these Games, in one request at low effort.
 * @param client the client `claudeClient` made
 * @param games each Game's id and name
 * @param genres today's list of Genres (ADR 0014), in its order, at least one
 * @returns the answer, or null when Claude declined or stopped before it was whole
 * @throws {Anthropic.AnthropicError} when the request failed, or the answer was no JSON of the schema
 */
export async function askForGenres(client: Anthropic, games: readonly { id: string; name: string }[], genres: readonly SortingGenre[]): Promise<SortingAnswer | null> {
  const keys = genres.map(genre => genre.key) as [string, ...string[]];
  const message = await client.messages.parse({
    model: CLAUDE_MODEL,
    max_tokens: MAX_TOKENS,
    system: systemPrompt(genres),
    messages: [
      {
        role: "user",
        content: JSON.stringify({ games }),
      },
    ],
    output_config: {
      effort: "low",
      format: zodOutputFormat(sortingAnswer(keys)),
    },
  });
  // A refusal (Haiku has no fallback model) or an answer cut short is no answer
  if (message.stop_reason !== "end_turn")
    return null;
  return message.parsed_output;
}
