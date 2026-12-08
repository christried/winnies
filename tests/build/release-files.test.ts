import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import process from "node:process";
import { afterAll, describe, expect, it } from "vitest";
import { releaseDate, releaseDateLabel } from "../../app/utils/changelog";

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

// The files this repository ships. The Changelog reads the version and the date from the front matter and throws on a
// date that is not a calendar day, which would take the whole page down.
describe("the release files in content/releases", () => {
  const dir = join(ROOT, "content/releases");
  const files = readdirSync(dir).filter(name => name.endsWith(".md"));

  it("include 1.6.1, named Feinschliff, 1.6.0, named Keep score, 1.5.0, named Make it yours, 1.4.0, named Notes, 1.3.0, named Hello, Twitch, 1.2.1, named Polish, 1.2.0, named Auf Deutsch, 1.1.4, named Front door, 1.1.3, named Snappy, 1.1.2, named Hold on, 1.1.1, named Tidy up, 1.1.0, named Play this myself!, 1.0.0, named Winniebert, and 0.9.0, named Go Live", () => {
    expect(files).toEqual(expect.arrayContaining([
      "0.9.0.md",
      "1.0.0.md",
      "1.1.0.md",
      "1.1.1.md",
      "1.1.2.md",
      "1.1.3.md",
      "1.1.4.md",
      "1.2.0.md",
      "1.2.1.md",
      "1.3.0.md",
      "1.4.0.md",
      "1.5.0.md",
      "1.6.0.md",
      "1.6.1.md",
    ]));
    expect(readFileSync(join(dir, "1.6.1.md"), "utf8")).toMatch(/^name: Feinschliff$/m);
    expect(readFileSync(join(dir, "1.6.0.md"), "utf8")).toMatch(/^name: Keep score$/m);
    expect(readFileSync(join(dir, "1.5.0.md"), "utf8")).toMatch(/^name: Make it yours$/m);
    expect(readFileSync(join(dir, "1.4.0.md"), "utf8")).toMatch(/^name: Notes$/m);
    expect(readFileSync(join(dir, "1.3.0.md"), "utf8")).toMatch(/^name: Hello, Twitch$/m);
    expect(readFileSync(join(dir, "1.2.1.md"), "utf8")).toMatch(/^name: Polish$/m);
    expect(readFileSync(join(dir, "1.2.0.md"), "utf8")).toMatch(/^name: Auf Deutsch$/m);
    expect(readFileSync(join(dir, "1.1.4.md"), "utf8")).toMatch(/^name: Front door$/m);
    expect(readFileSync(join(dir, "1.1.3.md"), "utf8")).toMatch(/^name: Snappy$/m);
    expect(readFileSync(join(dir, "1.1.2.md"), "utf8")).toMatch(/^name: Hold on$/m);
    expect(readFileSync(join(dir, "1.1.1.md"), "utf8")).toMatch(/^name: Tidy up$/m);
    expect(readFileSync(join(dir, "1.0.0.md"), "utf8")).toMatch(/^name: Winniebert$/m);
    expect(readFileSync(join(dir, "1.1.0.md"), "utf8")).toMatch(/^name: Play this myself!$/m);
    expect(readFileSync(join(dir, "0.9.0.md"), "utf8")).toMatch(/^name: Go Live$/m);
  });

  it("have 1.1.0 describe Play this myself! for a Viewer and never name an Owner", () => {
    const text = readFileSync(join(dir, "1.1.0.md"), "utf8");

    expect(text).toMatch(/^### Added$/m);
    expect(text).toMatch(/Shared View/);
    expect(text).toMatch(/sign in/i);
    expect(text).not.toMatch(/Owner/);
  });

  it("have 1.1.1 open with an intro, then sections the Changelog's lines go into", () => {
    const text = readFileSync(join(dir, "1.1.1.md"), "utf8").replaceAll("\r\n", "\n");
    const body = text.replace(/^---\n[\s\S]*?\n---\n/, "").trim();

    expect(body).toMatch(/^[^#\s]/);
    expect(body).toMatch(/^### Changed$/m);
    expect(body).toMatch(/^### Removed$/m);
    expect(body).toMatch(/^### Fixed$/m);
  });

  it("have 1.1.2 open with an intro, then sections the later tickets' lines go into", () => {
    const text = readFileSync(join(dir, "1.1.2.md"), "utf8").replaceAll("\r\n", "\n");
    const body = text.replace(/^---\n[\s\S]*?\n---\n/, "").trim();

    expect(body).toMatch(/^[^#\s]/);
    expect(body).toMatch(/^### Added$/m);
    expect(body).toMatch(/^### Changed$/m);
    expect(body).toMatch(/^### Removed$/m);
  });

  it.each(files)("%s has no empty section on the public Changelog", (name) => {
    const body = readFileSync(join(dir, name), "utf8").replaceAll("\r\n", "\n");

    // A heading followed by nothing but blank lines before the next heading or the end
    expect(body).not.toMatch(/^###? .+\n\s*(?=^###? |(?![\s\S]))/m);
  });

  it.each(files)("%s carries its own version and a date the Changelog can show", (name) => {
    const [, frontMatter] = /^---\n([\s\S]*?)\n---\n/.exec(readFileSync(join(dir, name), "utf8").replaceAll("\r\n", "\n")) ?? [];
    const field = (key: string) => new RegExp(`^${key}: *(.+)$`, "m").exec(frontMatter ?? "")?.[1]?.trim();

    expect(field("version")).toBe(name.replace(/\.md$/, ""));
    expect(field("date")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const date = releaseDate(field("date")!);
    expect(date.iso).toBe(field("date"));
    expect(releaseDateLabel(date, "en")).toMatch(/^\d{2}\/\d{2}\/\d{2}$/);
    expect(releaseDateLabel(date, "de")).toMatch(/^\d{2}\.\d{2}\.\d{2}$/);
  });
});

// What's next? (#465, #560): it promises what has not shipped, and its lead line counts the items it lists.
describe("content/whats-next.md", () => {
  const text = readFileSync(join(ROOT, "content/whats-next.md"), "utf8");
  const items = text.split("\n").filter(line => line.startsWith("- "));

  it("lists Overlay settings and the Game Modes, no longer Play this myself! or Still running?, which shipped", () => {
    expect(items).toHaveLength(2);
    expect(items[0]).toMatch(/^- \*\*Overlay settings\.\*\*/);
    expect(items[1]).toMatch(/^- \*\*Game Modes\.\*\*/);
    expect(text).not.toMatch(/Play this myself/);
    expect(text).not.toMatch(/Still running/);
  });

  it("names the four Game Modes as ideas", () => {
    for (const mode of [
      "Confirmation",
      "Gauntlet",
      "Timeboxed",
      "Cursed",
    ])
      expect(items[1]).toContain(mode);
  });

  it("leads with a line that counts two items", () => {
    expect(text).toMatch(/^Two things are on the way, without dates\./);
  });
});
