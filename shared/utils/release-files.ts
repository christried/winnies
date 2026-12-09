import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * The markdown files of one folder, by name, sorted.
 * @param dir the folder
 * @returns its `.md` files' names, none when the folder is missing
 */
function markdownFiles(dir: string): string[] {
  return existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isFile() && entry.name.endsWith(".md")).map(entry => entry.name).toSorted()
    : [];
}

/**
 * The Changelog's release files (#190, #641): one markdown file per Release and language,
 * `content/releases/<language>/<version>.md`, the same file name in every language. The content config calls this when
 * it loads, at the start of every build, so a build fails there when there is no release file at all, and the page
 * cannot go out empty (spec #456), and when a Release is written in one language but not in another (spec #640).
 * @param dir the releases folder, which holds one folder per language
 * @param languages the languages every Release is written in
 * @returns the names of the release files, the same in every language
 */
export function requireReleaseFiles(dir: string, languages: readonly string[]): string[] {
  const byLanguage = languages.map(language => ({
    language,
    files: markdownFiles(join(dir, language)),
  }));
  const all = [
    ...new Set(byLanguage.flatMap(each => each.files)),
  ].toSorted();
  if (all.length === 0)
    throw new Error(`No release file in ${dir}: the Changelog needs at least one content/releases/<language>/<version>.md.`);

  const missing = byLanguage.flatMap(({ language, files }) => all
    .filter(name => !files.includes(name))
    .map(name => `${name.replace(/\.md$/, "")} in ${language}`));
  if (missing.length > 0)
    throw new Error(`A Release is written in every language: ${dir} lacks ${missing.join(", ")}.`);
  return all;
}
