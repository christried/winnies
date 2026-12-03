import type { WinnieState } from "../../shared/utils/winnie-state";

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
 * What the Shared View's live region says when a snapshot shows the Winnie become Complete (spec #432, #440): a first
 * Complete or a later one after an un-win. The Shared View says nothing about starting or pausing, so this is the one
 * Winnie-state sentence it has.
 * @param from the Winnie state in the snapshot before
 * @param to the Winnie state in the snapshot now
 * @returns `COMPLETE_SENTENCE` when the Winnie has just become Complete, else null
 */
export function sharedCompleteSentence(from: WinnieState, to: WinnieState): string | null {
  return to === "complete" && from !== "complete"
    ? COMPLETE_SENTENCE
    : null;
}
