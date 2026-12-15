import path from "node:path";
import process from "node:process";
import tailwindcss from "@tailwindcss/vite";
import { playwright } from "@vitest/browser-playwright";
import { mergeConfig } from "vite";
import { defineConfig } from "vitest/config";
import { nuxtConfig } from "./tests/components/nuxt/vite.ts";
import { contextOptions, TAGS, VARIANTS } from "./tests/components/support/variants.ts";

// The component run (ADR 0015): its own config, like vitest.build.config.ts, so `pnpm test` never sees it. Each test mounts
// a part of the app in Chromium, runs its steps and runs axe on it (`tests/components/support/mount.ts`), and takes no
// picture (ADR-0006).

const ROOT = import.meta.dirname;
// The root tsconfig.json only references .nuxt/tsconfig.*.json, which `nuxt prepare` writes and the `components` job (no
// install scripts) never runs: without this, the dependency scan fails on the missing file and nothing is pre-bundled.
const TSCONFIG = path.join(ROOT, "tests/components/tsconfig.json");

// One project per variant (`tests/components/support/variants.ts`): the project hands its variant to the tests
// (`inject("variant")`), and the setup file skips a test whose tags keep it out of the variant (`runsIn`).
export default defineConfig({
  test: {
    projects: VARIANTS.map(variant => mergeConfig(nuxtConfig(ROOT), {
      plugins: [
        tailwindcss(),
      ],
      // Vue's esm-bundler build warns on every load unless these three flags are defined (Nuxt defines them for the app).
      define: {
        __VUE_OPTIONS_API__: true,
        __VUE_PROD_DEVTOOLS__: false,
        __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false,
      },
      tsconfig: TSCONFIG,
      optimizeDeps: {
        // Found mid-run, a dependency is optimized late and Vite reloads the page under the running tests: zod behind
        // `shared/schemas` (the add row's Target check, #414), and what the tests and their setup import.
        include: [
          "zod",
          "vue",
          "vue-i18n",
          "@vue/test-utils",
          "@testing-library/dom",
          "@testing-library/jest-dom/matchers",
          "@testing-library/user-event",
          "axe-core",
        ],
        rolldownOptions: { tsconfig: TSCONFIG },
      },
      // Projects started side by side would share one cache and stall on each other's dependency optimization.
      cacheDir: `node_modules/.cache/winnies-components/${variant.name}`,
      test: {
        name: variant.name,
        include: ["tests/components/**/*.test.ts"],
        // The helpers' own unit tests run in `pnpm test` (vitest.config.ts).
        exclude: ["tests/components/support/**"],
        provide: { variant },
        tags: TAGS.map(name => ({ name })),
        // Vitest's browser default is 15 s. A motion test's rain waits up to about 5.3 s, on top of the mount, the steps and
        // axe, with several variants running side by side.
        testTimeout: 30_000,
        setupFiles: ["tests/components/support/setup.ts"],
        browser: {
          enabled: true,
          // Unset, Playwright starts the Chromium it downloaded. A cloud session's container brings its own instead, and
          // WINNIES_CHROMIUM names it; the pinned image sets none.
          provider: playwright({
            launchOptions: {
              executablePath: process.env.WINNIES_CHROMIUM || undefined,
              // `gc()` for the setup file, which collects the page's garbage after each test file (see there).
              args: ["--js-flags=--expose-gc"],
            },
            // The variant that emulates the browser's own preference for reduced motion (#345); the others keep the defaults.
            contextOptions: contextOptions(variant),
          }),
          headless: true,
          // No picture, not even of a failure (ADR-0006): the error and its trace say what failed.
          screenshotFailures: false,
          // The desktop the app is designed at; `mount` sets it again before each part (`viewport` of its options).
          viewport: { width: 1440, height: 900 },
          instances: [
            { browser: "chromium" as const },
          ],
        },
      },
    })),
  },
});
