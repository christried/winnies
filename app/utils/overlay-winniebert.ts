import type { WinniebertMood } from "../../shared/utils/mood";
import type { WinniebertFace } from "./winniebert";

// Winniebert on the Overlay (#694, spec #477 stories 26 and 27; frame 29e; `04-motion-and-sound.md` Part 9): small in
// the card's header, in the Winnie's Mood as the Workspace reads it, Cheer for as long as a WON! stamp is on, then his
// Mood again, and Party while the Winnie is Complete. Nothing on the Overlay is touched, so he has no Boop.

/**
 * The face Winniebert shows on the Overlay.
 * @param mood the Winnie's Mood (`winniebertMood`) as the card shows the Winnie: a Won counts once its stamp is on
 * @param stamped whether a WON! stamp is on the card
 * @returns Party while Complete, also under the stamp of the Won that completed it; else Cheer under a stamp; else the Mood
 */
export function overlayWinniebertFace(mood: WinniebertMood, stamped: boolean): WinniebertFace {
  return stamped && mood !== "party"
    ? "cheer"
    : mood;
}
