import type { Language, Look, ThemePreference } from "~~/shared/constants";
import type { Preference } from "~~/shared/utils/preference";
import type { ResolvedTheme } from "~/utils/theme-switch";
import type { Translate } from "~/utils/translate";
import {
  LANGUAGE_COOKIE,
  LANGUAGE_COOKIE_MAX_AGE,
  LOOK_COOKIE,
  LOOK_COOKIE_MAX_AGE,
  MOTION_COOKIE,
  MOTION_COOKIE_MAX_AGE,
  THEME_COOKIE,
  THEME_COOKIE_MAX_AGE,
} from "~~/shared/constants";
import { browserEnv } from "~/utils/motion/env";

// The Preference (GLOSSARY), theme, Reduce motion, language and Look in one place: who decides it, its cookies, its
// attributes on <html> and its save. A plugin, so it runs for every page, layout and the Overlay. Read it through
// `usePreference()`; a component reads the Look in force through `useLook()`, which a layout or page can override.
//
// The language (spec #483, ADRs 0008 and 0010): the i18n module's own detection and cookie are off, so this plugin tells the
// module which language the page speaks, on the server before it renders and in the browser before it hydrates. It
// runs after the module's own plugin, which sets the default language, so nothing overwrites it.
export default defineNuxtPlugin({
  name: "winnies:preference",
  dependsOn: ["i18n:plugin:route-locale-detect"],
  async setup(nuxtApp) {
    // Read through a cast: the app's type includes what this plugin provides, so naming `$i18n` on it would have the
    // plugin's type depend on itself.
    const { $i18n } = nuxtApp as unknown as { $i18n: PreferenceI18n };
    const preference = createPreference($i18n);
    // The Look in force on every page that sets none of its own (`provideLook`, `useLook`)
    nuxtApp.vueApp.provide(LOOK_IN_FORCE, preference.look);
    // Last, and awaited: the module loads a language's messages on demand, and the page must not render before it has
    // them. Nothing after it reads the Nuxt app, which a plugin has lost by then on the server.
    await nuxtApp.runWithContext(() => $i18n.setLocale(preference.language.value));
    return {
      provide: { preference },
    };
  },
});

/** What the Preference needs of the i18n module: its translate function and a way to tell it the language. */
interface PreferenceI18n {
  t: Translate;
  setLocale: (locale: Language) => Promise<void>;
}

function createPreference(i18n: PreferenceI18n) {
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
  const languageCookie = useCookie<unknown>(LANGUAGE_COOKIE, {
    decode: decodeCookieValue,
    maxAge: LANGUAGE_COOKIE_MAX_AGE,
    sameSite: "lax",
  });

  const lookCookie = useCookie<unknown>(LOOK_COOKIE, {
    decode: decodeCookieValue,
    maxAge: LOOK_COOKIE_MAX_AGE,
    sameSite: "lax",
  });

  const decided = decidePreference(user.value, {
    theme: themeCookie.value,
    reduceMotion: motionCookie.value,
    language: languageCookie.value,
    look: lookCookie.value,
  });
  const theme = ref(decided.theme);
  const reduceMotion = ref(decided.reduceMotion);
  const look = ref(decided.look);

  // The language the page speaks: the one chosen, English when nobody chose (ADR 0010), whatever the browser lists. The
  // server resolves it and hands it to the browser in the payload, so the browser renders what the server rendered.
  const resolved = useState<Language>("winnies-language", () => resolveLanguage(decided.language));
  const language = ref(resolved.value);

  // Signed in, the cookies only mirror the account, rewritten on every page load: they are what is left to decide
  // after signing out. Signed out, they are left as the browser sent them.
  if (user.value) {
    themeCookie.value = decided.theme;
    motionCookie.value = decided.reduceMotion;
    lookCookie.value = decided.look;
    // An Owner who never chose has no language to mirror: the cookie stays as the browser sent it.
    if (decided.language)
      languageCookie.value = decided.language;
  }

  // Browser only. While the theme is System the head value follows the OS instead of being undefined:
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

  // The server writes the attributes, so the first paint already has the theme and the Look, is already still and
  // declares its language. The device's own request is not written here: CSS and the motion engine read the media query
  // themselves. A layout or page with a Look of its own replaces `data-look` (`provideLook`).
  useHead({
    htmlAttrs: {
      "lang": language,
      "data-theme": computed(() =>
        themeAttribute(theme.value) ?? (import.meta.client
          ? systemTheme.value
          : undefined),
      ),
      "data-motion": computed(() => motionAttribute(reduceMotion.value)),
      "data-look": computed(() => lookAttribute(look.value)),
    },
  });

  /**
   * Applies one half of the Preference at once and writes its cookie; signed in, also saves it to the account and
   * takes it back when the save fails.
   * @param state The half's state.
   * @param cookie The half's cookie.
   * @param next The chosen value.
   * @param save Sends the value to the account.
   * @param failure The toast when the account refuses it, read when it does: in the language the page then speaks.
   * @param apply Makes the page follow the half's state, for a half the page does not read by itself.
   */
  async function choose<T>(
    state: Ref<T>,
    cookie: Ref<unknown>,
    next: T,
    save: () => Promise<unknown>,
    failure: () => string,
    apply: (value: T) => Promise<unknown> = async () => {},
  ) {
    const previous = state.value;
    state.value = next;
    cookie.value = next;
    await apply(next);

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
        await apply(previous);
      }

      toastApiError(error, failure());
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
    }, () => i18n.t("settings.saveFailed.theme"));
  }

  function setReduceMotion(next: Preference["reduceMotion"]) {
    return choose(reduceMotion, motionCookie, next, async () => {
      const saved = await $fetch("/api/user/motion", {
        method: "PUT",
        body: { reduceMotion: next },
      });
      if (user.value)
        user.value.reduceMotion = saved.reduceMotion;
    }, () => i18n.t("settings.saveFailed.reduceMotion"));
  }

  function setLook(next: Look) {
    return choose(look, lookCookie, next, async () => {
      const saved = await $fetch("/api/user/look", {
        method: "PUT",
        body: { look: next },
      });
      if (user.value)
        user.value.look = saved.look;
    }, () => i18n.t("settings.saveFailed.look"));
  }

  /**
   * Chooses the language: the page changes in place, at once and without a reload (spec #483).
   * @param next The language chosen.
   * @returns A promise that settles once the page speaks it and, signed in, the account has it or refused it.
   */
  function setLanguage(next: Language) {
    return choose(language, languageCookie, next, async () => {
      const saved = await $fetch("/api/user/language", {
        method: "PUT",
        body: { language: next },
      });
      if (user.value)
        user.value.language = saved.language;
    }, () => i18n.t("settings.saveFailed.language"), value => i18n.setLocale(value));
  }

  return {
    /** The theme chosen: Light, Dark or System. */
    theme: readonly(theme),
    /** The Preference's Reduce motion, without the device's. */
    reduceMotion: readonly(reduceMotion),
    /** The language the page speaks: the one chosen, or English while nobody chose. */
    language: readonly(language),
    /** The Look chosen: Kawaii or Minimal. A component reads the Look in force through `useLook()` instead. */
    look: readonly(look),
    /** What the OS prefers, for System. Always "light" on the server. */
    systemTheme: readonly(systemTheme),
    /** Whether the device asks for reduced motion. Always false on the server. */
    deviceReducesMotion: readonly(deviceReducesMotion),
    /** Whether motion is reduced: by the device, whatever the Preference says, or by the Preference. */
    motionReduced: computed(() => motionIsReduced(reduceMotion.value, deviceReducesMotion.value)),
    setTheme,
    setReduceMotion,
    setLanguage,
    setLook,
  };
}
