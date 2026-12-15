import type { Decorator, Preview } from "@storybook/vue3-vite";
import type { Look } from "../shared/constants";
import type { Variant } from "./story-variants";
import { setup } from "@storybook/vue3-vite";
import { ref } from "vue";
import { LOOK_IN_FORCE } from "../app/utils/look-in-force";
import { attributesApplied } from "../stories/support/html";
import { NuxtLinkStub } from "../tests/components/nuxt/nuxt-link";
import { i18n } from "../tests/components/support/i18n";
import "./preview.css";

/** The toolbar's Look, which every story reads through `useLook()`, as a page's components do in the app. */
const look = ref<Look>("kawaii");

/**
 * Sets the attributes the app sets, on the same elements: `data-theme`, `data-motion`, `data-look` and `lang` on <html>,
 * `data-dialect` on <body>, and tells vue-i18n the language, as the Preference tells the i18n module in the app. Workspace carries no dialect attribute, full motion no motion attribute
 * and Kawaii no Look attribute, so those three are removed, not set to a value. The real attribute is used, not `prefers-reduced-motion` emulation
 * (one variant emulates the preference: browser-prefers-reduced).
 */
const withWinniesAttributes: Decorator = (story, context) => {
  const { theme, dialect, motion, locale, look: chosenLook } = context.globals as Record<string, string>
    & Pick<Variant["globals"], "locale">;
  const root = document.documentElement;

  // A short story would end the body, and with it the dialect backdrop (blobs, dots), partway down the canvas.
  document.body.style.minHeight = "100vh";

  root.dataset.theme = theme === "dark"
    ? "dark"
    : "light";

  if (motion === "reduce")
    root.dataset.motion = "reduce";
  else
    delete root.dataset.motion;

  // A variant that names no Look is Kawaii, the default
  look.value = chosenLook === "minimal"
    ? "minimal"
    : "kawaii";
  if (look.value === "minimal")
    root.dataset.look = "minimal";
  else
    delete root.dataset.look;

  if (dialect === "broadcast" || dialect === "showcase")
    document.body.dataset.dialect = dialect;
  else
    delete document.body.dataset.dialect;

  i18n.global.locale.value = locale;
  root.lang = locale;

  attributesApplied.value++;
  return story();
};

// A story renders the app's own components without the Nuxt app, so a name Storybook has no stand-in for (NuxtLink,
// ClientOnly, a module's component or directive) is not resolved, and Vue only warns. That would draw a story with a
// hole in it and pass, so those two warnings throw; every other warning goes to the console as before.
const UNRESOLVED = /^Failed to resolve (?:component|directive): /;

setup((app) => {
  // The one Nuxt component a story may render: the shell links with it (`tests/components/nuxt/nuxt-link.ts`).
  app.component("NuxtLink", NuxtLinkStub);
  // `$t` and `useI18n` over the app's message files: a component words itself in a story as it does in the app.
  app.use(i18n);
  // The Look in force, as the Preference plugin provides it in the app
  app.provide(LOOK_IN_FORCE, look);
  app.config.warnHandler = (message, _instance, trace) => {
    if (UNRESOLVED.test(message))
      throw new Error(`${message}\nA story renders without the Nuxt app: a component in it can use only what tests/components/nuxt/ resolves. Add a stub there, or take a prop instead of the Nuxt component.`);
    console.warn(`[Vue warn]: ${message}${trace}`);
  };
});

const preview: Preview = {
  globalTypes: {
    theme: {
      description: "data-theme on <html>",
      toolbar: {
        title: "Theme",
        icon: "circlehollow",
        items: [
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
        dynamicTitle: true,
      },
    },
    dialect: {
      description: "data-dialect on <body>",
      toolbar: {
        title: "Dialect",
        icon: "paintbrush",
        items: [
          { value: "workspace", title: "Workspace" },
          { value: "broadcast", title: "Broadcast" },
          { value: "showcase", title: "Showcase" },
        ],
        dynamicTitle: true,
      },
    },
    motion: {
      description: "data-motion on <html>",
      toolbar: {
        title: "Motion",
        icon: "lightning",
        items: [
          { value: "full", title: "Full motion" },
          { value: "reduce", title: "Reduced motion" },
        ],
        dynamicTitle: true,
      },
    },
    look: {
      description: "The Look: data-look on <html>, and what useLook() reads",
      toolbar: {
        title: "Look",
        icon: "mirror",
        items: [
          { value: "kawaii", title: "Kawaii" },
          { value: "minimal", title: "Minimal" },
        ],
        dynamicTitle: true,
      },
    },
    locale: {
      description: "The language: vue-i18n's locale and lang on <html>",
      toolbar: {
        title: "Language",
        icon: "globe",
        items: [
          { value: "en", title: "English" },
          { value: "de", title: "Deutsch" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: "light",
    dialect: "workspace",
    motion: "full",
    look: "kawaii",
    locale: "en",
  },
  decorators: [withWinniesAttributes],
  parameters: {
    layout: "fullscreen",
    // the body paints --backdrop-dots; Storybook's own background would hide it (I1)
    backgrounds: { disable: true },
    // axe's experimental check that a control's accessible name starts with the words it shows is on too (#549): a
    // German name can drift from its visible text, as the wordmark's "winnies, zur Startseite" must start with "winnies".
    a11y: {
      test: "error",
      options: {
        rules: {
          "label-content-name-mismatch": { enabled: true },
        },
      },
    },
  },
};

export default preview;
