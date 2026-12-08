import type { Language } from "../../shared/constants";
import { changelogReleases } from "./changelog";

/**
 * The Releases in a language, newest first (#641): the one query of the Changelog and of What's new.
 * @param language the language whose release files to read, `content/releases/<language>/`
 * @returns the release cards, newest first
 */
export async function queryReleases(language: Language) {
  return changelogReleases(await queryCollection("releases").where("path", "LIKE", `/releases/${language}/%`).all());
}
