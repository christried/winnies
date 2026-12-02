/** The app's public repository. The footer's GitHub link. */
export const REPO_URL = "https://github.com/christried/winnies";

/** Where Report an issue goes: the repository's choice of issue templates. */
export const REPORT_ISSUE_URL = `${REPO_URL}/issues/new/choose`;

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
