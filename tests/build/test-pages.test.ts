import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BROKEN_RENDER_PATH } from "../support/test-pages";

// The pages of tests/support/test-pages.ts (a render that always fails, for the 500's tests) belong to the server under
// test alone: `startTestServer` adds them to its own build. The production build must carry neither the route nor the
// page. Run `pnpm build` first, then `pnpm test:build`; CI builds production.
const OUTPUT = resolve(import.meta.dirname, "../../.output");

// The route, and the sentence the page throws: a build that carried the page under another route would show it.
const MARKERS = [BROKEN_RENDER_PATH, "render fails on purpose"];

describe("the test pages in the production build", () => {
  it.each(MARKERS)("carries no %s anywhere in .output", (marker) => {
    const files = readdirSync(OUTPUT, { recursive: true, encoding: "utf8" })
      .filter(file => !file.split(/\//).includes("node_modules") && statSync(join(OUTPUT, file)).isFile());
    // A missing build must fail loudly, never pass on nothing.
    expect(files.length).toBeGreaterThan(0);

    const carriers = files.filter(file => readFileSync(join(OUTPUT, file), "utf8").includes(marker));
    expect(carriers, `${marker} is in the build: only tests/support/test-server.ts may add the test pages.`).toEqual([]);
  });
});
