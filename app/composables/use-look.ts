import type { MaybeRefOrGetter, Ref } from "vue";
import type { Look } from "~~/shared/constants";
import { DEFAULT_LOOK } from "~~/shared/constants";
import { lookAttribute } from "~~/shared/utils/look";
import { LOOK_FIXED, LOOK_IN_FORCE } from "~/utils/look-in-force";

/**
 * The Look in force where a component sits: the one place a component reads the Look from, never the Preference
 * directly. The Preference's on every page but those that set their own: the Showcase layout and the Overlay, Kawaii.
 *
 * A component names it `look`; where `look` already names the Preference's Look (a page's or layout's `usePreference()`,
 * a `look` prop handed on to the cog), it is `lookInForce`.
 * @returns The Look in force; Kawaii where nothing provides one.
 */
export function useLook(): Readonly<Ref<Look>> {
  return inject(LOOK_IN_FORCE, () => ref(DEFAULT_LOOK), true);
}

/**
 * Whether the page's Look is fixed (spec #849): a layout or page holds one whatever the Preference says (`provideLook`),
 * so choosing a Look changes nothing there. The settings controller leaves the Look out where it is.
 * @returns `true` under a layout or page that provides a Look; `false` where the Preference's holds.
 */
export function useLookFixed(): boolean {
  return inject(LOOK_FIXED, false);
}

/**
 * Sets the Look a layout or page holds whatever the Preference says (spec #653): renders it as `data-look` on <html>
 * in place of the Preference's, on the server as well as in the browser, and hands it to `useLook()` below.
 * @param look The Look the layout or page holds.
 */
export function provideLook(look: MaybeRefOrGetter<Look>) {
  const held = computed(() => toValue(look));
  // null, not undefined: it drops the Preference plugin's attribute rather than leaving it
  useHead({
    htmlAttrs: {
      "data-look": computed(() => lookAttribute(held.value) ?? null),
    },
  });
  provide(LOOK_IN_FORCE, held);
  provide(LOOK_FIXED, true);
}
