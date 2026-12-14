<script setup lang="ts">
import type { Look } from "~~/shared/constants";
import { LOOK_IN_FORCE } from "~/utils/look-in-force";

// A part of a page that speaks another Dialect than the page does (#462, spec #456): the Landing's example run shows
// the Workspace card, the Overlay and the Shared View as the real components, each under its own Dialect, on the
// Showcase page. A surface speaks its Dialect on `<body>`, where the token file's blocks and the page's one motion
// engine read it; a part inside it gets neither by itself. This is the whole of what it takes:
//
// - `data-dialect` on the part's root. `dialect-parts.css` starts such an element from the root's tokens, and the token
//   file's own block for the Dialect applies over them; the `showcase:` variant stops at it (`main.css`).
// - A motion instance of its own for everything in the slot (`provideWinniesPart`): its Dialect is the part's and its
//   tokens are read from the part's root. Reduced motion and the clock stay the page's.
// - A particle layer of its own inside the part's box, so a burst takes the part's Dialect and theme and, where the part
//   is drawn scaled (the Overlay's 1920 × 1080 box), scales and clips with it. It is not the surface's
//   `<ParticleLayer>`: a page still has one of those.
//
// - With `look`, a Look of its own (spec #653, #719): `data-look` on the root, where Minimal's tokens and the `minimal:`
//   variant stop or start (winnies-tokens.css, main.css), and the Look `useLook()` reads for everything in the slot.
//   Not `provideLook`, which writes the page's <html>.
//
// A component that calls `useWinniesMotion()` has to sit in the slot, not in the component that renders the part: a
// component cannot inject what its own template provides.
const props = defineProps<{
  /**
   * The Dialect the part speaks; `workspace` is the Workspace's, which is no Dialect of the engine's. Read once, when
   * the part is set up: its motion instance is made for that Dialect and keeps it. Every caller passes a literal; a
   * part that has to change its Dialect is rendered anew (a `key`).
   */
  dialect: "workspace" | "broadcast";
  /** A theme of its own: the Overlay is light only (#171). Without it the part follows the page's theme. */
  theme?: "light";
  /**
   * A Look of its own, whatever the page's: the Overlay settings' preview shows the Overlay's. Without it the part
   * follows the page's Look.
   */
  look?: Look;
}>();

const pageLook = useLook();
provide(LOOK_IN_FORCE, computed(() => props.look ?? pageLook.value));

const root = useTemplateRef<HTMLElement>("root");
const clock = useSurfaceClock();
const { layer } = provideWinniesPart({
  root,
  dialect: props.dialect === "workspace"
    ? null
    : props.dialect,
  interval: clock.interval,
});

/**
 * Hands the part's layer to its engine once it is mounted, and takes it away (null) when it unmounts.
 *
 * @param el the layer element, or null
 */
function attach(el: unknown) {
  layer.value = el as HTMLElement | null;
}
</script>

<template>
  <div
    ref="root"
    :data-dialect="dialect"
    :data-theme="theme"
    :data-look="look"
    class="relative"
  >
    <slot />
    <div
      :ref="attach"
      data-part-layer
      aria-hidden="true"
      class="pointer-events-none absolute inset-0"
      style="z-index: var(--z-confetti)"
    />
  </div>
</template>
