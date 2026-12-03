import type { WinniesMotion } from "./motion/types";

/** The recipes C01 calls; a test passes a spy for them. */
export type WonMotion = Pick<WinniesMotion, "won" | "wait" | "on" | "T">;

/**
 * Starts a Won as the handoff plays it (C01): the row's jelly, the Face's pop, the fountain and the cue. The row then
 * travels to the Won Group and lands (R17), which `travelRows` (`utils/row-travel.ts`) plays once the list shows the row
 * Won. So the caller commits the Won when this resolves: the row leaves as the jelly's squash ends. Winniebert's Cheer
 * and the progress bar's move (R29) are the summary's own.
 *
 * Under reduced motion every recipe creates nothing, `on("cel")` is false and the wait takes 0 ms, so the Won is
 * committed at once and no branch is needed here.
 * @param m the surface's motion instance
 * @param mid the row's mid element (the jelly)
 * @param face the row's Face disc (the pop and the fountain)
 * @returns once the jelly's squash has ended
 */
export function playWon(m: WonMotion, mid: HTMLElement | null, face: HTMLElement | null): Promise<void> {
  m.won(mid, face, false);
  return m.wait(m.on("cel")
    ? m.T().D.jelly * 0.9
    : 0);
}
