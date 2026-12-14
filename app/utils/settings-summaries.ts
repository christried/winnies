import type { DiscordSummaryRow } from "./discord-settings";
import type { Translate } from "./translate";
import type { WinnieSettings } from "./winnie-settings";
import { lossesTracked } from "../../shared/utils/gauntlet";

// What a folded group of the Winnie settings says of itself (#797): one line per group, beside its heading, in the
// Winnie settings dialog and in Create Winnie alike.

/**
 * The Game Mode's line: Standard, or the Gauntlet with its Lives and whether they are Per Challenge.
 * @param settings the settings as they stand
 * @param t the reader's translate function
 * @returns the line
 */
export function gameModeSummaryWords(settings: WinnieSettings, t: Translate): string {
  if (settings.gameMode === "standard")
    return t("workspace.winnieSettings.gameMode.standard.name");
  return settings.livesPerChallenge
    ? t("workspace.winnieSettings.summary.gauntletPerChallenge", { lives: settings.lives }, settings.lives)
    : t("workspace.winnieSettings.summary.gauntlet", { lives: settings.lives }, settings.lives);
}

/**
 * The Losses' line: On or Off, as Track losses shows it (a Gauntlet always counts them).
 * @param settings the settings as they stand
 * @param t the reader's translate function
 * @returns the line
 */
export function lossesSummaryWords(settings: WinnieSettings, t: Translate): string {
  return t(lossesTracked(settings)
    ? "workspace.winnieSettings.on"
    : "workspace.winnieSettings.off");
}

/**
 * The Players' line: Off, On, or On with the team's size once it has anyone.
 * @param settings the settings as they stand
 * @param players how many Players the team has; none in Create Winnie
 * @param t the reader's translate function
 * @returns the line
 */
export function playersSummaryWords(settings: WinnieSettings, players: number, t: Translate): string {
  if (!settings.playersOn)
    return t("workspace.winnieSettings.off");
  return players > 0
    ? t("workspace.winnieSettings.summary.players", { count: players }, players)
    : t("workspace.winnieSettings.on");
}

/** What decides which of Discord's switches can post. */
export interface DiscordSummaryFacts {
  /** Whether the Winnie tracks Losses: only then does the Loss switch count. */
  trackLosses: boolean;
  /** Whether the Winnie is a Gauntlet: only then does the Reset switch count. */
  gauntlet: boolean;
}

/**
 * How many of Discord's switches post: the Loss only while Losses are tracked, the Reset only in a Gauntlet.
 * @param summary the saved webhook's switches, null without one
 * @param facts what decides which switches can post
 * @returns how many of them post
 */
export function discordOnCount(summary: DiscordSummaryRow | null, facts: DiscordSummaryFacts): number {
  return Number(summary?.notifyWon ?? false)
    + Number(summary?.notifyComplete ?? false)
    + Number(facts.trackLosses && (summary?.notifyLoss ?? false))
    + Number(summary?.notifyGiveUp ?? false)
    + Number(facts.gauntlet && (summary?.notifyReset ?? false));
}

/**
 * The Discord notifications' line: Not set up, Failing while posting is paused, else how many switches post.
 * @param summary the saved webhook's switches, null without one
 * @param facts what decides which switches can post
 * @param t the reader's translate function
 * @returns the line
 */
export function discordSummaryWords(summary: DiscordSummaryRow | null, facts: DiscordSummaryFacts, t: Translate): string {
  if (!summary)
    return t("workspace.winnieSettings.discord.notSetUp");
  if (summary.pausedAt)
    return t("workspace.winnieSettings.discord.failing");
  const count = discordOnCount(summary, facts);
  return t("workspace.winnieSettings.summary.discord", { count }, count);
}
