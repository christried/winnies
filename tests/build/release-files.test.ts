import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import process from "node:process";
import { afterAll, describe, expect, it } from "vitest";

// A build with no release file fails (spec #456, #190): the Changelog cannot go out empty. Nuxt Content loads
// `content.config.ts` when its module sets up, at the start of every `nuxt build` and `nuxt prepare`, and the config
// throws when `content/releases` holds no release file. A full build of the app takes minutes, so this test runs
// `nuxt prepare`, the same module setup, on a small app made of the real config and the content it is given. Unlike the
// other build tests it reads no `.output`.
const ROOT = resolve(import.meta.dirname, "../..");
// Inside the repository, so the small app resolves Nuxt and Nuxt Content from its node_modules; `.cache` is git-ignored.
const SCRATCH = join(ROOT, ".cache", "release-files-test");
const NUXT = join(ROOT, "node_modules/nuxt/bin/nuxt.mjs");

/**
 * Prepares a small app with the real content config and the content given.
 * @param files the content files by path under `content/`
 * @returns the exit status and the output of `nuxt prepare`
 */
function prepareWith(files: Record<string, string>) {
  const dir = join(SCRATCH, crypto.randomUUID());
  cpSync(join(ROOT, "content.config.ts"), join(dir, "content.config.ts"));
  cpSync(join(ROOT, "shared/utils/release-files.ts"), join(dir, "shared/utils/release-files.ts"));
  writeFileSync(join(dir, "nuxt.config.ts"), "export default defineNuxtConfig({ modules: [\"@nuxt/content\"], telemetry: false });\n");
  mkdirSync(join(dir, "content/releases"), { recursive: true });
  for (const [path, text] of Object.entries(files))
    writeFileSync(join(dir, "content", path), text);

  const run = spawnSync(process.execPath, [NUXT, "prepare", dir], {
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
  });
  return { status: run.status, output: `${run.stdout}${run.stderr}` };
}

const RELEASE = "---\nversion: 0.9.0\ndate: 2026-09-11\n---\n\nThe first public release.\n";

afterAll(() => rmSync(SCRATCH, { recursive: true, force: true }));

describe("a build of the Changelog's content", { timeout: 120_000 }, () => {
  it("fails when content/releases holds no release file", () => {
    const { status, output } = prepareWith({ "whats-next.md": "Plans.\n", "releases/notes.txt": "Not a release.\n" });

    expect(status).not.toBe(0);
    expect(output).toMatch(/No release file in .*content\/releases/);
  });

  it("goes through with one release file and no What's next? file", () => {
    const { status, output } = prepareWith({ "releases/0.9.0.md": RELEASE });

    expect(status, output).toBe(0);
  });
});
