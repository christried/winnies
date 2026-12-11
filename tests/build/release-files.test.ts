import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import process from "node:process";
import { afterAll, describe, expect, it } from "vitest";
import { releaseDate, releaseDateLabel } from "../../app/utils/changelog";

// A build with no release file fails (spec #456, #190): the Changelog cannot go out empty. So does a build with a
// Release written in one language but not in the other (#641). Nuxt Content loads `content.config.ts` when its module
// sets up, at the start of every `nuxt build` and `nuxt prepare`, and the config throws when `content/releases/<language>`
// holds no release file, or a version one language lacks. A full build of the app takes minutes, so this test runs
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
  cpSync(join(ROOT, "shared/constants.ts"), join(dir, "shared/constants.ts"));
  writeFileSync(join(dir, "nuxt.config.ts"), "export default defineNuxtConfig({ modules: [\"@nuxt/content\"], telemetry: false });\n");
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(dir, "content", path, ".."), { recursive: true });
    writeFileSync(join(dir, "content", path), text);
  }

  const run = spawnSync(process.execPath, [NUXT, "prepare", dir], {
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
  });
  return { status: run.status, output: `${run.stdout}${run.stderr}` };
}

const RELEASE = "---\nversion: 0.9.0\ndate: 2026-09-11\n---\n\nThe first public release.\n";
const RELEASE_DE = "---\nversion: 0.9.0\ndate: 2026-09-11\n---\n\nDas erste öffentliche Release.\n";

afterAll(() => rmSync(SCRATCH, { recursive: true, force: true }));

describe("a build of the Changelog's content", { timeout: 120_000 }, () => {
  it("fails when content/releases holds no release file", () => {
    const { status, output } = prepareWith({
      "whats-next/en.md": "Plans.\n",
      "releases/en/notes.txt": "Not a release.\n",
      "releases/de/notes.txt": "Kein Release.\n",
    });

    expect(status).not.toBe(0);
    expect(output).toMatch(/No release file in .*content\/releases/);
  });

  it("fails when a version exists in English only, naming it and the language it lacks", () => {
    const { status, output } = prepareWith({
      "releases/en/0.9.0.md": RELEASE,
      "releases/en/1.0.0.md": RELEASE.replace("0.9.0", "1.0.0"),
      "releases/de/0.9.0.md": RELEASE_DE,
    });

    expect(status).not.toBe(0);
    expect(output).toMatch(/lacks 1\.0\.0 in de/);
  });

  it("goes through with each Release in both languages and no What's next? file", () => {
    const { status, output } = prepareWith({ "releases/en/0.9.0.md": RELEASE, "releases/de/0.9.0.md": RELEASE_DE });

    expect(status, output).toBe(0);
  });
});

// The files this repository ships, one folder per language (#641). The Changelog reads the version and the date from
// the front matter and throws on a date that is not a calendar day, which would take the whole page down.
const RELEASES = join(ROOT, "content/releases");
const LANGUAGE_FOLDERS = ["en", "de"] as const;

/**
 * A release file's front matter field.
 * @param text the file
 * @param key the field
 * @returns its value, trimmed, or undefined
 */
function frontMatterField(text: string, key: string) {
  const [, frontMatter] = /^---\n([\s\S]*?)\n---\n/.exec(text.replaceAll("\r\n", "\n")) ?? [];
  return new RegExp(`^${key}: *(.+)$`, "m").exec(frontMatter ?? "")?.[1]?.trim();
}

/**
 * A release file's notes, without its front matter.
 * @param text the file
 * @returns the markdown under the front matter, trimmed
 */
function notesOf(text: string) {
  return text.replaceAll("\r\n", "\n").replace(/^---\n[\s\S]*?\n---\n/, "").trim();
}

// The notes are short (spec #656, #659; agent-home's `docs/release.md` § The notes): a lead of at most one sentence, at
// most 5 lines a section, each line at most 15 words (about 12 is the aim).
const MOST_LINES = 5;
const MOST_WORDS = 15;

/**
 * Where a Release's notes break the note rule.
 * @param notes the markdown under the front matter
 * @returns one message per breach, naming the lead, section or line, none when the notes keep the rule
 */
function noteRuleBreaches(notes: string): string[] {
  const breaches: string[] = [];
  const [lead = "", ...sections] = notes.replaceAll("\r\n", "\n").split(/^###? /m);
  // A sentence ends at a full stop, question or exclamation mark, a closing quote after it included, where the next one
  // starts with a capital or a quote; "Play this myself! takes Twitch" stays one sentence.
  const sentences = lead.trim().split(/(?<=[.!?…]["”“’)]?)\s+(?=[\p{Lu}"“„‘])/u).filter(Boolean);
  if (sentences.length > 1)
    breaches.push(`the lead has ${sentences.length} sentences, at most 1: "${lead.trim()}"`);
  for (const section of sections) {
    const [heading, ...rest] = section.split("\n");
    const lines = rest.map(line => line.replace(/^\s*-\s+/, "").trim()).filter(Boolean);
    if (lines.length > MOST_LINES)
      breaches.push(`the section "${heading!.trim()}" has ${lines.length} lines, at most ${MOST_LINES}`);
    for (const line of lines) {
      const words = line.split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word)).length;
      if (words > MOST_WORDS)
        breaches.push(`a line in "${heading!.trim()}" has ${words} words, at most ${MOST_WORDS}: "${line}"`);
    }
  }
  return breaches;
}

describe("the note rule", () => {
  it("lets through a one-sentence lead and short lines, at most 5 a section", () => {
    expect(noteRuleBreaches("Shorter notes, version 1.6.3, for “Play this myself!” fans.\n\n### Added\n\n- One.\n- Two.\n- Three.\n- Four.\n- Five words in this line.\n")).toEqual([]);
  });

  it("refuses a lead of two sentences, naming it", () => {
    expect(noteRuleBreaches("A first sentence. A second one.\n\n### Added\n\n- One.\n")).toEqual([
      "the lead has 2 sentences, at most 1: \"A first sentence. A second one.\"",
    ]);
  });

  it("refuses a section of 6 lines, naming it", () => {
    expect(noteRuleBreaches("Lead.\n\n### Fixed\n\n- 1\n- 2\n- 3\n- 4\n- 5\n- 6\n")).toEqual([
      "the section \"Fixed\" has 6 lines, at most 5",
    ]);
  });

  it("refuses a line of 16 words, naming it, and lets one of 15 through", () => {
    const fifteen = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen";

    expect(noteRuleBreaches(`Lead.\n\n### Changed\n\n- ${fifteen} – done\n- ${fifteen}\n`)).toEqual([
      `a line in "Changed" has 16 words, at most 15: "${fifteen} – done"`,
    ]);
  });
});

describe("the release files in content/releases", () => {
  const en = join(RELEASES, "en");
  const de = join(RELEASES, "de");
  const files = readdirSync(en).filter(name => name.endsWith(".md"));
  const everyFile = LANGUAGE_FOLDERS.flatMap(language => readdirSync(join(RELEASES, language))
    .filter(name => name.endsWith(".md"))
    .map(name => `${language}/${name}`));

  it("include 2.0.0, named Showtime, 1.7.0, named Pocket, 1.6.3, named Tidy up, 1.6.2, named Was ist neu, 1.6.1, named Feinschliff, 1.6.0, named Keep score, 1.5.0, named Make it yours, 1.4.0, named Notes, 1.3.0, named Hello, Twitch, 1.2.1, named Polish, 1.2.0, named Auf Deutsch, 1.1.4, named Front door, 1.1.3, named Snappy, 1.1.2, named Hold on, 1.1.1, named Tidy up, 1.1.0, named Play this myself!, 1.0.0, named Winniebert, and 0.9.0, named Go Live", () => {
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
      "1.6.2.md",
      "1.6.3.md",
      "1.7.0.md",
      "2.0.0.md",
    ]));
    expect(readFileSync(join(en, "2.0.0.md"), "utf8")).toMatch(/^name: Showtime$/m);
    expect(readFileSync(join(de, "2.0.0.md"), "utf8")).toMatch(/^name: Showtime$/m);
    expect(readFileSync(join(en, "1.7.0.md"), "utf8")).toMatch(/^name: Pocket$/m);
    expect(readFileSync(join(de, "1.7.0.md"), "utf8")).toMatch(/^name: Pocket$/m);
    expect(readFileSync(join(en, "1.6.3.md"), "utf8")).toMatch(/^name: Tidy up$/m);
    expect(readFileSync(join(de, "1.6.3.md"), "utf8")).toMatch(/^name: Tidy up$/m);
    expect(readFileSync(join(en, "1.6.2.md"), "utf8")).toMatch(/^name: Was ist neu$/m);
    expect(readFileSync(join(en, "1.6.1.md"), "utf8")).toMatch(/^name: Feinschliff$/m);
    expect(readFileSync(join(en, "1.6.0.md"), "utf8")).toMatch(/^name: Keep score$/m);
    expect(readFileSync(join(en, "1.5.0.md"), "utf8")).toMatch(/^name: Make it yours$/m);
    expect(readFileSync(join(en, "1.4.0.md"), "utf8")).toMatch(/^name: Notes$/m);
    expect(readFileSync(join(en, "1.3.0.md"), "utf8")).toMatch(/^name: Hello, Twitch$/m);
    expect(readFileSync(join(en, "1.2.1.md"), "utf8")).toMatch(/^name: Polish$/m);
    expect(readFileSync(join(en, "1.2.0.md"), "utf8")).toMatch(/^name: Auf Deutsch$/m);
    expect(readFileSync(join(en, "1.1.4.md"), "utf8")).toMatch(/^name: Front door$/m);
    expect(readFileSync(join(en, "1.1.3.md"), "utf8")).toMatch(/^name: Snappy$/m);
    expect(readFileSync(join(en, "1.1.2.md"), "utf8")).toMatch(/^name: Hold on$/m);
    expect(readFileSync(join(en, "1.1.1.md"), "utf8")).toMatch(/^name: Tidy up$/m);
    expect(readFileSync(join(en, "1.0.0.md"), "utf8")).toMatch(/^name: Winniebert$/m);
    expect(readFileSync(join(en, "1.1.0.md"), "utf8")).toMatch(/^name: Play this myself!$/m);
    expect(readFileSync(join(en, "0.9.0.md"), "utf8")).toMatch(/^name: Go Live$/m);
  });

  it("have 2.0.0 open the version package.json carries", () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { version: string };

    expect(pkg.version).toBe("2.0.0");
    for (const language of LANGUAGE_FOLDERS)
      expect(frontMatterField(readFileSync(join(RELEASES, language, "2.0.0.md"), "utf8"), "version")).toBe("2.0.0");
  });

  it.each(files)("%s is written in German too, with the same version, date and name, and notes of its own", (name) => {
    const english = readFileSync(join(en, name), "utf8");
    const german = readFileSync(join(de, name), "utf8");

    for (const key of ["version", "date", "name"])
      expect(frontMatterField(german, key), key).toBe(frontMatterField(english, key));
    expect(notesOf(german)).not.toBe("");
    expect(notesOf(german)).not.toBe(notesOf(english));
  });

  it("have 1.1.0 describe Play this myself! for a Viewer and never name an Owner", () => {
    const text = readFileSync(join(en, "1.1.0.md"), "utf8");

    expect(text).toMatch(/^### Added$/m);
    expect(text).toMatch(/Shared View/);
    expect(text).toMatch(/sign in/i);
    expect(text).not.toMatch(/Owner/);
  });

  it("have 1.1.1 open with an intro, then sections the Changelog's lines go into", () => {
    const body = notesOf(readFileSync(join(en, "1.1.1.md"), "utf8"));

    expect(body).toMatch(/^[^#\s]/);
    expect(body).toMatch(/^### Changed$/m);
    expect(body).toMatch(/^### Removed$/m);
    expect(body).toMatch(/^### Fixed$/m);
  });

  it("have 1.1.2 open with an intro, then sections the later tickets' lines go into", () => {
    const body = notesOf(readFileSync(join(en, "1.1.2.md"), "utf8"));

    expect(body).toMatch(/^[^#\s]/);
    expect(body).toMatch(/^### Added$/m);
    expect(body).toMatch(/^### Changed$/m);
    expect(body).toMatch(/^### Removed$/m);
  });

  it.each(everyFile)("%s has no empty section on the public Changelog", (path) => {
    const body = readFileSync(join(RELEASES, path), "utf8").replaceAll("\r\n", "\n");

    // A heading followed by nothing but blank lines before the next heading or the end
    expect(body).not.toMatch(/^###? .+\n\s*(?=^###? |(?![\s\S]))/m);
  });

  it.each(everyFile)("%s keeps the note rule: a one-sentence lead, at most 5 lines a section, 15 words a line", (path) => {
    expect(noteRuleBreaches(notesOf(readFileSync(join(RELEASES, path), "utf8"))), path).toEqual([]);
  });

  it.each(everyFile)("%s carries its own version and a date the Changelog can show", (path) => {
    const text = readFileSync(join(RELEASES, path), "utf8");
    const field = (key: string) => frontMatterField(text, key);

    expect(field("version")).toBe(path.replace(/^\w+\//, "").replace(/\.md$/, ""));
    expect(field("date")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const date = releaseDate(field("date")!);
    expect(date.iso).toBe(field("date"));
    expect(releaseDateLabel(date, "en")).toMatch(/^\d{2}\/\d{2}\/\d{2}$/);
    expect(releaseDateLabel(date, "de")).toMatch(/^\d{2}\.\d{2}\.\d{2}$/);
  });
});

// What's next? (#465, #560, #641): it promises what has not shipped, and its lead line counts the items it lists, in
// English and in German. Overlay settings left it with 2.0.0, which ships them (#688).
describe.each([
  { language: "en", overlay: /Overlay settings/, lead: /^One thing is on the way, without a date\./ },
  { language: "de", overlay: /Overlay-Einstellungen/, lead: /^Eine Sache ist unterwegs, ohne Termin\./ },
])("content/whats-next/$language.md", ({ language, overlay, lead }) => {
  const text = readFileSync(join(ROOT, `content/whats-next/${language}.md`), "utf8");
  const items = text.split("\n").filter(line => line.startsWith("- "));

  it("lists the Game Modes, no longer Play this myself!, Still running? or Overlay settings, which shipped", () => {
    expect(items).toHaveLength(1);
    expect(items[0]).toMatch(/^- \*\*Game Modes\.\*\*/);
    expect(text).not.toMatch(overlay);
    expect(text).not.toMatch(/Play this myself|Selbst spielen/);
    expect(text).not.toMatch(/Still running|Läuft noch/);
  });

  it("names the four Game Modes as ideas", () => {
    for (const mode of [
      "Confirmation",
      "Gauntlet",
      "Timeboxed",
      "Cursed",
    ])
      expect(items[0]).toContain(mode);
  });

  it("leads with a line that counts one item", () => {
    expect(text).toMatch(lead);
  });
});
