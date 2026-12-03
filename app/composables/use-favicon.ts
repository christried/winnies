import type { MaybeRefOrGetter } from "vue";
import type { WinnieState } from "../../shared/utils/winnie-state";

// The favicon of a Winnie (#176, #426, handoff 05-assets.md § Favicons). Four Winnie states, and the Running one
// twice: with a ring that fills with the seconds, drawn here as an SVG once per second off the surface clock, hidden
// tab or not, and under Reduce motion as the handoff's static dot. Every other state is a file in public/ with a
// tinted copy in public/staging/.

/** Which icon the browser tab shows. */
export type FaviconState = "not-started" | "running" | "running-reduced" | "paused" | "complete";

/** What the favicon draws. */
export interface FaviconInput {
  state: FaviconState;
  /**
   * The Total Timer's elapsed seconds, whose seconds of the minute fill a Running ring; null keeps the Running icon
   * still (the file, its ring at :45).
   */
  seconds: number | null;
}

/** The icon file of each state, in public/ and in public/staging/. */
export const FAVICON_FILE: Record<FaviconState, string> = {
  "not-started": "favicon.svg",
  "running": "favicon-running.svg",
  "running-reduced": "favicon-reduced-running.svg",
  "paused": "favicon-paused.svg",
  "complete": "favicon-complete.svg",
};

/**
 * Picks the favicon for the selected Winnie.
 * @param state the Winnie state, or null with no Winnie
 * @param reduced whether Reduce motion is on
 * @returns the Winnie state's icon; Running under Reduce motion is the static dot; no Winnie is Not started
 */
export function faviconState(state: WinnieState | null, reduced: boolean): FaviconState {
  if (!state)
    return "not-started";
  if (state === "running" && reduced)
    return "running-reduced";
  return state;
}

// The colours of the drawn ring, as in favicon-running.svg; staging's are the hue-rotated ones of public/staging/.
interface RingPalette {
  disc: string;
  track: string;
  arc: string;
  shade: string;
  letter: string;
}

const PRODUCTION_RING: RingPalette = {
  disc: "#FFF8FB",
  track: "#FFD2E5",
  arc: "#D9478A",
  shade: "#B0175A",
  letter: "#FF6FAE",
};
const STAGING_RING: RingPalette = {
  disc: "#f8fffc",
  track: "#d2ffec",
  arc: "#47d996",
  shade: "#17b06d",
  letter: "#6fffc0",
};
// The folder stage.ts names for staging's icons.
const STAGING_ICON_DIR = "/staging/";

// The Bubblegum "w" of every Winnies favicon, from favicon.svg.
const LETTER_W = "M270 82Q187 82 129 -47Q109 -93 94 -148Q79 -203 68.5 -260Q58 -317 51.5 -369.5Q45 -422 41.5 -462.5Q38 -503 36 -524L200 -562Q212 -335 236.5 -217Q261 -99 274 -99Q281 -99 291.5 -127Q302 -155 315 -201.5Q328 -248 340 -304Q352 -360 361 -417Q349 -490 345 -533L514 -539L514 -527Q514 -486 520 -431Q526 -376 535 -317.5Q544 -259 554.5 -209Q565 -159 575 -128Q585 -97 592 -97Q598 -97 609 -124Q620 -151 633.5 -198Q647 -245 661 -305.5Q675 -366 688 -433.5Q701 -501 709 -568L874 -533Q857 -438 833.5 -344.5Q810 -251 784 -171.5Q758 -92 733 -38Q677 81 594 81Q567 81 532.5 64.5Q498 48 469 -4Q459 -23 449 -50Q439 -77 430 -110Q418 -73 406 -44Q353 82 270 82Z";
const LETTER_SCALE = "scale(0.022002200220022004)";
const RING_RADIUS = 13.5;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

function runningSvg(seconds: number, ring: RingPalette): string {
  // 60 steps: the seconds of the minute. At :00 the arc is empty; a zero-length round-capped dash would still draw a dot.
  const step = Math.max(0, Math.floor(seconds)) % 60;
  const arc = step === 0
    ? ""
    : `<circle cx="16" cy="16" r="${RING_RADIUS}" fill="none" stroke="${ring.arc}" stroke-width="3" stroke-linecap="round" stroke-dasharray="${(RING_LENGTH * step / 60).toFixed(2)} ${RING_LENGTH.toFixed(2)}" transform="rotate(-90 16 16)"></circle>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32"><title>winnies · running</title>`
    + `<circle cx="16" cy="16" r="15" fill="${ring.disc}"></circle>`
    + `<circle cx="16" cy="16" r="${RING_RADIUS}" fill="none" stroke="${ring.track}" stroke-width="3"></circle>${arc}`
    + `<g transform="rotate(-5 16 16)">`
    + `<path d="${LETTER_W}" transform="translate(6 25) ${LETTER_SCALE}" fill="${ring.shade}"></path>`
    + `<path d="${LETTER_W}" transform="translate(6 23) ${LETTER_SCALE}" fill="${ring.letter}"></path>`
    + `</g></svg>`;
}

/**
 * Where the favicon comes from.
 * @param input the icon and the Total Timer's seconds
 * @param iconDir the build's icon folder (`brand.iconDir`): "/" or "/staging/"
 * @returns a ticking Running ring as an SVG data URL, every other icon as its file in `iconDir`
 */
export function faviconHref(input: FaviconInput, iconDir: string): string {
  if (input.state !== "running" || input.seconds === null)
    return `${iconDir}${FAVICON_FILE[input.state]}`;

  const ring = iconDir === STAGING_ICON_DIR
    ? STAGING_RING
    : PRODUCTION_RING;
  return `data:image/svg+xml,${encodeURIComponent(runningSvg(input.seconds, ring))}`;
}

/**
 * Points the favicon at the icon of the given state, from the folder the build names (stage.ts).
 * @param input the icon and the Total Timer's seconds; read again on every change, so a ticking clock redraws the ring
 */
export function useFavicon(input: MaybeRefOrGetter<FaviconInput>) {
  const { brand } = useAppConfig();
  useHead({
    link: [
      {
        key: "favicon",
        rel: "icon",
        type: "image/svg+xml",
        href: computed(() => faviconHref(toValue(input), brand.iconDir)),
      },
    ],
  });
}
