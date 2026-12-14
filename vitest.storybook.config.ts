import path from "node:path";
import process from "node:process";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import { contextOptions, excludedTags, includedTags, VARIANTS } from "./.storybook/story-variants.ts";

// Own config, like vitest.build.config.ts: `pnpm test` reads vitest.config.ts and never sees the stories.
// The story run renders each story, runs its play function and runs axe on it, and takes no picture (ADR-0006).

// One project per variant: Storybook's plugin pins a toolbar global per project (`initialGlobals`), and leaves out the
// frame stories whose page does not exist in the variant (`excludedTags`). The German run takes the frame stories only,
// and a Minimal variant the stories tagged for Minimal (`includedTags`).
export default defineConfig({
  test: {
    projects: VARIANTS.map(({ name, globals, ...options }) => ({
      extends: false as const,
      // The root tsconfig.json only references .nuxt/tsconfig.*.json, which `nuxt prepare` writes and the `stories`
      // job (no install scripts) never runs: without this, the dependency scan fails on the missing file, nothing is
      // pre-bundled, and the first story iframe never gets ready.
      tsconfig: ".storybook/tsconfig.json",
      optimizeDeps: {
        // The scan does not find zod behind `shared/schemas` (the add row's Target check, #414): found mid-run, it is
        // optimized late and Vite reloads every story iframe, which then never gets ready.
        include: ["zod"],
        rolldownOptions: {
          tsconfig: path.resolve(".storybook/tsconfig.json"),
        },
      },
      plugins: [
        storybookTest({
          configDir: ".storybook",
          initialGlobals: globals,
          tags: {
            include: includedTags({ globals, ...options }),
            exclude: excludedTags({ globals, ...options }),
          },
        }),
        // The plugin derives its cache directory from the Storybook config alone, so projects started side by side
        // share one and stall on each other's dependency optimization.
        {
          name: "winnies:own-cache",
          config: () => ({ cacheDir: `node_modules/.cache/winnies-stories/${name}` }),
        },
      ],
      test: {
        name,
        // Vitest's browser default is 15 s. A motion story's rain waits up to about 5.3 s, on top of the render, the play
        // function and axe, with seven variants running side by side.
        testTimeout: 30_000,
        setupFiles: [".storybook/vitest.setup.ts"],
        browser: {
          enabled: true,
          // Unset, Playwright starts the Chromium it downloaded. A cloud session's container brings its own instead, and
          // WINNIES_CHROMIUM names it; the pinned image sets none.
          provider: playwright({
            launchOptions: { executablePath: process.env.WINNIES_CHROMIUM || undefined },
            // The variant that emulates the browser's own preference for reduced motion (#345); the others keep the defaults.
            contextOptions: contextOptions(options),
          }),
          headless: true,
          instances: [
            { browser: "chromium" as const },
          ],
        },
      },
    })),
  },
});
