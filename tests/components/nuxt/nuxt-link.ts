// Nuxt's `<NuxtLink>` for the component tests and Storybook (#394): a plain `<a>` with the same `href`. The shell's
// components link with it, so the footer's Changelog stays a client-side navigation in the app. A mounted part has no
// router: following the link is never part of a test, only what it points to. `external`, `target` and `rel` land on the `<a>` as Nuxt renders them for an
// external link; every other prop of Nuxt's is unused by the app and not declared, so a new use fails its test.
import { defineComponent, h } from "vue";

export const NuxtLinkStub = defineComponent({
  name: "NuxtLink",
  props: {
    /** Where it goes: a path of the app or an address. */
    to: { type: String, required: true },
    /** Nuxt: a full page load instead of the router. A plain `<a>` always is one. */
    external: { type: Boolean, default: false },
  },
  setup(props, { slots }) {
    return () => h("a", { href: props.to }, slots.default?.());
  },
});
