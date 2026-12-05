import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { LANGUAGES, THEME_PREFERENCE } from "../../shared/constants";
import { COOKIE_MAX_AGE } from "../constants";
import { db } from "../db";
import * as schema from "../db/schema";
import env from "./env";

export const auth = betterAuth(
  {
    database: drizzleAdapter(db, { provider: "pg", schema }),

    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,

    socialProviders: {
      discord: {
        clientId: env.DISCORD_CLIENT_ID,
        clientSecret: env.DISCORD_CLIENT_SECRET,
      },
    },

    session: {
      cookieCache: { enabled: true, maxAge: COOKIE_MAX_AGE },
    },

    trustedOrigins: [env.BETTER_AUTH_URL],

    // A failed or cancelled sign-in comes back to `/` with `?error=<code>`, never to Better Auth's own error page
    // (#170). `app/plugins/sign-in-failure.client.ts` reads it.
    onAPIError: { errorURL: "/" },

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
      },
    },
  },
);

/**
 * The signed in user from Better Auth (inferred from there)
 */
export type SessionUser = typeof auth.$Infer.Session.user;
