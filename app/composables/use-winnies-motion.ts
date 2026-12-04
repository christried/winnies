import type { InjectionKey, Ref } from "vue";
import type { SurfaceMotionOptions } from "../utils/motion/surface";
import type { MotionDialect, WinniesMotion } from "../utils/motion/types";
// A surface's motion instance, handed down from its layout to its components (#300). The core is
// `utils/motion/surface.ts`; this file is the Vue side: provide, inject, start on mount, dispose on unmount. Vue is
// imported explicitly and the motion modules by relative path, because the unit test runs in node without Nuxt.
// Nothing at module level holds state: a module-level instance would be shared between server requests.
import { inject, onBeforeUnmount, onMounted, provide, shallowRef } from "vue";
import { createMotionEngine } from "../utils/motion/engine";
import { bodyDialect, createSurfaceMotion, DEFAULT_TICK_INTERVAL_MS, isPlainAnimation } from "../utils/motion/surface";

/** A surface's engine, and the particle layer the engine draws into once `<ParticleLayer>` has mounted. */
export interface WinniesSurface {
  m: WinniesMotion;
  layer: Ref<HTMLElement | null>;
}

export const WINNIES_SURFACE_KEY: InjectionKey<WinniesSurface> = Symbol("winnies-surface");

/**
 * Makes a motion instance with a particle layer of its own and provides it to everything below the caller: what a
 * layout's surface and a part's have in common. It starts when the caller mounts and is disposed of when it unmounts.
 *
 * @param options what the instance is made of, but for the layer, which is the one returned
 * @returns the instance and the ref its particle layer goes into
 */
function provideSurface(options: Omit<SurfaceMotionOptions, "layer">): WinniesSurface {
  const layer = shallowRef<HTMLElement | null>(null);
  const { m, start, dispose } = createSurfaceMotion({
    ...options,
    layer: () => layer.value,
  });
  const surface = { m, layer };
  provide(WINNIES_SURFACE_KEY, surface);
  // `onMounted` does not run on the server, so `watch()` never reaches `matchMedia` there.
  onMounted(start);
  onBeforeUnmount(dispose);
  return surface;
}

/**
 * Creates the surface's one motion instance and provides it to everything below the layout. Call it first in the
 * layout's `<script setup>`, before any `await`: a provide after an await is lost.
 *
 * @param options the surface
 * @param options.root the layout's root element, from `useTemplateRef`; it must sit inside `<body>`
 * @param options.interval the surface clock's tick interval; 1000 ms until the clock passes its own (#303)
 * @param options.reducedIsCalm reduced motion plays the calm variants instead of nothing (the Overlay, spec #432)
 * @returns the instance, for the layout's own use
 */
export function provideWinniesMotion(options: {
  root: Readonly<Ref<HTMLElement | null>>;
  interval?: () => number;
  reducedIsCalm?: boolean;
}): WinniesMotion {
  return provideSurface({
    root: () => options.root.value,
    // Read when an animation is asked for: the page sets its dialect after the layout is set up.
    dialect: (): MotionDialect => bodyDialect(),
    interval: options.interval,
    reducedIsCalm: options.reducedIsCalm,
  }).m;
}

/**
 * A part of a page that speaks another Dialect than the page does (the Landing's example run, #462): the Workspace card
 * and the Broadcast parts on the Showcase page. The page's own engine reads its Dialect from `<body>` and its tokens
 * from the layout's root, so a real component inside such a part would move as the page does. This gives everything
 * below the part an instance of its own: the Dialect is the part's, the tokens are read from the part's root, which
 * carries the part's `data-dialect`, and the particles land in the part's own layer. Reduced motion and the clock stay
 * the page's. `<DialectPart>` is the one caller; call it first in `<script setup>`, before any `await`.
 *
 * Quieting and disposing touch only the animations inside the part's root: the page's own belong to the page's
 * instance.
 *
 * @param options what the part is made of
 * @param options.root the part's root element, which carries its `data-dialect`
 * @param options.dialect the Dialect the part speaks; null is the Workspace's, which has none
 * @param options.interval the surface clock's tick interval
 * @returns the part's instance and the ref its particle layer goes into
 */
export function provideWinniesPart(options: {
  root: Readonly<Ref<HTMLElement | null>>;
  dialect: MotionDialect;
  interval?: () => number;
}): WinniesSurface {
  return provideSurface({
    root: () => options.root.value,
    dialect: () => options.dialect,
    interval: options.interval,
    animations: () => options.root.value?.getAnimations({ subtree: true }).filter(isPlainAnimation) ?? [],
  });
}

/**
 * Picks the surface a component found, or says there is none.
 *
 * @param found what `inject` returned
 * @param strict true in development: a component outside a surface is a bug to see, not to survive
 * @returns the surface; when there is none and `strict` is false, an inert one that animates nothing
 */
export function resolveSurface(found: WinniesSurface | null, strict: boolean): WinniesSurface {
  if (found)
    return found;
  if (strict)
    throw new Error("useWinniesMotion() was called outside a surface. Render the component under a layout that calls provideWinniesMotion().");
  // A fresh engine on every call: an engine holds a set of subscribers, and one shared across requests would leak.
  return {
    m: createMotionEngine({
      root: () => null,
      fx: () => null,
      cfg: () => ({ reduced: true, dialect: null, interval: DEFAULT_TICK_INTERVAL_MS }),
    }),
    layer: shallowRef(null),
  };
}

/**
 * The surface a component renders under, including the layer ref that `<ParticleLayer>` fills in.
 *
 * @returns the instance and its layer ref, or the inert fallback outside a surface in production
 */
export function useWinniesSurface(): WinniesSurface {
  return resolveSurface(inject(WINNIES_SURFACE_KEY, null), import.meta.dev);
}

/**
 * The motion instance of the surface a component renders under. A component never creates an engine.
 *
 * @returns the instance
 */
export function useWinniesMotion(): WinniesMotion {
  return useWinniesSurface().m;
}
