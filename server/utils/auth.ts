import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { AVATAR_CHOICES, LANGUAGES, ROLES, THEME_PREFERENCE } from "../../shared/constants";
import { COOKIE_MAX_AGE } from "../constants";
import { db } from "../db";
import * as schema from "../db/schema";
import env from "./env";
import { signInOptions } from "./sign-in-options";

const signIn = signInOptions(env);

export const auth = betterAuth(
  {
    database: drizzleAdapter(db, { provider: "pg", schema }),

    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,

    // Discord and Twitch, one Owner per email (#574), and an Unlink that asks no fresh sign-in (#615).
    ...signIn,

    session: {
      ...signIn.session,
      cookieCache: { enabled: true, maxAge: COOKIE_MAX_AGE },
    },

    trustedOrigins: [env.BETTER_AUTH_URL],

    // A failed or cancelled sign-in comes back to `/` with `?error=<code>`, never to Better Auth's own error page
    // (#170). `app/plugins/sign-in-failure.client.ts` reads it.
    onAPIError: { errorURL: "/" },

    // Better Auth's own update of the user would write any name, past the Display name's limits (#613): the account's
    // writes are the app's own routes under `server/api/user/`, each under its schema.
    disabledPaths: ["/update-user"],

    advanced: {
      database: { generateId: "uuid" },
    },

    user: {
      additionalFields: {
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
      },
    },
  },
);

/**
 * The signed in user from Better Auth (inferred from there)
 */
export type SessionUser = typeof auth.$Infer.Session.user;
