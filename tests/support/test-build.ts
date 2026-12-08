import { DISCORD_STAND_IN_ORIGIN } from "./discord-stand-in";
import { testPagesConfig } from "./test-pages";

// What the server under test's build has that no shipped build has. `startTestServer` hands it to the test build as a
// Nuxt config override; no shipped build reads this file.
// - The test pages (`tests/support/test-pages.ts`).
// - The Discord stand-in (#623): the Discord module posts to `tests/support/discord-stand-in.ts` instead of Discord.
//   `nuxt.config.ts` replaces `import.meta.discordStandIn` with undefined; here the override puts the stand-in's origin
//   in its place, so even a test that forgot the stand-in never reaches Discord.
//   `tests/build/discord-stand-in.test.ts` checks the production build carries no stand-in.

/** The Nuxt config override of the test build. */
export const testBuildConfig = {
  ...testPagesConfig,
  nitro: {
    replace: {
      "import.meta.discordStandIn": JSON.stringify(DISCORD_STAND_IN_ORIGIN),
    },
  },
};
