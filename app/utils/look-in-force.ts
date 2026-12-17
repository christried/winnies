import type { InjectionKey, Ref } from "vue";
import type { Look } from "../../shared/constants";

/**
 * The Look in force (spec #653), as `useLook()` reads it: the Preference plugin provides the Preference's to the whole
 * app, and `provideLook` replaces it under a layout or page with a Look of its own. A component test's `mount` provides its variant's.
 */
export const LOOK_IN_FORCE: InjectionKey<Readonly<Ref<Look>>> = Symbol("winnies:look");

/**
 * Whether the page's Look is fixed (spec #849): a layout or page that holds a Look whatever the Preference says
 * (`provideLook`) provides `true`, and `useLookFixed()` reads it. Nothing provides it on a page that takes the
 * Preference's.
 */
export const LOOK_FIXED: InjectionKey<boolean> = Symbol("winnies:look-fixed");
