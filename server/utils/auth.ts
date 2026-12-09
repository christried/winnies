import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { APP_VERSION, COOKIE_MAX_AGE } from "../constants";
import { db } from "../db";
import * as schema from "../db/schema";
import { accountFields } from "./account-fields";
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
      additionalFields: accountFields(APP_VERSION),
    },
  },
);

/**
 * The signed in user from Better Auth (inferred from there)
 */
export type SessionUser = typeof auth.$Infer.Session.user;
