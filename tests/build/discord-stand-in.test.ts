import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DISCORD_STAND_IN_ORIGIN } from "../support/discord-stand-in";

// The Discord module posts to Discord's own hosts only (#623, spec #603): only the test build points it at the
// stand-in (`tests/support/test-build.ts`). The production build must carry neither the stand-in's origin nor the
// placeholder it would be put in, which `nuxt.config.ts` replaces with undefined. Run `pnpm build` first, then
// `pnpm test:build`; CI builds production.
const SERVER = resolve(import.meta.dirname, "../../.output/server");

const MARKERS = [DISCORD_STAND_IN_ORIGIN, "discordStandIn"];

describe("the Discord stand-in in the production build", () => {
  it.each(MARKERS)("carries no %s anywhere in .output/server", (marker) => {
    const files = readdirSync(SERVER, { recursive: true, encoding: "utf8" })
      .filter(file => !file.split(/[\\/]/).includes("node_modules") && statSync(join(SERVER, file)).isFile());
    // A missing build must fail loudly, never pass on nothing.
    expect(files.length).toBeGreaterThan(0);

    const carriers = files.filter(file => readFileSync(join(SERVER, file), "utf8").includes(marker));
    expect(carriers, `${marker} is in the build: only tests/support/test-build.ts may point the Discord module elsewhere.`).toEqual([]);
  });
});
