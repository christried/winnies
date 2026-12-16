import type { WinniesMotion } from "./motion/types";

/** The recipes C02 calls here; a test passes a spy for them. */
export type CompleteBurstMotion = Pick<WinniesMotion, "unfurl" | "doneRise" | "rain" | "wait" | "on" | "T">;

/** What the Complete moment moves on the Workspace. */
export interface CompleteBurstParts {
  /** The Complete area (`WinnieCompleteArea`'s `el()`), which unfurls */
  area: HTMLElement | null | undefined;
  /** The summary's part: Winniebert's jump and burst, the progress flash and the Total Timer's jelly */
  celebrate: () => void;
  /** Whether the Winnie that became Complete is still the one shown once the travel is over */
  shown: () => boolean;
  /** The screen is a phone's (#673): the rain is 24 particles, not the desktop's 48 */
  phone?: boolean;
  /** The Look in force is Minimal (spec #653): the `done` card rises, with no rain and no celebration */
  minimal?: boolean;
}

/** C02's rain on a phone (04-motion-and-sound.md, December 2026): a quarter of the desktop's area keeps it readable. */
const PHONE_RAIN = 24;

/**
 * Plays the first Complete of a Winnie as the handoff plays it (C02, WinniesWorkspace.dc.html's `celebrate()`): the
 * Complete area unfurls, the confetti rains across the viewport, and the summary's Winniebert jumps into Party with his
 * burst while the progress flashes and the Total Timer's well jellies. The Won's C01 and the row's travel come first:
 * the prototype waits 1.3 travels after a Won that moved the row, and on the Workspace it always moves, since the area
 * arriving and the add row leaving shift every row. The area is shown from the start, so its unfurl is held at its first
 * frame (folded) until then instead of showing it whole and folding it.
 *
 * In Minimal (04-motion-and-sound.md Part 15, spec #653) the area is the `done` card, which fades in and rises 8px at the
 * same moment; there is no rain, no Winniebert and no summary's part.
 *
 * Under reduced motion every recipe creates nothing, `on("cel")` is false and the wait takes 0 ms: the calm end state
 * (the Butter area, Winniebert in Party with his crown, 100 %) is simply what the page shows.
 * @param m the surface's motion instance
 * @param parts the area, the summary's part and whether the Winnie is still shown
 * @returns once the burst has started
 */
export async function playCompleteBurst(m: CompleteBurstMotion, parts: CompleteBurstParts): Promise<void> {
  const unfurl = parts.minimal
    ? m.doneRise(parts.area)
    : m.unfurl(parts.area);
  unfurl?.pause();
  await m.wait(m.on("cel")
    ? m.T().D.travel * 1.3
    : 0);
  if (!parts.shown()) {
    unfurl?.cancel();
    return;
  }
  unfurl?.play();
  if (parts.minimal)
    return;
  if (parts.phone)
    m.rain("cel", { n: PHONE_RAIN });
  else
    m.rain("cel");
  parts.celebrate();
}
