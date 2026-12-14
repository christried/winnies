import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CLAUDE_STAND_IN_ORIGIN } from "../support/claude-stand-in";
import { HARNESS_ENV } from "../support/harness-env.mjs";

// The Claude client asks Anthropic's API only (#712, spec #655): only the test build points it at the stand-in
// (`tests/support/test-build.ts`), with the test harness's made-up key. The production build must carry neither the
// stand-in's origin, nor the placeholder it would be put in, which `nuxt.config.ts` replaces with undefined, nor the made-up
// key: the key is read at run time. Run `pnpm build` first, then `pnpm test:build`; CI builds production.
const SERVER = resolve(import.meta.dirname, "../../.output/server");

const MARKERS = [CLAUDE_STAND_IN_ORIGIN, "claudeStandIn", HARNESS_ENV.ANTHROPIC_API_KEY];

describe("the Claude stand-in in the production build", () => {
  it.each(MARKERS)("carries no %s anywhere in .output/server", (marker) => {
    const files = readdirSync(SERVER, { recursive: true, encoding: "utf8" })
      .filter(file => !file.split(/[\\/]/).includes("node_modules") && statSync(join(SERVER, file)).isFile());
    // A missing build must fail loudly, never pass on nothing.
    expect(files.length).toBeGreaterThan(0);

    const carriers = files.filter(file => readFileSync(join(SERVER, file), "utf8").includes(marker));
    expect(carriers, `${marker} is in the build: only tests/support/test-build.ts may point the Claude client elsewhere.`).toEqual([]);
  });
});
