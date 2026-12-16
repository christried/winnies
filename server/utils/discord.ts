import type { Language } from "../../shared/constants";
import type { DiscordDelivery } from "../db/schema/discord";
import { DEFAULT_LANGUAGE } from "../../shared/constants";
import { discordTestMessage } from "../../shared/utils/discord-posts";
import { discordPostAddress } from "../../shared/utils/discord-webhook";
import { serverWords } from "./server-words";

// The Discord module (#623, spec #603): everything Winnies sends to Discord goes through `postToDiscord`, the test
// message here and the posts of #624. A plain message, mentions always off. It never throws and never names the webhook
// in what it returns or logs: a failure is Discord's answer, or no answer.
//
// It posts to the webhook itself, which `discordPostAddress` holds to Discord's hosts. Only the test build points it
// elsewhere: `tests/support/test-build.ts` has its build replace `import.meta.discordStandIn` with the stand-in's
// origin (`tests/support/discord-stand-in.ts`). Every other build replaces it with undefined (`nuxt.config.ts`), and
// `tests/build/discord-stand-in.test.ts` checks the production build carries no stand-in.

/** How long a post waits for Discord's answer before it counts as no answer. */
export const DISCORD_TIMEOUT_MS = 5_000;

// The longest message of Discord's error body that is kept: a sentence, never a page.
const MAX_ANSWER_MESSAGE = 120;

/**
 * A post that got no answer: none in time, no connection, or a webhook that could not be posted to (one that no longer
 * opens, or an address that is no webhook). Nothing of why is passed on, the address least.
 * @returns not delivered, with neither a status nor a message
 */
export function noDiscordAnswer(): DiscordDelivery {
  return {
    delivered: false,
    answer: { status: null, message: null },
  };
}

/**
 * Reads the `message` of Discord's error body, e.g. `{ "message": "Unknown Webhook", "code": 10015 }`.
 * @param response Discord's answer
 * @returns the message on one line, or null when the body has none
 */
async function answerMessage(response: Response): Promise<string | null> {
  try {
    const body: unknown = JSON.parse(await response.text());
    const message = (body as { message?: unknown } | null)?.message;
    if (typeof message !== "string")
      return null;
    const line = message.replace(/\s+/g, " ").trim().slice(0, MAX_ANSWER_MESSAGE);
    return line || null;
  }
  catch {
    return null;
  }
}

/**
 * The body of a post: a plain message whose mentions are all off (`allowed_mentions` parses nothing), so an `@everyone`
 * or a mention in a name pings no one.
 * @param content the message's text
 * @returns the JSON body Discord takes
 */
export function discordMessage(content: string): { content: string; allowed_mentions: { parse: never[] } } {
  return {
    content,
    allowed_mentions: { parse: [] },
  };
}

/**
 * Posts a plain message to a Discord webhook, with mentions off: an `@everyone` or a mention in the text pings no one.
 * @param webhook the webhook's address, a Discord webhook
 * @param content the message's text
 * @returns delivered when Discord took it; else Discord's answer, or no status when no answer came in time
 */
export async function postToDiscord(webhook: string, content: string): Promise<DiscordDelivery> {
  try {
    const response = await globalThis.fetch(discordPostAddress(webhook, import.meta.discordStandIn), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(discordMessage(content)),
      redirect: "error",
      signal: AbortSignal.timeout(DISCORD_TIMEOUT_MS),
    });
    if (response.ok)
      return { delivered: true };
    return {
      delivered: false,
      answer: { status: response.status, message: await answerMessage(response) },
    };
  }
  catch {
    // No answer in time, no connection, a redirect, or an address that is no webhook
    return noDiscordAnswer();
  }
}

/**
 * Sends the test message: a hello in the Owner's language that names the Winnie, so they see their webhook works.
 * @param webhook the webhook's address
 * @param language the Owner's language, English when they chose none
 * @param winnie the Winnie's name; null while it has none, before the Create Winnie dialog has one
 * @returns whether Discord took it, and if not, what it answered
 */
export function sendDiscordTestMessage(webhook: string, language: Language | null, winnie: string | null): Promise<DiscordDelivery> {
  return postToDiscord(webhook, discordTestMessage(serverWords(language ?? DEFAULT_LANGUAGE), winnie));
}
