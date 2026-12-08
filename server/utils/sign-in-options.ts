import type { BetterAuthOptions } from "better-auth";

/** The providers' credentials, as `env.ts` validates them. */
export interface SignInCredentials {
  DISCORD_CLIENT_ID: string;
  DISCORD_CLIENT_SECRET: string;
  TWITCH_CLIENT_ID: string;
  TWITCH_CLIENT_SECRET: string;
}

/**
 * The part of the Better Auth options that says who can sign in and who is the same Owner (#574, spec #565): Discord
 * and Twitch, and one Owner per email. A sign-in whose email matches an existing Owner links to that Owner, when the
 * provider says the email is verified. The first provider's name and picture stay: Better Auth overwrites them only with
 * `updateUserInfoOnLink` or a provider's `overrideUserInfoOnSignIn`, which stay off: an Owner's Display name is theirs
 * (#613, pinned by `sign-in-options.test.ts`). Twitch gives the email, whether
 * it is verified, the display name and the picture as claims of its id token (the provider's default scopes and claims).
 *
 * An Owner who is signed in links their other provider on their Profile (#615, spec #602), also when that account's
 * email differs from their own: they have proved both accounts are theirs. That changes nothing for a sign-in, which
 * still finds its Owner by the account or by a verified email. An account that belongs to another Owner is never
 * linked, and the last account is never unlinked: both are Better Auth's own refusals, which no option here lifts.
 * Unlink asks no fresh sign-in (`session.freshAge: 0`): Better Auth would refuse it from a session older than a day.
 * Of the other endpoints that check one, `/list-sessions` is one the app never calls and `/delete-user` is off
 * (Delete account is the app's own route, #616).
 *
 * A pure module, so the API tests sign in through the same options without the providers (`tests/support/provider-sign-in.ts`).
 *
 * @param credentials the two applications' ids and secrets
 * @returns `socialProviders`, `account` and the session's `freshAge` for `betterAuth`
 */
export function signInOptions(credentials: SignInCredentials) {
  return {
    socialProviders: {
      discord: {
        clientId: credentials.DISCORD_CLIENT_ID,
        clientSecret: credentials.DISCORD_CLIENT_SECRET,
      },
      twitch: {
        clientId: credentials.TWITCH_CLIENT_ID,
        clientSecret: credentials.TWITCH_CLIENT_SECRET,
      },
    },
    account: {
      // No `trustedProviders`: a trusted provider skips the check of the provider's own `email_verified`, which would
      // let an account with someone else's unverified email take over that person's Owner. Without it Better Auth
      // links only when the provider says the email is verified.
      accountLinking: {
        enabled: true,
        // Only for a link an Owner starts while signed in (Better Auth's `/link-social`).
        allowDifferentEmails: true,
      },
    },
    session: {
      freshAge: 0,
    },
  } satisfies Pick<BetterAuthOptions, "socialProviders" | "account" | "session">;
}
