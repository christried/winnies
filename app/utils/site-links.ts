import { serverErrorLabel } from "~~/shared/utils/error-ref";

/** The app's public repository, where its issues are reported. */
const REPO_URL = "https://github.com/christried/winnies";

/** Where Report an issue goes (the footer, the Changelog's rail, the 404): the repository's choice of issue templates. */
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

/** The site's address as copy shows it (#191), without the scheme: the Landing's example run writes a Share Link with it. */
export const SITE_HOST = "winnies.christried.me";
