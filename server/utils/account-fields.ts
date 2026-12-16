import type { BetterAuthOptions } from "better-auth";
import { AVATAR_CHOICES, DEFAULT_LOOK, LANGUAGES, LOOKS, ROLES, THEME_PREFERENCE } from "../../shared/constants";

/** The fields Better Auth adds to its own user, as its options take them. */
type AdditionalFields = NonNullable<NonNullable<BetterAuthOptions["user"]>["additionalFields"]>;

/**
 * The account's own fields beyond Better Auth's (the Preference, the role, the Avatar, the Release seen): what a new
 * account starts with, and what the session hands to every page. None is the client's to write: only the app's own
 * routes under `server/api/user/` and the admin panel write them. A pure module, so the tests' sign-ins
 * (`tests/support/test-auth.ts`, `tests/support/provider-sign-in.ts`) make accounts as the app does.
 * @param currentVersion the version of this build, which a new account has seen (What's new, #631)
 * @returns `user.additionalFields` for `betterAuth`
 */
export function accountFields(currentVersion: string) {
  return {
    theme: {
      type: [...THEME_PREFERENCE],
      required: false,
      defaultValue: "system",
      input: false,
    },
    reduceMotion: {
      type: "boolean",
      required: false,
      defaultValue: false,
      input: false,
    },
    // No default: an Owner who never chose a language has none (ADR 0008).
    language: {
      type: [...LANGUAGES],
      required: false,
      input: false,
    },
    // The Look (#715): Kawaii until the Owner chooses Minimal.
    look: {
      type: [...LOOKS],
      required: false,
      defaultValue: DEFAULT_LOOK,
      input: false,
    },
    // The client can't write it (#584): Better Auth refuses the field on sign-up and on update-user.
    role: {
      type: [...ROLES],
      required: false,
      defaultValue: "user",
      input: false,
    },
    // The Avatar (#614): which one the Owner chose and their upload's content hash, so every page draws the
    // Avatar from the session. Only the Owner's own routes (`server/api/user/avatar*`) write them.
    avatar: {
      type: [...AVATAR_CHOICES],
      required: false,
      defaultValue: "sign-in",
      input: false,
    },
    avatarHash: {
      type: "string",
      required: false,
      input: false,
    },
    // What's new (#631): a new account has seen the current Release, so its first sign-in shows no dialog. An account
    // from before 1.6.2 has none (the column's own default), and is shown the newest Release only. Only the Owner's
    // route (`server/api/user/release-seen.put.ts`) and the Changelog's page load raise it.
    releaseSeen: {
      type: "string",
      required: false,
      defaultValue: currentVersion,
      input: false,
    },
  } satisfies AdditionalFields;
}
