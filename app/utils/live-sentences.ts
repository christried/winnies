import type { WinnieState } from "../../shared/utils/winnie-state";
import type { PollConnection } from "./shared-poll";

// What the Workspace's one polite live region says about the Winnie (spec #406 § Announcements). The wording is the
// maintainer's (#412): the Winnie's name is not in it.

/** What the live region says when the Winnie becomes Complete (the maintainer's wording, #424). */
export const COMPLETE_SENTENCE = "Complete. Every Challenge Won!";

/**
 * The sentence for a change of the Winnie state that starts, pauses or completes the Winnie.
 * @param from the Winnie state before
 * @param to the Winnie state after
 * @returns "Winnie started." when it starts running, "Winnie paused." when a Running Winnie stops without completing
 * (Paused, or Not started when it ran for less than a second), `COMPLETE_SENTENCE` when it becomes Complete, else null:
 * the Pause an un-win of a Complete Winnie leaves is not a pause
 */
export function winnieStateSentence(from: WinnieState, to: WinnieState): string | null {
  if (to === "complete") {
    return from === "complete"
      ? null
      : COMPLETE_SENTENCE;
  }
  if (to === "running" && (from === "not-started" || from === "paused"))
    return "Winnie started.";
  if (from === "running" && (to === "paused" || to === "not-started"))
    return "Winnie paused.";
  return null;
}

/**
 * The sentence for a Challenge that has just been Won (#420), with the progress the summary shows after it.
 * @param game the Won Challenge's game
 * @param won how many Challenges of the Winnie are Won, this one included
 * @param total how many Challenges the Winnie has
 * @returns "{game} Won. {won} / {total} won.", or null for the Won that completes the Winnie: `COMPLETE_SENTENCE`
 * speaks for it in the same live region (#424)
 */
export function wonSentence(game: string, won: number, total: number): string | null {
  if (won >= total)
    return null;
  return `${game} Won. ${won} / ${total} won.`;
}

/**
 * The sentence for a change of the Shared View's connection (#441, #173): its one polite live region says when the
 * data stopped and when it resumed, never the seconds since the last update.
 * @param from the poll's connection before
 * @param to the poll's connection after
 * @returns "Reconnecting…" when a live page loses its connection, "Back live." when a Reconnecting one answers again,
 * else null: Gone has a page of its own
 */
export function connectionSentence(from: PollConnection, to: PollConnection): string | null {
  if (from === "live" && to === "reconnecting")
    return "Reconnecting…";
  if (from === "reconnecting" && to === "live")
    return "Back live.";
  return null;
}
