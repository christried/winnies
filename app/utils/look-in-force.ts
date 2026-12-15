import type { InjectionKey, Ref } from "vue";
import type { Look } from "../../shared/constants";

/**
 * The Look in force (spec #653), as `useLook()` reads it: the Preference plugin provides the Preference's to the whole
 * app, and `provideLook` replaces it under a layout or page with a Look of its own. A component test's `mount` provides its variant's.
 */
export const LOOK_IN_FORCE: InjectionKey<Readonly<Ref<Look>>> = Symbol("winnies:look");
