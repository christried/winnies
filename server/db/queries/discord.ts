import type { DiscordWebhook } from "../../../shared/utils/discord-webhook";
import type { DISCORD_SUMMARY_COLUMNS, DiscordSummary } from "../schema";
import type { Tx } from "./quota";
import { eq } from "drizzle-orm";
import { db } from "..";
import env from "../../utils/env";
import { openWebhook, sealWebhook, webhookKey } from "../../utils/webhook-cipher";
import { winnieDiscord } from "../schema";

// The Discord notifications of a Winnie (#623, spec #603): its webhook, kept only sealed, and its two switches. Every
// write answers with the summary the Owner may read (`DISCORD_SUMMARY_COLUMNS`), never with the webhook.

/** The two switches: what posts (#624). */
export interface DiscordSwitches {
  notifyWon: boolean;
  notifyComplete: boolean;
}

const key = webhookKey(env.DISCORD_WEBHOOK_KEY);

const SUMMARY = {
  webhookLastFour: winnieDiscord.webhookLastFour,
  notifyWon: winnieDiscord.notifyWon,
  notifyComplete: winnieDiscord.notifyComplete,
  pausedAt: winnieDiscord.pausedAt,
} satisfies Record<keyof typeof DISCORD_SUMMARY_COLUMNS, unknown>;

/**
 * Reads what the Owner may see of a Winnie's Discord notifications.
 * @param winnieId the id of the Winnie whose notifications they are
 * @param within the transaction to read in; the database itself unless given
 * @returns the summary, or null when no webhook is saved
 */
export async function findDiscordSummary(winnieId: string, within: Tx | typeof db = db): Promise<DiscordSummary | null> {
  const [row] = await within.select(SUMMARY).from(winnieDiscord).where(eq(winnieDiscord.winnieId, winnieId));
  return row ?? null;
}

/**
 * Saves a webhook for a Winnie, sealed: a first one, or a replacement of the current one, which works until this write.
 * A saved webhook starts posting afresh: its failures, its pause and Discord's last answer go. A replacement keeps the
 * switches unless new ones are given.
 * @param winnieId the id of the Winnie whose notifications they are
 * @param webhook the checked webhook
 * @param switches the switches to store with it, e.g. from the Create Winnie dialog
 * @param within the transaction to write in, e.g. the creation's; the database itself unless given
 * @returns the summary
 */
export async function saveDiscordWebhook(
  winnieId: string,
  webhook: DiscordWebhook,
  switches: Partial<DiscordSwitches> = {},
  within: Tx | typeof db = db,
): Promise<DiscordSummary> {
  const sealed = {
    webhookSealed: sealWebhook(webhook.url, winnieId, key),
    webhookLastFour: webhook.lastFour,
    failuresInARow: 0,
    pausedAt: null,
    lastAnswer: null,
  };
  const [saved] = await within.insert(winnieDiscord)
    .values({
      winnieId,
      ...sealed,
      ...switches,
    })
    .onConflictDoUpdate({
      target: winnieDiscord.winnieId,
      set: {
        ...sealed,
        ...switches,
      },
    })
    .returning(SUMMARY);
  return saved!;
}

/**
 * Removes a Winnie's webhook and its switches: nothing posts from then on.
 * @param winnieId the id of the Winnie whose notifications they are
 */
export async function removeDiscordWebhook(winnieId: string): Promise<void> {
  await db.delete(winnieDiscord).where(eq(winnieDiscord.winnieId, winnieId));
}

/**
 * Sets one or both switches of a Winnie's saved webhook.
 * @param winnieId the id of the Winnie whose notifications they are
 * @param switches only what changes
 * @returns the summary, or null when the Winnie has no webhook
 */
export async function setDiscordSwitches(winnieId: string, switches: Partial<DiscordSwitches>): Promise<DiscordSummary | null> {
  const [updated] = await db.update(winnieDiscord)
    .set(switches)
    .where(eq(winnieDiscord.winnieId, winnieId))
    .returning(SUMMARY);
  return updated ?? null;
}

/**
 * Lets a paused webhook post again, after Discord took a test message: its failures, its pause and Discord's last
 * answer go.
 * @param winnieId the id of the Winnie whose notifications they are
 * @returns the summary, or null when the webhook was removed meanwhile
 */
export async function liftDiscordPause(winnieId: string): Promise<DiscordSummary | null> {
  const [updated] = await db.update(winnieDiscord)
    .set({ failuresInARow: 0, pausedAt: null, lastAnswer: null })
    .where(eq(winnieDiscord.winnieId, winnieId))
    .returning(SUMMARY);
  return updated ?? null;
}

/**
 * Reads a Winnie's webhook to post to it: for the Discord module only, never for an answer or a log.
 * @param winnieId the id of the Winnie whose notifications they are
 * @returns null when no webhook is saved; else its address, which is null when it no longer opens (DISCORD_WEBHOOK_KEY
 *   changed since it was saved)
 */
export async function openDiscordWebhook(winnieId: string): Promise<{ url: string | null } | null> {
  const [row] = await db.select({ sealed: winnieDiscord.webhookSealed })
    .from(winnieDiscord)
    .where(eq(winnieDiscord.winnieId, winnieId));
  if (!row)
    return null;
  try {
    return {
      url: openWebhook(row.sealed, winnieId, key),
    };
  }
  catch {
    return { url: null };
  }
}
