import type { FaceMood, FatigueStageName, WinniebertMood } from "../../shared/utils/mood";
import type { LoopName } from "./motion/types";
import { FATIGUE_STAGES } from "../../shared/utils/mood";

// The artwork of a Face (#408): the handoff's 14 face layers (05-assets.md § Faces), committed unchanged in
// `app/assets/faces/`. The same layers sit on a Face's disc (`UiFace`) and on Winniebert's body, so both draw them
// through `UiFaceArt`, which reads this module.

/** The handoff's 14 face layers, by file name in `app/assets/faces/`. */
export const FACE_ARTS = [
  "ready",
  "snooze",
  "run-0-fired-up",
  "run-1-locked-in",
  "run-2-sweating",
  "run-3-fumes",
  "run-4-grumpy",
  "run-5-fuming",
  "won-too-easy",
  "won",
  "won-finally",
  "cheer",
  "party",
  "glum",
] as const;

/** One of the handoff's face layers. */
export type FaceArt = typeof FACE_ARTS[number];

/** Every Mood a face layer draws: a Face's, Winniebert's, and Cheer, which Winniebert shows for a moment after a Won. */
export type FaceArtMood = FaceMood | WinniebertMood | "cheer";

const ART_OF: Record<FaceArtMood, FaceArt> = {
  "ready": "ready",
  "snooze": "snooze",
  "fired-up": "run-0-fired-up",
  "locked-in": "run-1-locked-in",
  "sweating": "run-2-sweating",
  "fumes": "run-3-fumes",
  "grumpy": "run-4-grumpy",
  "fuming": "run-5-fuming",
  "too-easy": "won-too-easy",
  "won": "won",
  "finally": "won-finally",
  "cheer": "cheer",
  "party": "party",
  "glum": "glum",
};

/**
 * The face layer that draws a Mood.
 * @param mood a Mood by the glossary's name
 * @returns the handoff's name of its layer
 */
export function faceArtOf(mood: FaceArtMood): FaceArt {
  return ART_OF[mood];
}

/**
 * Where an accent scales or turns from: the face's corner (the SVG's own origin), its own centre or its own top
 * (ClayFace's `transform-box: fill-box`).
 */
export type AccentOrigin = "corner" | "centre" | "top";

/** An accent of a face layer (sweat, vein, steam, zzz, sparkles, Glum's tear): its markup and the A04 loop that moves it. */
export interface FaceAccent {
  /** The accent's element, as in the file. */
  markup: string;
  /** The engine's loop (A04). */
  loop: LoopName;
  /** The loop's offset in ms: ClayFace's `data-ad`, so a second sweat drop does not fall with the first. */
  delay: number;
  /** Where it scales or turns from: the vein and the sparkles round their own centre, Glum's tear from its own top. */
  origin: AccentOrigin;
}

/** A face layer split for drawing: the still features, then the accents that loop. */
export interface FaceArtLayers {
  /** The markup of every element that does not move. */
  features: string;
  /** The accents, in the file's order (always after the features). */
  accents: FaceAccent[];
}

// The handoff marks each accent with a class (the static files); ClayFace.dc.html names the loop that moves it.
// Glum's tear (spec #763) is named by 03-components.md Part 14 and wells on 04's `well` loop.
const ACCENT_LOOP: Record<string, { loop: LoopName; origin: AccentOrigin }> = {
  sweat: { loop: "drip", origin: "corner" },
  vein: { loop: "vein", origin: "centre" },
  steam: { loop: "steam", origin: "corner" },
  zzz: { loop: "zzz", origin: "corner" },
  sparkle: { loop: "twinkle", origin: "centre" },
  tear: { loop: "well", origin: "top" },
};

/** ClayFace's `data-ad` of its second sweat drop: it falls 700 ms ahead of the first. */
const SECOND_DROP_DELAY = -700;

// The files are the bundle: `eager` puts the markup in the JS, so the server's HTML and the client draw the same face
// with no request. Relative, so Nuxt, Vitest and Storybook all expand it. Nothing else imports the folder.
const FILES = import.meta.glob<string>("../assets/faces/*.svg", { query: "?raw", import: "default", eager: true });

const SVG_BODY = /^<svg[^>]*>([\s\S]*)<\/svg>\s*$/;
// A file is a flat list of `<path>` and `<g>` elements; a `<g>` holds only `<text>`. An accent's class is its first
// attribute. `face.test.ts` proves that the split loses nothing of any file.
const ELEMENT = /<(path|g)\b[^>]*>[\s\S]*?<\/\1>/g;
const CLASS = /^<(?:path|g)\sclass="([^"]+)"/;

/**
 * A face layer's markup, split into what stays still and the accents that loop (A04).
 * @param art the handoff's name of the layer
 * @returns the features and the accents, ready for `v-html` inside a `viewBox="0 0 100 100"` `<svg>`
 * @throws {Error} when the layer is not shipped, or holds an accent no loop is known for
 */
export function faceArtLayers(art: FaceArt): FaceArtLayers {
  const body = FILES[`../assets/faces/${art}.svg`]?.match(SVG_BODY)?.[1];
  if (body === undefined)
    throw new Error(`No face layer "${art}": ship it in app/assets/faces/ and list it in FACE_ARTS.`);

  let features = "";
  const accents: FaceAccent[] = [];
  for (const [markup] of body.matchAll(ELEMENT)) {
    const name = markup.match(CLASS)?.[1];
    if (name === undefined) {
      features += markup;
      continue;
    }
    const accent = ACCENT_LOOP[name];
    if (!accent)
      throw new Error(`The face layer "${art}" has an accent "${name}" with no loop.`);
    const before = accents.filter(a => a.loop === accent.loop).length;
    accents.push({
      markup,
      ...accent,
      delay: before === 0
        ? 0
        : SECOND_DROP_DELAY,
    });
  }
  return { features, accents };
}

/**
 * The colours of a Face's disc for a Mood (03-components.md `face-disc`): Sky when Ready, Butter in Snooze, the Fatigue
 * ramp while running, Matcha once Won, Butter for Party, Mist when Glum (Part 14).
 * @param mood the Mood the Face shows, which decides the colours
 * @returns the disc's and its lip's colour, as CSS values
 */
export function faceDiscColours(mood: FaceMood): { disc: string; lip: string } {
  const stage = FATIGUE_STAGES.indexOf(mood as FatigueStageName);
  const [disc, lip] = stage >= 0
    ? [`--fatigue-${stage}`, `--fatigue-lip-${stage}`]
    : {
        "ready": ["--color-ready", "--color-ready-lip"],
        "snooze": ["--color-snooze", "--color-snooze-lip"],
        "too-easy": ["--color-won", "--color-won-lip"],
        "won": ["--color-won", "--color-won-lip"],
        "finally": ["--color-won", "--color-won-lip"],
        "party": ["--color-complete", "--color-complete-lip"],
        "glum": ["--color-glum", "--color-glum-lip"],
      }[mood as Exclude<FaceMood, FatigueStageName>];
  return { disc: `var(${disc})`, lip: `var(${lip})` };
}
