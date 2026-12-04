import { fileURLToPath } from "node:url";

// Pages that exist only in the server under test. `startTestServer` hands `testPagesConfig` to the test build as a
// Nuxt config override; no shipped build reads this file, so no production build has these routes.

/** A page whose server render throws: the way a test reaches the server-rendered 500. */
export const BROKEN_RENDER_PATH = "/test-only/broken-render";

/** The Nuxt config override that adds the test pages to the build. */
export const testPagesConfig = {
  hooks: {
    "pages:extend": (pages: { name?: string; path: string; file?: string }[]) => {
      pages.push({
        name: "test-only-broken-render",
        path: BROKEN_RENDER_PATH,
        file: fileURLToPath(new URL("./broken-render.vue", import.meta.url)),
      });
    },
  },
};
