import { defineVitestConfig } from "@nuxt/test-utils/config";
import { configDefaults } from "vitest/config";

export default defineVitestConfig({
  test: {
    environment: "node",
    exclude: [
      ...configDefaults.exclude,
      // The API tests need a database and their own config (vitest.api.config.ts), the build tests a build
      // (vitest.build.config.ts), the e2e tests Playwright and the component tests a browser (vitest.components.config.ts).
      // The component tests' helpers keep their own unit tests beside them, which run here.
      "tests/!(components)/**",
      "tests/components/!(support)/**",
      // Agent worktrees (.claude/worktrees/, git-ignored) sit below this root in the main checkout, each with its own copy
      // of the unit tests. In the config because defineVitestConfig builds its projects with their own `exclude`: a CLI
      // `--exclude` only reaches the root, which has none (#339).
      ".claude/**",
    ],
  },
});
