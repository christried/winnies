import type { ThemePreference } from "~~/shared/constants";
import type { Preference } from "~~/shared/utils/preference";
import type { ResolvedTheme } from "~/utils/theme-switch";
import {
  MOTION_COOKIE,
  MOTION_COOKIE_MAX_AGE,
  THEME_COOKIE,
  THEME_COOKIE_MAX_AGE,
} from "~~/shared/constants";
import { browserEnv } from "~/utils/motion/env";

// The Preference (GLOSSARY), theme and Reduce motion in one place: who decides it, its cookies, its attributes
// on <html> and its save. A plugin, so it runs for every page, layout and the Overlay. Read it through
// `usePreference()`.
export default defineNuxtPlugin(() => {
  const user = useCurrentUser();

  // `unknown`: a cookie is whatever the browser sends, read by `decidePreference`. `decodeCookieValue` reads one
  // that is not valid percent-encoding as absent, where Nuxt's own decode would throw and fail the page.
  const themeCookie = useCookie<unknown>(THEME_COOKIE, {
    decode: decodeCookieValue,
    maxAge: THEME_COOKIE_MAX_AGE,
    sameSite: "lax",
  });
  const motionCookie = useCookie<unknown>(MOTION_COOKIE, {
    decode: decodeCookieValue,
    maxAge: MOTION_COOKIE_MAX_AGE,
    sameSite: "lax",
  });

  const decided = decidePreference(user.value, {
    theme: themeCookie.value,
    reduceMotion: motionCookie.value,
  });
  const theme = ref(decided.theme);
  const reduceMotion = ref(decided.reduceMotion);

  // Signed in, the cookies only mirror the account, rewritten on every page load: they are what is left to decide
  // after signing out. Signed out, they are left as the browser sent them.
  if (user.value) {
    themeCookie.value = decided.theme;
    motionCookie.value = decided.reduceMotion;
  }

  // Browser only. While the theme is Match system the head value follows the OS instead of being undefined:
  // unhead removes an attribute whose value goes to undefined, and the attribute is never removed after
  // hydration. The server renders nothing for system; the inline script in <head> resolves it first.
  const systemTheme = ref<ResolvedTheme>("light");
  const deviceReducesMotion = ref(false);
  if (import.meta.client) {
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    const readScheme = () => systemTheme.value = scheme.matches ? "dark" : "light";
    readScheme();
    scheme.addEventListener("change", readScheme);

    const env = browserEnv();
    const readMotion = () => deviceReducesMotion.value = env.mediaReduced();
    readMotion();
    env.onMediaChange(readMotion);
  }

  // The server writes both attributes, so the first paint already has the theme and is already still. The device's
  // own request is not written here: CSS and the motion engine read the media query themselves.
  useHead({
    htmlAttrs: {
      "data-theme": computed(() =>
        themeAttribute(theme.value) ?? (import.meta.client
          ? systemTheme.value
          : undefined),
      ),
      "data-motion": computed(() => motionAttribute(reduceMotion.value)),
    },
  });

  /**
   * Applies one half of the Preference at once and writes its cookie; signed in, also saves it to the account and
   * takes it back when the save fails.
   * @param state The half's state.
   * @param cookie The half's cookie.
   * @param next The chosen value.
   * @param save Sends the value to the account.
   * @param failure The toast when the account refuses it.
   */
  async function choose<T>(state: Ref<T>, cookie: Ref<unknown>, next: T, save: () => Promise<unknown>, failure: string) {
    const previous = state.value;
    state.value = next;
    cookie.value = next;

    // Signed out: the cookie alone carries the choice
    if (!user.value)
      return;

    try {
      await save();
    }
    catch (error) {
      // A later choice made while this one was saving stays
      if (state.value === next) {
        state.value = previous;
        cookie.value = previous;
      }

      toastApiError(error, failure);
    }
  }

  function setTheme(next: ThemePreference) {
    return choose(theme, themeCookie, next, async () => {
      const saved = await $fetch("/api/user/theme", {
        method: "PUT",
        body: { theme: next },
      });
      if (user.value)
        user.value.theme = saved.theme;
    }, "Couldn’t save theme.");
  }

  function setReduceMotion(next: Preference["reduceMotion"]) {
    return choose(reduceMotion, motionCookie, next, async () => {
      const saved = await $fetch("/api/user/motion", {
        method: "PUT",
        body: { reduceMotion: next },
      });
      if (user.value)
        user.value.reduceMotion = saved.reduceMotion;
    }, "Couldn’t save Reduce motion.");
  }

  return {
    provide: {
      preference: {
        /** The theme chosen: Light, Dark or Match system. */
        theme: readonly(theme),
        /** The Preference's Reduce motion, without the device's. */
        reduceMotion: readonly(reduceMotion),
        /** What the OS prefers, for Match system. Always "light" on the server. */
        systemTheme: readonly(systemTheme),
        /** Whether the device asks for reduced motion. Always false on the server. */
        deviceReducesMotion: readonly(deviceReducesMotion),
        /** Whether motion is reduced: by the device, whatever the Preference says, or by the Preference. */
        motionReduced: computed(() => motionIsReduced(reduceMotion.value, deviceReducesMotion.value)),
        setTheme,
        setReduceMotion,
      },
    },
  };
});
