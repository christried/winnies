import type { FieldErrorCode } from "./api-error";

// The Discord notifications' webhook (#623, spec #603): which addresses are a Discord webhook, and where the Discord
// module posts. Client and server check an address alike, the client before it sends one, the server before it keeps
// or uses one.

/** Discord's hosts a webhook may be on: the app's two domains and their ptb and canary hosts. */
export const DISCORD_WEBHOOK_HOSTS = [
  "discord.com",
  "ptb.discord.com",
  "canary.discord.com",
  "discordapp.com",
  "ptb.discordapp.com",
  "canary.discordapp.com",
] as const;

/** Why an address is not taken as a webhook: a field code the client words. */
export type DiscordWebhookProblem = Extract<FieldErrorCode, "webhook-required" | "webhook-invite" | "webhook-not-discord" | "webhook-invalid">;

/** A webhook as it is kept: its address and the last four characters, all of it the Owner sees again. */
export interface DiscordWebhook {
  /** The address, trimmed, with the host in lower case. */
  url: string;
  /** The token's last four characters. */
  lastFour: string;
}

// An invite link, with or without the scheme: discord.gg/<code>, or /invite/<code> on Discord's domains.
const INVITE = /^(?:https?:\/\/)?(?:www\.)?(?:discord\.gg\/|discord(?:app)?\.com\/invite\/)/i;
/** The path of a webhook: its id (a snowflake) and its token, the two groups. */
export const DISCORD_WEBHOOK_PATH = /^\/api\/webhooks\/(\d+)\/([\w-]+)$/;

/**
 * Reads an address as a Discord webhook: https on one of `DISCORD_WEBHOOK_HOSTS`, with no port, no user, no query and
 * no fragment, and the path `/api/webhooks/<id>/<token>`.
 * @param value the address as pasted
 * @returns the webhook, or null when the address is none
 */
export function readDiscordWebhook(value: string): DiscordWebhook | null {
  let address: URL;
  try {
    address = new URL(value.trim());
  }
  catch {
    return null;
  }
  const path = DISCORD_WEBHOOK_PATH.exec(address.pathname);
  const onDiscord = (DISCORD_WEBHOOK_HOSTS as readonly string[]).includes(address.hostname);
  if (address.protocol !== "https:" || !onDiscord || address.port || address.username || address.password
    || address.search || address.hash || !path) {
    return null;
  }
  const [, id, token] = path as unknown as [string, string, string];
  return {
    url: `https://${address.hostname}/api/webhooks/${id}/${token}`,
    lastFour: token.slice(-4),
  };
}

/**
 * Whether an address starts as a webhook does: https on one of `DISCORD_WEBHOOK_HOSTS`, with no port and no user, and
 * the path `/api/webhooks/`. What follows may still be broken.
 * @param value the address as pasted
 * @returns true when it starts right
 */
function startsAsWebhook(value: string): boolean {
  try {
    const address = new URL(value.trim());
    return address.protocol === "https:"
      && (DISCORD_WEBHOOK_HOSTS as readonly string[]).includes(address.hostname)
      && !address.port && !address.username && !address.password
      && address.pathname.startsWith("/api/webhooks/");
  }
  catch {
    return false;
  }
}

/**
 * Why an address is not taken as a webhook, if it is not.
 * @param value the address as pasted
 * @returns null for a webhook; else nothing pasted, an invite link, an address that starts as a webhook but whose id,
 * token or end is broken, or any other address
 */
export function discordWebhookProblem(value: string): DiscordWebhookProblem | null {
  if (value.trim() === "")
    return "webhook-required";
  if (INVITE.test(value.trim()))
    return "webhook-invite";
  if (readDiscordWebhook(value))
    return null;
  return startsAsWebhook(value)
    ? "webhook-invalid"
    : "webhook-not-discord";
}

/**
 * Where the Discord module posts a webhook's message. In every shipped build that is the webhook itself, so nothing but
 * Discord's hosts is ever posted to; only the test build has a stand-in, whose origin takes the place of Discord's.
 * @param webhook the address of a checked or stored webhook
 * @param standIn the stand-in's origin: the test build's, undefined in every other
 * @returns the address to post to; throws for an address that is no Discord webhook
 */
export function discordPostAddress(webhook: string, standIn: string | undefined): string {
  const read = readDiscordWebhook(webhook);
  if (!read)
    throw new Error("Not a Discord webhook");
  return standIn
    ? `${standIn}${new URL(read.url).pathname}`
    : read.url;
}
