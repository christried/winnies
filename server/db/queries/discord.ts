import type { DiscordWebhook } from "../../../shared/utils/discord-webhook";
import type { PlayedBy } from "../../../shared/utils/discord-posts";
import type { DISCORD_SUMMARY_COLUMNS, DiscordSummary } from "../schema";
import type { DiscordDelivery } from "../schema/discord";
import type { Tx } from "./quota";
import { and, asc, count, eq, sql } from "drizzle-orm";
import { db } from "..";
import { DISCORD_PAUSE_AFTER } from "../../../shared/constants";
import env from "../../utils/env";
import { openWebhook, sealWebhook, webhookKey } from "../../utils/webhook-cipher";
import { assignment, challenge, player, winner, winnie, winnieDiscord } from "../schema";
import { TEAM_ORDER } from "./players";

// The Discord notifications of a Winnie (#623, spec #603): its webhook, kept only sealed, and its five switches. Every
// write answers with the summary the Owner may read (`DISCORD_SUMMARY_COLUMNS`), never with the webhook.

/** The five switches: what posts (#624; the Loss of spec #629; the give up of spec #165; the Reset of spec #698). */
export interface DiscordSwitches {
  notifyWon: boolean;
  notifyComplete: boolean;
  notifyLoss: boolean;
  notifyGiveUp: boolean;
  notifyReset: boolean;
}

const key = webhookKey(env.DISCORD_WEBHOOK_KEY);

const SUMMARY = {
  webhookLastFour: winnieDiscord.webhookLastFour,
  notifyWon: winnieDiscord.notifyWon,
  notifyComplete: winnieDiscord.notifyComplete,
  notifyLoss: winnieDiscord.notifyLoss,
  notifyGiveUp: winnieDiscord.notifyGiveUp,
  notifyReset: winnieDiscord.notifyReset,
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
 * Sets any of the switches of a Winnie's saved webhook.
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

/** A Winnie's webhook as the Discord module uses it: for posting only, never for an answer or a log. */
export interface OpenedDiscordWebhook {
  /** The webhook's address, or null when it no longer opens (DISCORD_WEBHOOK_KEY changed since it was saved). */
  url: string | null;
  /** The sealed webhook as read: a delivery is recorded on it only, never on one saved meanwhile. */
  sealed: string;
  notifyWon: boolean;
  notifyComplete: boolean;
  notifyLoss: boolean;
  notifyGiveUp: boolean;
  notifyReset: boolean;
  /** Whether posting is paused (#624): the test message still posts, the posts of a Won, a Complete, a Loss, a give up or a Reset do not. */
  paused: boolean;
  /** The Winnie's name, which the test message says (#633). */
  winnieName: string;
}

/**
 * Reads and opens a Winnie's webhook, with its switches and whether it is paused: the one read of the sealed webhook.
 * @param winnieId the id of the Winnie whose notifications they are
 * @returns null when no webhook is saved
 */
export async function openDiscordWebhook(winnieId: string): Promise<OpenedDiscordWebhook | null> {
  const [row] = await db.select({
    sealed: winnieDiscord.webhookSealed,
    notifyWon: winnieDiscord.notifyWon,
    notifyComplete: winnieDiscord.notifyComplete,
    notifyLoss: winnieDiscord.notifyLoss,
    notifyGiveUp: winnieDiscord.notifyGiveUp,
    notifyReset: winnieDiscord.notifyReset,
    pausedAt: winnieDiscord.pausedAt,
    winnieName: winnie.name,
  })
    .from(winnieDiscord)
    .innerJoin(winnie, eq(winnie.id, winnieDiscord.winnieId))
    .where(eq(winnieDiscord.winnieId, winnieId));
  if (!row)
    return null;
  const { pausedAt, ...webhook } = row;
  return {
    ...webhook,
    url: openSealed(row.sealed, winnieId),
    paused: pausedAt !== null,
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

/**
 * Where a Winnie's posts go (#624), unless nothing may post: no webhook, or one that is paused.
 * @param winnieId the id of the Winnie whose notifications they are
 * @returns the webhook and its switches, or null when nothing posts
 */
export async function findDiscordPostTarget(winnieId: string): Promise<OpenedDiscordWebhook | null> {
  const webhook = await openDiscordWebhook(winnieId);
  return webhook && !webhook.paused
    ? webhook
    : null;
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
  /** Whether it has Players on: off, no post says who played (spec #481). */
  playersOn: boolean;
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
    playersOn: winnie.playersOn,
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
 * Reads what a post names of its Challenge, as it stands after the write.
 * @param challengeId the Challenge a write won, or lost
 * @param won whether it must be Won, as for a Won's post; a Loss's post reads it either way
 * @returns its game, Win Condition and Challenge Timer, or undefined when it is gone or, for a Won, no longer Won
 */
export async function findDiscordPostChallenge(challengeId: string, won = true) {
  const [found] = await db.select({
    game: challenge.game,
    spec: challenge.spec,
    accumulatedSeconds: challenge.accumulatedSeconds,
    runningSince: challenge.runningSince,
  })
    .from(challenge)
    .where(won
      ? and(eq(challenge.id, challengeId), eq(challenge.status, "won"))
      : eq(challenge.id, challengeId));
  return found;
}

/**
 * Who won a Challenge, for its Won's post (spec #481, #686): its record of winners, which the Won wrote before it took
 * them off the Challenge, so it is read after the Won has committed.
 * @param challengeId the Won Challenge
 * @returns "all" when it had All, else the names as they were at the Won, in the chips' order
 */
export async function findDiscordPostWinners(challengeId: string): Promise<PlayedBy> {
  const rows = await db.select({ name: winner.name, viaAll: winner.viaAll })
    .from(winner)
    .where(eq(winner.challengeId, challengeId))
    .orderBy(asc(winner.position));
  return rows.some(row => row.viaAll)
    ? "all"
    : rows.map(row => row.name);
}

/**
 * Who plays a Challenge now, for its Loss's post (spec #481, #686): a Loss takes nobody off it.
 * @param challengeId the Challenge that was lost
 * @returns "all" when it has All, else its Players' names in the chips' order
 */
export async function findDiscordPostPlayers(challengeId: string): Promise<PlayedBy> {
  const [played] = await db.select({ allPlayers: challenge.allPlayers })
    .from(challenge)
    .where(eq(challenge.id, challengeId));
  if (played?.allPlayers)
    return "all";
  const rows = await db.select({ name: player.name })
    .from(assignment)
    .innerJoin(player, eq(assignment.playerId, player.id))
    .where(eq(assignment.challengeId, challengeId))
    .orderBy(asc(assignment.assignedAt), asc(assignment.playerId));
  return rows.map(row => row.name);
}

/**
 * Every Player a Winnie has, for the Celebration (spec #481, #686).
 * @param winnieId the Winnie that is Complete
 * @returns the names in the team's order
 */
export async function findDiscordPostTeam(winnieId: string): Promise<PlayedBy> {
  const rows = await db.select({ name: player.name })
    .from(player)
    .where(eq(player.winnieId, winnieId))
    .orderBy(...TEAM_ORDER);
  return rows.map(row => row.name);
}
