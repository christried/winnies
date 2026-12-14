// The test harness's fixed values, in plain JavaScript so `scripts/env-test.mjs` can read them before `pnpm install`.
// `tests/support/env.ts` re-exports them and holds everything else the tests read from the environment.

/**
 * The built server under test listens here. Fixed, so BETTER_AUTH_URL (and with it the session
 * cookie's name and domain) is the same on every machine and in CI.
 */
export const TEST_SERVER_PORT = 3101;

// Not secrets: they only ever meet the throwaway test database and a server that nobody else can
// reach. The test Better Auth instance and the server under test share the secret by construction.
// Repeated in the job-level `env:` of `api-tests` and `e2e` in .github/workflows/ci.yml, which must
// match this object.
export const HARNESS_ENV = {
  BETTER_AUTH_SECRET: "winnies-test-secret-not-a-secret-0123456789",
  BETTER_AUTH_URL: `http://localhost:${TEST_SERVER_PORT}`,
  DISCORD_CLIENT_ID: "test-discord-client-id",
  DISCORD_CLIENT_SECRET: "test-discord-client-secret",
  TWITCH_CLIENT_ID: "test-twitch-client-id",
  TWITCH_CLIENT_SECRET: "test-twitch-client-secret",
  NUXT_PUBLIC_APP_URL: `http://localhost:${TEST_SERVER_PORT}`,
  NUXT_APP_SECRET: "winnies-test-app-secret-not-a-secret-0123456789",
  // 32 bytes in base64, made up for the tests (#623): the Discord webhooks of the test database are sealed with it.
  DISCORD_WEBHOOK_KEY: "d2lubmllcy10ZXN0LWRpc2NvcmQta2V5LTAxMjM0NTY=",
  // Made up (#712): the server under test sorts Games into Genres with it, and only ever sends it to the Claude stand-in
  // (`tests/support/claude-stand-in.ts`), which takes any key. Optional in the app; set here so the sorting is on.
  ANTHROPIC_API_KEY: "winnies-test-anthropic-key-not-a-secret",
};
