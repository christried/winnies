import { existsSync, readdirSync } from "node:fs";

/**
 * The Changelog's release files (#190): one markdown file per release in `content/releases`. The content config calls
 * this when it loads, at the start of every build, so a build with no release file fails there and the page cannot go
 * out empty (spec #456).
 * @param dir the releases folder
 * @returns the names of its release files
 */
export function requireReleaseFiles(dir: string): string[] {
  const files = existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isFile() && entry.name.endsWith(".md")).map(entry => entry.name)
    : [];
  if (files.length === 0)
    throw new Error(`No release file in ${dir}: the Changelog needs at least one content/releases/<version>.md.`);
  return files;
}
