import type { WinniesMotion } from "./motion/types";

// The give-up moment (C06 on the Workspace, C07 on the Shared View; 04-motion-and-sound.md Part 14, spec #763): when the
// page sees a Winnie become Given up, Winniebert breathes in, turns Glum and sighs, and the Faces in view droop one by one
// and turn Glum. Each part plays itself (`UiWinniebert`'s and `UiFace`'s `sigh`); this module says when. No Nuxt and no
// browser in it.

/** The recipes the moment asks of the engine here; a test passes a spy. */
export type GiveUpMotion = Pick<WinniesMotion, "on">;

/** A part of the moment that holds its old Mood now and plays its part `delay` ms later. */
export interface GiveUpPart {
  sigh: (delay: number) => unknown;
}

/** A Face of the moment: its element, to tell whether and where it shows, and its part. */
export interface GiveUpFace extends GiveUpPart {
  el: () => HTMLElement | null | undefined;
}

/**
 * When Winniebert's breath starts: 160 ms after the hold's end, once the Give up dialog has begun to leave, for the
 * Owner's own give up; 300 ms after the change highlight's start, once its ring is full, for one from another device on
 * the Workspace (04c) and for a Viewer on the Shared View (C07).
 */
export const GIVE_UP_LEAD = { own: 160, elsewhere: 300 } as const;

/** The Faces start 400 ms after Winniebert's breath (560 ms from the hold's end), `--stagger-list` (40 ms) apart. */
const FACES_AFTER = 400;
const FACE_STAGGER = 40;

/**
 * The Faces that show in a viewport of this height, top to bottom. A Face out of view takes no part: it is simply Glum.
 * @param faces the surface's Faces
 * @param height the viewport's height in px
 * @returns the Faces in view, in the order they droop
 */
export function facesInView(faces: Iterable<GiveUpFace>, height: number): GiveUpFace[] {
  return [...faces]
    .map(face => ({
      face,
      rect: face.el()?.getBoundingClientRect(),
    }))
    .filter(({ rect }) => rect && rect.width > 0 && rect.bottom > 0 && rect.top < height)
    .sort((a, b) => a.rect!.top - b.rect!.top)
    .map(({ face }) => face);
}

/**
 * A summary's part of the moment, the Workspace's and the Shared View's alike: its Given up pills pop and its Winniebert
 * sighs, `delay` ms from now. Under reduced motion it creates nothing.
 * @param m the surface's motion instance
 * @param part the summary's pills (the desktop's and the phone's, of which one shows) and its Winniebert
 * @param part.pills the Given up pills
 * @param part.winniebert Winniebert, in either of his forms
 * @param delay when the pills pop and Winniebert's breath starts, in ms from now
 * @returns when Winniebert has settled
 */
export function summarySigh(m: Pick<WinniesMotion, "pillPop">, part: {
  pills: (HTMLElement | null | undefined)[];
  winniebert: { sigh: (delay: number) => Promise<void> | undefined } | null | undefined;
}, delay: number): Promise<void> | undefined {
  part.pills.forEach(pill => m.pillPop(pill, delay));
  return part.winniebert?.sigh(delay);
}

/**
 * Plays the give-up moment, called once the page shows the Winnie Given up: every part holds the Mood it had and plays
 * its part on the moment's clock (the Given up pill and Winniebert at `lead`, the Faces in view from `lead` + 400 ms, 40
 * ms apart). Under reduced motion, or with the Celebratory tier off, nothing plays: Glum is what the page already shows.
 * @param m the surface's motion instance
 * @param parts what plays
 * @param parts.lead when Winniebert's breath starts, in ms from now (`GIVE_UP_LEAD`)
 * @param parts.summary the summary: its pill pops and its Winniebert sighs
 * @param parts.faces the Faces in view, top to bottom (`facesInView`)
 */
export function playGiveUpMoment(m: GiveUpMotion, parts: {
  lead: number;
  summary: GiveUpPart | null | undefined;
  faces: GiveUpFace[];
}): void {
  if (!m.on("cel"))
    return;
  parts.summary?.sigh(parts.lead);
  parts.faces.forEach((face, i) => face.sigh(parts.lead + FACES_AFTER + i * FACE_STAGGER));
}
