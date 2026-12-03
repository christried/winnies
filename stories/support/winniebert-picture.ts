// What a story that draws Winniebert shares (#409, #410): the clock of the surface it renders under, and the stillness a
// picture needs. A baseline compares at the pixel, so no Fatigue beat may be caught halfway and no loop may stand at a
// phase of its own: each Winniebert stands as the handoff's static compositions draw it.
import type { SurfaceClock } from "../../app/composables/use-surface-clock";
import { defineComponent } from "vue";
import { finish } from "./component-checks";
import { freezeLoops, isLoop } from "./motion-play";
import { useMotionStory } from "./motion-surface";

// The clock of the story that renders now, for the picture.
let storyClock: SurfaceClock | null = null;

/** Holds the clock of the motion surface it renders under, for `stillForThePicture`. Wrap the story's page in it. */
export const HoldClock = defineComponent({
  name: "HoldClock",
  setup(_, { slots }) {
    storyClock = useMotionStory().clock;
    return () => slots.default?.();
  },
});

/**
 * Every Winniebert in a story's canvas.
 *
 * @param canvasElement the story's canvas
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
 * @param canvasElement the story's canvas
 */
export async function stillForThePicture(canvasElement: HTMLElement) {
  storyClock?.stop();
  for (const a of canvasElement.getAnimations({ subtree: true }).filter(isLoop))
    a.cancel();
  await finish(canvasElement);
}

/**
 * Stops the clock so no beat is to come, and fixes every loop in the canvas at its first frame with `freezeLoops`, which
 * leaves nothing to play when the shot's taller viewport brings it back into view (a cancelled loop would play again
 * there, and a paused one is resumed). For a frame taller than the viewport, with rows below the fold (#412, #416). The focus stays where it is: a picture of an
 * open field takes this, then `repaint`; any other then `finish`.
 *
 * @param canvasElement the story's canvas
 */
export function holdStill(canvasElement: HTMLElement) {
  storyClock?.stop();
  freezeLoops(canvasElement);
}
