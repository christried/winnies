import type { StorybookConfig } from "@storybook/vue3-vite";
import type { Plugin } from "vite";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { mergeConfig } from "vite";
import { nuxtConfig } from "../tests/components/nuxt/vite.ts";

const ROOT = path.resolve(import.meta.dirname, "..");

/**
 * The stories' helpers moved to the component tests (#810) and take `expect` from "vitest" there. A story keeps
 * Storybook's (`./vitest-in-the-catalog.ts`): its UI has no Vitest, and in the story run its own `expect` is the one with
 * the DOM matchers. Only the helpers' imports are pointed there; the story run's own tests keep Vitest's.
 * @returns the Vite plugin
 */
function helpersInTheCatalog(): Plugin {
  const helpers = path.join(ROOT, "tests/components/support") + path.sep;
  return {
    name: "winnies:helpers-in-the-catalog",
    enforce: "pre",
    resolveId(source, importer) {
      if (source === "vitest" && importer && path.normalize(importer.split("?")[0]!).startsWith(helpers))
        return path.join(ROOT, ".storybook/vitest-in-the-catalog.ts");
    },
  };
}

// Plain @storybook/vue3-vite, not @nuxtjs/storybook: the Nuxt module boots the app's own plugins into the preview,
// and the theme plugin rewrites `data-theme` on <html> over the toolbar's value (#264 spike).
const config: StorybookConfig = {
  stories: ["../stories/**/*.stories.ts"],
  addons: ["@storybook/addon-a11y", "@storybook/addon-vitest"],
  framework: "@storybook/vue3-vite",
  core: { disableTelemetry: true },
  // The app's components render here with their auto-imports resolved as Nuxt does (tests/components/nuxt/).
  viteFinal: config => mergeConfig(config, mergeConfig(nuxtConfig(ROOT), {
    plugins: [
      helpersInTheCatalog(),
      tailwindcss(),
    ],
    // Vue's esm-bundler build warns on every load unless these three flags are defined (Nuxt defines them for the app).
    // `define` reaches plain globals like these in the dev server, but not `import.meta.dev` (see tests/components/nuxt/import-meta.ts).
    define: {
      __VUE_OPTIONS_API__: true,
      __VUE_PROD_DEVTOOLS__: false,
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false,
    },
  })),
};

export default config;
