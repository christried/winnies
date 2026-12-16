import { CLAUDE_STAND_IN_ORIGIN } from "./claude-stand-in";
import { DISCORD_STAND_IN_ORIGIN } from "./discord-stand-in";
import { testPagesConfig } from "./test-pages";

// What the server under test's build has that no shipped build has. `startTestServer` hands it to the test build as a
// Nuxt config override; no shipped build reads this file.
// - The test pages (`tests/support/test-pages.ts`).
// - The Discord stand-in (#623): the Discord module posts to `tests/support/discord-stand-in.ts` instead of Discord.
//   `nuxt.config.ts` replaces `import.meta.discordStandIn` with undefined; here, once the config is resolved, the stand-in's
//   origin takes its place, so even a test that forgot the stand-in never reaches Discord.
//   `tests/build/discord-stand-in.test.ts` checks the production build carries no stand-in.
// - The Claude stand-in (#712): the Claude client asks `tests/support/claude-stand-in.ts` instead of Anthropic, the same
//   way: `import.meta.claudeStandIn` is undefined in every other build, and `tests/build/claude-stand-in.test.ts` checks
//   the production build carries neither it nor the test key.

/** The Nuxt config override of the test build. */
export const testBuildConfig = {
  hooks: {
    ...testPagesConfig.hooks,
    // Typed `object`: the tests' Nuxt types do not know Nitro's `replace`.
    "nitro:config": (config: object) => {
      const nitro = config as { replace?: Record<string, string> };
      nitro.replace = {
        ...nitro.replace,
        "import.meta.discordStandIn": JSON.stringify(DISCORD_STAND_IN_ORIGIN),
        "import.meta.claudeStandIn": JSON.stringify(CLAUDE_STAND_IN_ORIGIN),
      };
    },
  },
};
