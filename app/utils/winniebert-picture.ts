import type { SharedCardFigure } from "../../shared/utils/preview-card";
import { faceArtLayers, faceArtOf } from "./face";

// Winniebert as one SVG picture (#611), for the Preview Card: the card renderer (Takumi) reads no stylesheet and no
// custom property, so the layers `UiWinniebert` builds from classes and tokens are drawn here as shapes with the
// tokens' values written out. The same layers in the same places (`winniebertLook`, ClayFace.dc.html's mochi): the body
// with its lip and drop, the Bubblegum headband with its knot while Locked in, the Butter crown at Party, and the
// Mood's face layer at left 19 %, top 30 %, 62 % of the body's width. Still: no breathe, no beat, no loop of an accent.
// The drawing's units are percent of the body's width; the body is 100 wide and 86 high.

/** The body's height in the drawing's units: 0.86 of its width, as `winniebertLook`. */
const BODY_HEIGHT = 86;

/**
 * The drawing's box around the body, in its units: room above for the crown and below for the lip and the drop.
 * x, y, width, height.
 */
const BOX = {
  x: -6,
  y: -24,
  width: 112,
  height: 132,
} as const;

/**
 * The body's outline: `--radius-mochi` (50% 50% 44% 44% / 62% 62% 38% 38%) on a 100 × 86 box, as a path.
 *
 * @param inset how far the outline is drawn inside the box on every side, for the lip's smaller copy
 * @returns the path's `d`
 */
function mochiPath(inset = 0): string {
  const w = 100 - inset * 2;
  const h = BODY_HEIGHT - inset * 2;
  const top = { rx: w * 0.5, ry: h * 0.62 };
  const bottom = { rx: w * 0.44, ry: h * 0.38 };
  const x = (n: number) => (inset + n).toFixed(2);
  const y = (n: number) => (inset + n).toFixed(2);
  return [
    `M${x(0)} ${y(top.ry)}`,
    `A${top.rx.toFixed(2)} ${top.ry.toFixed(2)} 0 0 1 ${x(top.rx)} ${y(0)}`,
    `A${top.rx.toFixed(2)} ${top.ry.toFixed(2)} 0 0 1 ${x(w)} ${y(top.ry)}`,
    `A${bottom.rx.toFixed(2)} ${bottom.ry.toFixed(2)} 0 0 1 ${x(w - bottom.rx)} ${y(h)}`,
    `L${x(bottom.rx)} ${y(h)}`,
    `A${bottom.rx.toFixed(2)} ${bottom.ry.toFixed(2)} 0 0 1 ${x(0)} ${y(top.ry)}`,
    "Z",
  ].join("");
}

/** The body's fill (`winniebertLook`): `--p-winniebert-hi`, `-mid`, `-low`, or Party's warm tint. */
const BODY_STOPS: Record<SharedCardFigure, [string, string, string]> = {
  "locked-in": ["#FFFFFF", "#FFEFF5", "#FAD0DF"],
  "party": ["#FFFFFF", "#FFF6D6", "#FFE08A"],
};

/** `--p-winniebert-lip`: the lip under the body. */
const LIP = "#F2B3CB";
/** `--p-winniebert-band` and `--p-winniebert-band-knot`. */
const BAND = "#FF6FAE";
const BAND_KNOT = "#E0558F";
/** `--p-winniebert-crown`. */
const CROWN = "#FFC23D";

/**
 * The headband at 18 % of the body's height, 8 % in from either side and 11 % high, with its two knot ends at the right.
 *
 * @returns its shapes
 */
function headband(): string {
  const top = BODY_HEIGHT * 0.18;
  const height = BODY_HEIGHT * 0.11;
  const left = 8;
  const width = 84;
  const radius = height / 2;
  // The knot's ends, placed from the band's right edge as `UiWinniebert` places them.
  const endA = {
    w: width * 0.22,
    h: height * 0.9,
    right: left + width + width * 0.09,
    top: top - height * 0.3,
  };
  const endB = {
    w: width * 0.18,
    h: height * 0.8,
    right: left + width + width * 0.06,
    top: top + height * 0.4,
  };
  const end = (e: typeof endA, rotate: number, fill: string) => {
    const x = e.right - e.w;
    const cx = x + e.w / 2;
    const cy = e.top + e.h / 2;
    return `<rect x="${x.toFixed(2)}" y="${e.top.toFixed(2)}" width="${e.w.toFixed(2)}" height="${e.h.toFixed(2)}" rx="${(e.h / 2).toFixed(2)}" fill="${fill}" transform="rotate(${rotate} ${cx.toFixed(2)} ${cy.toFixed(2)})"/>`;
  };
  return [
    `<rect data-part="band" x="${left}" y="${top.toFixed(2)}" width="${width}" height="${height.toFixed(2)}" rx="${radius.toFixed(2)}" fill="${BAND}"/>`,
    end(endA, 32, BAND),
    end(endB, -20, BAND_KNOT),
  ].join("");
}

/**
 * The crown at Party: 36 % wide and 30 % high, 32 % from the left and 20 % above the body, tilted -8°.
 *
 * @returns its shape
 */
function crown(): string {
  const x = 32;
  const y = -BODY_HEIGHT * 0.2;
  const w = 36;
  const h = BODY_HEIGHT * 0.3;
  const points = [
    [0, 1],
    [0, 0.25],
    [0.25, 0.6],
    [0.5, 0],
    [0.75, 0.6],
    [1, 0.25],
    [1, 1],
  ]
    .map(([px, py]) => `${(x + px! * w).toFixed(2)},${(y + py! * h).toFixed(2)}`)
    .join(" ");
  return `<polygon data-part="crown" points="${points}" fill="${CROWN}" transform="rotate(-8 ${(x + w / 2).toFixed(2)} ${(y + h / 2).toFixed(2)})"/>`;
}

/**
 * Winniebert as one SVG picture: Locked in with the headband, or in Party with the crown.
 *
 * @param figure how he looks
 * @param size the body's width in px; the picture is wider and taller, for the crown, the lip and the drop
 * @param idPrefix what the ids of its gradient and its drop start with: a page that draws him more than once gives each
 *   picture its own (the Look switch, twice on the Overlay's settings), so no id is in the page twice
 * @returns the `<svg>` element's markup, with its size, and its width and height in px
 */
export function winniebertPicture(figure: SharedCardFigure, size: number, idPrefix = "winniebert"): { markup: string; width: number; height: number } {
  const width = Math.round(BOX.width * size / 100);
  const height = Math.round(BOX.height * size / 100);
  const [hi, mid, low] = BODY_STOPS[figure];
  const art = faceArtLayers(faceArtOf(figure));
  const face = art.features + art.accents.map(accent => accent.markup).join("");
  const body = `${idPrefix}-body`;
  const drop = `${idPrefix}-drop`;
  const markup = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BOX.x} ${BOX.y} ${BOX.width} ${BOX.height}" width="${width}" height="${height}" data-figure="${figure}">`,
    "<defs>",
    // `radial-gradient(circle at 40% 28%, hi, mid 55%, low)`: a circle out to the farthest corner.
    `<radialGradient id="${body}" gradientUnits="userSpaceOnUse" cx="40" cy="24.08" r="86.2">`,
    `<stop offset="0" stop-color="${hi}"/><stop offset="0.55" stop-color="${mid}"/><stop offset="1" stop-color="${low}"/>`,
    "</radialGradient>",
    `<filter id="${drop}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>`,
    "</defs>",
    // The drop: `0 22px 26px -12px rgba(160,60,110,.45)` at 170px, a soft shadow under the body.
    `<path d="${mochiPath(7)}" fill="rgb(160,60,110)" fill-opacity="0.45" transform="translate(0 13)" filter="url(#${drop})"/>`,
    // The lip: `0 10px 0 -3px` at 170px.
    `<path d="${mochiPath(1.8)}" fill="${LIP}" transform="translate(0 5.9)"/>`,
    `<path d="${mochiPath()}" fill="url(#${body})"/>`,
    figure === "locked-in"
      ? headband()
      : crown(),
    `<g transform="translate(19 ${(BODY_HEIGHT * 0.3).toFixed(2)}) scale(0.62)">${face}</g>`,
    "</svg>",
  ].join("");
  return { markup, width, height };
}
