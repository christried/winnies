import type { WinnieState } from "../../shared/utils/winnie-state";
import type { PollConnection } from "./shared-poll";
import type { Translate } from "./translate";

// What the Workspace's one polite live region says about the Winnie (spec #406 § Announcements). The wording is the
// maintainer's (#412): the Winnie's name is not in it.

/**
 * The sentence for a change of the Winnie state that starts, pauses, completes, gives up or picks up the Winnie.
 * @param t the Owner's translate function
 * @param from the Winnie state before
 * @param to the Winnie state after
 * @returns "Winnie started." when it starts running, "Winnie paused." when a Running Winnie stops without completing
 * (Paused, or Not started when it ran for less than a second), "Complete. Every Challenge Won!" (the maintainer's wording,
 * #424) when it becomes Complete, "Winnie given up." and "Winnie picked up again." (spec #165), else null:
 * the Pause an un-win of a Complete Winnie leaves is not a pause
 */
export function winnieStateSentence(t: Translate, from: WinnieState, to: WinnieState): string | null {
  if (to === "complete") {
    return from === "complete"
      ? null
      : t("workspace.live.complete");
  }
  if (to === "given-up") {
    return from === "given-up"
      ? null
      : t("workspace.live.givenUp");
  }
  if (from === "given-up" && to === "paused")
    return t("workspace.live.pickedUp");
  if (to === "running" && (from === "not-started" || from === "paused"))
    return t("workspace.live.started");
  if (from === "running" && (to === "paused" || to === "not-started"))
    return t("workspace.live.paused");
  return null;
}

/**
 * The sentence for a Player the Owner has put on a Challenge or back on the Bench (#683, spec #481 story 34).
 * @param t the Owner's translate function
 * @param name the Player's name
 * @param game the game of the Challenge they are on now, or null for the Bench
 * @returns "Lars is on Elden Ring." or "Lars is back on the Bench."
 */
export function placeSentence(t: Translate, name: string, game: string | null): string {
  return game === null
    ? t("workspace.live.playerBenched", { name })
    : t("workspace.live.playerOn", { name, game });
}

/**
 * The sentence for a Player taken off one Challenge while they stay on another (#684, "several at once").
 * @param t the Owner's translate function
 * @param name the Player's name, as the Owner typed it
 * @param game the game of the Challenge they left
 * @returns "Lars is off Elden Ring."
 */
export function offSentence(t: Translate, name: string, game: string): string {
  return t("workspace.live.playerOff", { name, game });
}

/**
 * The sentence for All put on a Challenge or taken off (#684).
 * @param t the Owner's translate function
 * @param game the Challenge's game, or null for every Challenge (the Bench)
 * @param on whether All was put on it
 * @returns "All Players are on Elden Ring.", "All Players are off Elden Ring." or "All Players are off every Challenge."
 */
export function allPlaceSentence(t: Translate, game: string | null, on: boolean): string {
  if (game === null)
    return t("workspace.live.allOffEverywhere");
  return on
    ? t("workspace.live.allOn", { game })
    : t("workspace.live.allOff", { game });
}

/**
 * The sentence for a Challenge that has just been Won (#420), with the progress the summary shows after it.
 * @param t the Owner's translate function
 * @param game the Won Challenge's game
 * @param won how many Challenges of the Winnie are Won, this one included
 * @param total how many Challenges the Winnie has
 * @returns "{game} Won. {won} / {total} won.", or null for the Won that completes the Winnie: the Complete sentence
 * speaks for it in the same live region (#424)
 */
export function wonSentence(t: Translate, game: string, won: number, total: number): string | null {
  if (won >= total)
    return null;
  return t("workspace.live.won", { game, won, total });
}

/**
 * The sentence for a change of the Shared View's connection (#441, #173): its one polite live region says when the
 * data stopped and when it resumed, never the seconds since the last update.
 * @param t the Viewer's translate function
 * @param from the poll's connection before
 * @param to the poll's connection after
 * @returns "Reconnecting…" when a live page loses its connection, "Back live." when a Reconnecting one answers again,
 * else null: Gone has a page of its own
 */
export function connectionSentence(t: Translate, from: PollConnection, to: PollConnection): string | null {
  if (from === "live" && to === "reconnecting")
    return t("shared.connection.reconnecting");
  if (from === "reconnecting" && to === "live")
    return t("shared.connection.backLiveSentence");
  return null;
}

/** What a new snapshot of a Share Link brings that the Shared View's live region speaks about. */
export interface SharedNews {
  /** The Winnie state in the snapshot before */
  from: WinnieState;
  /** The Winnie state in the snapshot now */
  to: WinnieState;
  /** The games of the Challenges that became Won, in Workspace order (`compareSnapshots`'s `wons`) */
  wonGames: readonly string[];
  /** How many Challenges are Won now */
  won: number;
  /** How many Challenges the Winnie has now */
  total: number;
  /** The Briefing changed, came or went (#766) */
  briefing?: boolean;
}

/**
 * What the Shared View's one polite live region says about a new snapshot (spec #432, stories 67 and 68; #439, #440):
 * a Won with the progress and Complete, nothing else. A snapshot speaks once, so several Wons share the progress, and
 * the Won that completes the Winnie is said before Complete's sentence in place of the progress: a Viewer did not make
 * the Won and hears which game it was. Counts, Started, Paused and an un-win say nothing; a later Complete after an
 * un-win is said like the first.
 * @param t the Viewer's translate function
 * @param news the Wons and the Winnie state the snapshot brings
 * @returns "{game} won. {won} of {total}.", with every Won of the snapshot; "{game} won. Complete. Every Challenge
 * Won!" when it completes the Winnie, the Complete sentence alone when it becomes Complete with no Won; "The Winnie was
 * given up." and "The Winnie was picked up again and is paused." (spec #165, #723), one sentence each; each of them,
 * or alone, followed by "The Briefing was updated." when the Briefing changed, came or went (#766); else null
 */
export function sharedSentence(t: Translate, news: SharedNews): string | null {
  const sentences = [
    stateSentence(t, news),
    news.briefing
      ? t("shared.live.briefing")
      : null,
  ].filter(sentence => sentence !== null);
  return sentences.length
    ? sentences.join(" ")
    : null;
}

/**
 * What `sharedSentence` says about the Winnie state and the Wons.
 * @param t the Viewer's translate function
 * @param news the Wons and the Winnie state the snapshot brings
 * @returns the sentence, or null
 */
function stateSentence(t: Translate, news: SharedNews): string | null {
  if (news.to === "given-up" && news.from !== "given-up")
    return t("shared.live.givenUp");
  if (news.from === "given-up" && news.to !== "given-up")
    return t("shared.live.pickedUp");
  const wons = news.wonGames.map(game => t("shared.live.won", { game }));
  if (news.to === "complete" && news.from !== "complete") {
    return [
      ...wons,
      t("shared.live.complete"),
    ].join(" ");
  }
  if (!wons.length)
    return null;
  return [
    ...wons,
    t("shared.live.progress", { won: news.won, total: news.total }),
  ].join(" ");
}
