import pkg from "../package.json" with { type: "json" };

export const COOKIE_MAX_AGE = 5 * 60;

/**
 * The version this build is: `package.json`'s, which the newest Release opens (`docs/release.md`). A new account has
 * seen its Release, and no account is marked as having seen one above it (What's new, #631).
 */
export const APP_VERSION = pkg.version;
