import type { DiscordWebhook } from "../../../shared/utils/discord-webhook";
import type { DiscordDelivery } from "../../utils/discord";
import type { DISCORD_SUMMARY_COLUMNS, DiscordSummary } from "../schema";
import type { Tx } from "./quota";
import { and, count, eq, isNull, sql } from "drizzle-orm";
import { db } from "..";
import { DISCORD_PAUSE_AFTER } from "../../../shared/constants";
import env from "../../utils/env";
import { openWebhook, sealWebhook, webhookKey } from "../../utils/webhook-cipher";
import { challenge, winnie, winnieDiscord } from "../schema";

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
  lastAnswer: winnieDiscord.lastAnswer,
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
  return {
    url: openSealed(row.sealed, winnieId),
  };
}

/**
 * Opens a sealed webhook.
 * @param sealed the webhook as stored
 * @param winnieId the Winnie it was sealed for
 * @returns its address, or null when it no longer opens (DISCORD_WEBHOOK_KEY changed since it was saved)
 */
function openSealed(sealed: string, winnieId: string): string | null {
  try {
    return openWebhook(sealed, winnieId, key);
  }
  catch {
    return null;
  }
}

/** Where a Winnie's posts go and which of them post (#624): for the Discord module only, never for an answer or a log. */
export interface DiscordPostTarget {
  /** The webhook's address, or null when it no longer opens (DISCORD_WEBHOOK_KEY changed since it was saved). */
  url: string | null;
  /** The sealed webhook as read: a delivery is recorded on it only, never on one saved meanwhile. */
  sealed: string;
  notifyWon: boolean;
  notifyComplete: boolean;
}

/**
 * Reads where a Winnie's posts go, unless nothing may post: no webhook, or one that is paused.
 * @param winnieId the id of the Winnie whose notifications they are
 * @returns the webhook and its switches, or null when nothing posts
 */
export async function findDiscordPostTarget(winnieId: string): Promise<DiscordPostTarget | null> {
  const [row] = await db.select({
    sealed: winnieDiscord.webhookSealed,
    notifyWon: winnieDiscord.notifyWon,
    notifyComplete: winnieDiscord.notifyComplete,
  })
    .from(winnieDiscord)
    .where(and(eq(winnieDiscord.winnieId, winnieId), isNull(winnieDiscord.pausedAt)));
  if (!row)
    return null;
  return {
    ...row,
    url: openSealed(row.sealed, winnieId),
  };
}

/**
 * Records what Discord answered a post (#624, spec #603): a post it took sets the failures in a row back to 0; one it
 * refused or left unanswered counts one more and keeps its answer, and the tenth in a row pauses the webhook. Only on
 * the webhook the post went to: a webhook saved or removed meanwhile is left as it is.
 * @param winnieId the id of the Winnie whose notifications they are
 * @param sealed the sealed webhook the post went to, as `findDiscordPostTarget` read it
 * @param delivery whether Discord took the post, and if not, what it answered
 * @returns whether the webhook is paused after it
 */
export async function recordDiscordDelivery(winnieId: string, sealed: string, delivery: DiscordDelivery): Promise<boolean> {
  const where = and(eq(winnieDiscord.winnieId, winnieId), eq(winnieDiscord.webhookSealed, sealed));
  if (delivery.delivered) {
    await db.update(winnieDiscord).set({ failuresInARow: 0, lastAnswer: null }).where(where);
    return false;
  }
  // In an UPDATE, the SET expressions read the row as it was: this failure is the stored count plus one
  const [row] = await db.update(winnieDiscord)
    .set({
      failuresInARow: sql`${winnieDiscord.failuresInARow} + 1`,
      lastAnswer: delivery.answer,
      pausedAt: sql`case when ${winnieDiscord.failuresInARow} + 1 >= ${DISCORD_PAUSE_AFTER}::int then coalesce(${winnieDiscord.pausedAt}, now()) else ${winnieDiscord.pausedAt} end`,
    })
    .where(where)
    .returning({ pausedAt: winnieDiscord.pausedAt });
  return row?.pausedAt != null;
}

/** What a post reads of its Winnie (#624): its name, its Share Link's code, its Total Timer and its Challenges' tally. */
export interface DiscordPostWinnie {
  name: string;
  shareCode: string;
  totalAccumulatedSeconds: number;
  totalRunningSince: Date | null;
  /** How many of its Challenges are Won. */
  won: number;
  /** How many Challenges it has. */
  total: number;
}

/**
 * Reads what a post names of its Winnie, as it stands after the write.
 * @param winnieId the Winnie a write touched
 * @returns the Winnie, or undefined when it is gone
 */
export async function findDiscordPostWinnie(winnieId: string): Promise<DiscordPostWinnie | undefined> {
  const [found] = await db.select({
    name: winnie.name,
    shareCode: winnie.shareCode,
    totalAccumulatedSeconds: winnie.totalAccumulatedSeconds,
    totalRunningSince: winnie.totalRunningSince,
  })
    .from(winnie)
    .where(eq(winnie.id, winnieId));
  if (!found)
    return undefined;
  const [tally] = await db.select({
    total: count(),
    won: count(sql`case when ${challenge.status} = 'won' then 1 end`),
  })
    .from(challenge)
    .where(eq(challenge.winnieId, winnieId));
  return {
    ...found,
    won: tally?.won ?? 0,
    total: tally?.total ?? 0,
  };
}

/**
 * Reads what a Won's post names of its Challenge, as it stands after the write.
 * @param challengeId the Challenge a write won
 * @returns its game, Win Condition and Challenge Timer, or undefined when it is gone or no longer Won
 */
export async function findDiscordPostChallenge(challengeId: string) {
  const [found] = await db.select({
    game: challenge.game,
    spec: challenge.spec,
    accumulatedSeconds: challenge.accumulatedSeconds,
    runningSince: challenge.runningSince,
  })
    .from(challenge)
    .where(and(eq(challenge.id, challengeId), eq(challenge.status, "won")));
  return found;
}
