import { serverErrorLabel } from "~~/shared/utils/error-ref";

/** The app's public repository. The footer's GitHub link. */
export const REPO_URL = "https://github.com/christried/winnies";

/** Where Report an issue goes: the repository's choice of issue templates. */
export const REPORT_ISSUE_URL = `${REPO_URL}/issues/new/choose`;

/**
 * Report an issue on the 500 (#402): GitHub's new-issue form of the bug template, with the error and the path filled
 * in. Nothing else goes into it: no name, no Winnie, no query string.
 *
 * @param error the error as the page shows it
 * @param error.ref the server's ref, or null for an error the browser met on its own
 * @param error.path the path the error happened on, without its query
 * @returns the address of the form
 */
export function reportIssueUrl({ ref, path }: { ref: string | null; path: string }): string {
  const error = serverErrorLabel(ref);
  const query = new URLSearchParams({
    template: "bug_report.md",
    title: `[BUG] ${error}`,
    body: `${error}\nPath: ${path}\n`,
  });
  return `${REPO_URL}/issues/new?${query}`;
}

/** The Imprint, on the maintainer's site. */
export const IMPRINT_URL = "https://christried.me/imprint.html";

/** The Privacy Policy, on the maintainer's site. */
export const PRIVACY_URL = "https://christried.me/privacy-winnies.html";

/** The three forms of the nav (spec #384): an Owner with Winnies, an Owner with none, and a signed-out visitor. */
export const NAV_FORMS = ["owner", "no-winnies", "signed-out"] as const;
/** One form of the nav. */
export type NavForm = (typeof NAV_FORMS)[number];

/** The signed-in Owner as the nav draws them: the session's name and Discord picture. */
export interface NavUser {
  name: string;
  image?: string | null;
}

/**
 * The letter the avatar draws when there is no picture.
 *
 * @param name the Owner's name
 * @returns its first character, upper case; an empty name gives an empty string
 */
export function avatarInitial(name: string): string {
  return [
    ...name.trim(),
  ][0]?.toUpperCase() ?? "";
}
