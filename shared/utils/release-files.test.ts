import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { requireReleaseFiles } from "./release-files";

const LANGUAGES = ["en", "de"] as const;

describe("requireReleaseFiles", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "winnies-releases-"));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  /**
   * Writes empty files into the folders given.
   * @param paths each file's path under the releases folder
   */
  function write(...paths: string[]) {
    for (const path of paths) {
      mkdirSync(join(dir, path, ".."), { recursive: true });
      writeFileSync(join(dir, path), "");
    }
  }

  it("names the release files every language has", () => {
    write("en/0.9.0.md", "en/1.0.0.md", "de/0.9.0.md", "de/1.0.0.md");

    expect(requireReleaseFiles(dir, LANGUAGES)).toEqual(["0.9.0.md", "1.0.0.md"]);
  });

  it("throws on a version one language lacks, naming the version and the language", () => {
    write("en/0.9.0.md", "en/1.0.0.md", "de/0.9.0.md");

    expect(() => requireReleaseFiles(dir, LANGUAGES)).toThrow(/1\.0\.0.* de\b/);
  });

  it("throws on a version only the second language has", () => {
    write("en/0.9.0.md", "de/0.9.0.md", "de/1.1.0.md");

    expect(() => requireReleaseFiles(dir, LANGUAGES)).toThrow(/1\.1\.0.* en\b/);
  });

  it("throws on a folder with no markdown file, naming the folder", () => {
    write("en/notes.txt", "de/notes.txt");

    expect(() => requireReleaseFiles(dir, LANGUAGES)).toThrow(/No release file in .*winnies-releases-/);
  });

  it("throws on a missing folder", () => {
    expect(() => requireReleaseFiles(join(dir, "releases"), LANGUAGES)).toThrow(/No release file/);
  });

  it("does not count a folder whose name ends in .md", () => {
    mkdirSync(join(dir, "en/drafts.md"), { recursive: true });
    mkdirSync(join(dir, "de/drafts.md"), { recursive: true });

    expect(() => requireReleaseFiles(dir, LANGUAGES)).toThrow(/No release file/);
  });
});
