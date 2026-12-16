// What a test that draws Winniebert shares (#409, #410): the clock of the surface it renders under, and the stillness its
// end needs: no Fatigue beat is caught halfway and no loop stands at a phase of its own, so each Winniebert stands as
// the handoff's static compositions draw it.
import type { SurfaceClock } from "../../../app/composables/use-surface-clock";
import { defineComponent } from "vue";
import { finish } from "./component-checks";
import { freezeLoops, isLoop } from "./motion-play";
import { useMountedSurface } from "./motion-surface";

// The clock of the test that renders now, for the picture.
let pictureClock: SurfaceClock | null = null;

/** Holds the clock of the motion surface it renders under, for `stillForThePicture`. Wrap the test's page in it. */
export const HoldClock = defineComponent({
  name: "HoldClock",
  setup(_, { slots }) {
    pictureClock = useMountedSurface().clock;
    return () => slots.default?.();
  },
});

/**
 * Every Winniebert in a part's container.
 *
 * @param canvasElement the part's container
 * @returns their outer wrappers
 */
export function winniebertsIn(canvasElement: HTMLElement): HTMLElement[] {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-winniebert]"),
  ];
}

/**
 * The wrapper that carries a Winniebert's width and height: the one inside the wrapper that breathes.
 *
 * @param outer a Winniebert's outer wrapper
 * @returns the body's box
 */
export const innerOf = (outer: HTMLElement) => outer.firstElementChild as HTMLElement;

/**
 * Leaves the page as its picture should find it: the clock stopped so no beat is to come, every loop in the canvas (the
 * breathing, the face's accents, a numeral's bob) cancelled, then `finish`.
 *
 * @param canvasElement the part's container
 */
export async function stillForThePicture(canvasElement: HTMLElement) {
  pictureClock?.stop();
  for (const a of canvasElement.getAnimations({ subtree: true }).filter(isLoop))
    a.cancel();
  await finish(canvasElement);
}

/**
 * Stops the clock so no beat is to come, and fixes every loop in the canvas at its first frame with `freezeLoops`, which
 * leaves nothing to play when it comes back into view (a cancelled loop would play again
 * there, and a paused one is resumed). For a frame taller than the viewport, with rows below the fold (#412, #416). The focus stays where it is: a picture of an
 * open field takes this, then `repaint`; any other then `finish`.
 *
 * @param canvasElement the part's container
 */
export function holdStill(canvasElement: HTMLElement) {
  pictureClock?.stop();
  freezeLoops(canvasElement);
}
