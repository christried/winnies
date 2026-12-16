import type { InjectionKey } from "vue";
import type { FatigueStageName, WinniebertMood } from "../../shared/utils/mood";
import type { TimerClock } from "./timer-clock";
import { FATIGUE_STAGES } from "../../shared/utils/mood";

// Winniebert's body (#409): the handoff's mascot built in layers (05-assets.md § Mascot), as ClayFace.dc.html draws it
// with `shape="mochi"` and `mascot`. The values are ClayFace's: the colours of its fixed body are the
// `--p-winniebert-*` tokens, and the tints at Fumes, Grumpy, Fuming and Party, the shadows and the band's tilt, which
// have no token, are its literals. Glum's cool lilac grey, with its own lip and shadows, is `winniebert-glum.svg`'s
// (05-assets.md § Mascot, spec #763).

/** What Winniebert's face shows: its Mood, or Cheer for a moment after a Won. */
export type WinniebertFace = WinniebertMood | "cheer";

/**
 * What a component test provides to hold a booped Winniebert's Cheer face on a clock of its own (`UiWinniebertButton`), so the
 * moment it ends can be checked without waiting for it. The app provides none: the button falls back to the browser's.
 */
export const cheerClockKey: InjectionKey<Pick<TimerClock, "setTimeout" | "clearTimeout">> = Symbol("cheer-clock");

/** What a press on Winniebert's button does (`boop`). */
export interface BoopOutcome {
  /** Whether the Boop plays: the hop, the confetti and Cheer for a moment */
  plays: boolean;
  /** The face the press leaves him with */
  face: WinniebertFace;
  /** The face he rests in once the Boop is over: the resting Mood */
  after: WinniebertFace;
}

/**
 * The Boop's rule (spec #518): a press on Winniebert's button Boops him in every Mood, shows Cheer for a moment and ends
 * in the resting Mood. While his owner says a moment is playing (a Won's Cheer, the Complete celebration) a press does
 * nothing, so a Boop never cuts one short.
 * @param rest the Mood he rests in between Boops
 * @param state what his owner says
 * @param state.moment whether a moment is playing
 * @returns what the press does
 */
export function boop(rest: WinniebertFace, state: { moment: boolean }): BoopOutcome {
  const plays = !state.moment;
  return {
    plays,
    face: plays
      ? "cheer"
      : rest,
    after: rest,
  };
}

/** Where the headband sits on the body. */
export interface WinniebertBand {
  /** From the body's top, as a CSS length. */
  top: string;
  /** Its tilt, as a CSS angle. */
  rotate: string;
}

/** How Winniebert's body looks for a face at a size. */
export interface WinniebertLook {
  /** The body's height in px: 0.86 of its width. */
  height: number;
  /** The body's fill. */
  background: string;
  /** The lip under the body, its drop shadow and the shade inside it. */
  boxShadow: string;
  /** The Bubblegum headband, worn at the six Fatigue stages; null when it is not worn. */
  band: WinniebertBand | null;
  /** The Butter crown, worn at Party. */
  crown: boolean;
}

const PLAIN = "radial-gradient(circle at 40% 28%,var(--p-winniebert-hi),var(--p-winniebert-mid) 55%,var(--p-winniebert-low))";
const TINTED: Partial<Record<WinniebertFace, string>> = {
  fumes: "radial-gradient(circle at 40% 28%,#FFFFFF,#F4EAF0 55%,#D9C3D0)",
  grumpy: "radial-gradient(circle at 40% 28%,#FFFFFF,#FFE1E6 50%,#FFAEBB)",
  fuming: "radial-gradient(circle at 40% 28%,#FFF4F5,#FFC9D0 45%,#FF8C9C)",
  party: "radial-gradient(circle at 40% 28%,#FFFFFF,#FFF6D6 55%,#FFE08A)",
  glum: "radial-gradient(circle at 40% 28%,#FFFFFF,#EFE8F5 55%,#CFC0DE)",
};

/**
 * The lip, the drop shadow's and the inside shade's colours: Glum's are cool, every other face's pink.
 * @param face the face he shows
 * @returns the three colours, as CSS values
 */
function shades(face: WinniebertFace): { lip: string; drop: string; shade: string } {
  if (face === "glum")
    return { lip: "#DCC3DA", drop: "rgba(120,90,130,.4)", shade: "rgba(140,122,160,.25)" };
  return {
    lip: face === "grumpy" || face === "fuming"
      ? "var(--p-winniebert-lip-angry)"
      : "var(--p-winniebert-lip)",
    drop: "rgba(160,60,110,.45)",
    shade: "rgba(230,120,160,.25)",
  };
}

/** ClayFace draws the mascot's shadows for a body 170px wide and scales them with the size. */
const DRAWN_AT = 170;

const isStage = (face: WinniebertFace): face is FatigueStageName => (FATIGUE_STAGES as readonly string[]).includes(face);

/**
 * How Winniebert's body looks.
 * @param face the Mood it shows, or Cheer
 * @param options how it is drawn
 * @param options.size the body's width in px
 * @param options.headband false to leave the headband off a Fatigue stage, as the 500 page's Sweating; true by default
 * @returns the body's height, fill and shadow, and the accessories it wears
 */
export function winniebertLook(face: WinniebertFace, options: { size: number; headband?: boolean }): WinniebertLook {
  const { size, headband = true } = options;
  const px = (n: number) => `${Math.round(n * size / DRAWN_AT)}px`;
  const { lip, drop, shade } = shades(face);
  return {
    height: Math.round(size * 0.86),
    background: TINTED[face] ?? PLAIN,
    boxShadow: `0 ${px(10)} 0 -${px(3)} ${lip}, 0 ${px(22)} ${px(26)} -${px(12)} ${drop}, inset 0 -${px(10)} ${px(16)} ${shade}`,
    band: headband && isStage(face)
      ? {
          top: face === "fumes"
            ? "26%"
            : "18%",
          rotate: { fumes: "9deg", fuming: "-4deg" }[face as string] ?? "0deg",
        }
      : null,
    crown: face === "party",
  };
}
