import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { requireReleaseFiles } from "./release-files";

describe("requireReleaseFiles", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "winnies-releases-"));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("names the release files of the folder", () => {
    writeFileSync(join(dir, "0.9.0.md"), "");
    writeFileSync(join(dir, "1.0.0.md"), "");

    expect(requireReleaseFiles(dir).toSorted()).toEqual(["0.9.0.md", "1.0.0.md"]);
  });

  it("throws on a folder with no markdown file, naming the folder", () => {
    writeFileSync(join(dir, "notes.txt"), "");

    expect(() => requireReleaseFiles(dir)).toThrow(/No release file in .*winnies-releases-/);
  });

  it("throws on a missing folder", () => {
    expect(() => requireReleaseFiles(join(dir, "releases"))).toThrow(/No release file/);
  });

  it("does not count a folder whose name ends in .md", () => {
    mkdirSync(join(dir, "drafts.md"));

    expect(() => requireReleaseFiles(dir)).toThrow(/No release file/);
  });
});
