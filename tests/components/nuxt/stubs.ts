// The Nuxt-only names a mounted part is allowed to reach, each the smallest stand-in. Every other Nuxt global stays
// undefined, so a component that needs one fails its own test with a ReferenceError (CODING_STANDARDS.md § Tests).
import type { Ref } from "vue";
import { ref } from "vue";

/**
 * Nuxt's `useRequestEvent`: the request the server renders for. A mounted part has none, so `useCurrentUser` finds nobody
 * signed in, and the wordmarks and the footer's Home link lead to `/` (#533).
 *
 * @returns undefined, as in the browser
 */
export function useRequestEvent(): undefined {
  return undefined;
}

const state = new Map<string, Ref<unknown>>();

/**
 * Nuxt's `useState`: a ref per key, shared by every caller of that key. `useServerClock` and the default branch of
 * `provideSurfaceClock` call it.
 *
 * @param key the state's key
 * @param init the first value, read once per key
 * @returns the key's ref
 */
export function useState<T>(key: string, init?: () => T): Ref<T> {
  if (!state.has(key))
    state.set(key, ref(init?.()));
  return state.get(key) as Ref<T>;
}

/**
 * Nuxt's `tryUseNuxtApp`: the Nuxt app, if there is one. A mounted part has none, so `useMessagesOf` loads nothing:
 * the tests' vue-i18n holds every language's messages already (`tests/components/support/i18n.ts`).
 *
 * @returns undefined, as outside a Nuxt app
 */
export function tryUseNuxtApp(): undefined {
  return undefined;
}
