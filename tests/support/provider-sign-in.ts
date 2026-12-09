import type { SignInProvider } from "../../shared/utils/sign-in-provider";
import { Buffer } from "node:buffer";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { vi } from "vitest";
import { APP_VERSION } from "../../server/constants";
import * as schema from "../../server/db/schema";
import { accountFields } from "../../server/utils/account-fields";
import { signInOptions } from "../../server/utils/sign-in-options";
import { createTestDb } from "./db";
import { HARNESS_ENV } from "./env";

// A sign-in through a provider without the provider (#574). The built server under test cannot be kept from asking the
// real Discord or Twitch, so this is a Better Auth instance of the test's own, next to the same test database, with the
// app's own providers and account linking (`signInOptions`, which `server/utils/auth.ts` reads too), the account's own
// fields (`accountFields`, ditto) and the secret the server has: a session it makes is one the server under test
// accepts. Only the providers' own answers are the test's.

/** What a provider says about the person who signed in. */
export interface ProviderProfile {
  /** The provider's id of the account: digits, as both providers' ids are. */
  id: string;
  email: string;
  /** Whether the provider has verified the email. */
  emailVerified: boolean;
  /** The display name. */
  name: string;
  /** The picture's address. Discord's is made from the account's id and its avatar's hash: `discordPicture`. */
  picture: string;
}

/**
 * The address of a Discord account's picture, as Better Auth makes it from Discord's profile.
 *
 * @param id the account's id
 * @param avatar the avatar's hash
 * @returns the picture's address
 */
export function discordPicture(id: string, avatar: string): string {
  return `https://cdn.discordapp.com/avatars/${id}/${avatar}.png`;
}

const TOKEN_ENDPOINTS: Record<SignInProvider, string> = {
  discord: "https://discord.com/api/oauth2/token",
  twitch: "https://id.twitch.tv/oauth2/token",
};
// As the request spells it: the `@` of `users/@me` percent-encoded.
const DISCORD_PROFILE = "https://discord.com/api/users/%40me";

const auth = betterAuth({
  database: drizzleAdapter(createTestDb().db, { provider: "pg", schema }),
  secret: HARNESS_ENV.BETTER_AUTH_SECRET,
  baseURL: HARNESS_ENV.BETTER_AUTH_URL,
  advanced: {
    database: { generateId: "uuid" },
  },
  user: {
    additionalFields: accountFields(APP_VERSION),
  },
  ...signInOptions(HARNESS_ENV),
});

function base64Url(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
  });
}

/**
 * Answers the provider's token and profile requests with the profile, and lets every other request through.
 * Discord says who signed in at its profile address; Twitch in the id token that comes with the access token.
 *
 * @param provider the provider that answers
 * @param profile who signed in there
 * @returns the function that puts the real `fetch` back
 */
function providerAnswers(provider: SignInProvider, profile: ProviderProfile): () => void {
  const real = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request
      ? input.url
      : String(input);
    if (url.startsWith(TOKEN_ENDPOINTS[provider])) {
      return json({
        access_token: "test-access-token",
        token_type: "bearer",
        ...(provider === "twitch" && {
          id_token: [
            base64Url({ alg: "none" }),
            base64Url({
              sub: profile.id,
              email: profile.email,
              email_verified: profile.emailVerified,
              preferred_username: profile.name,
              picture: profile.picture,
            }),
            "signature",
          ].join("."),
        }),
      });
    }
    if (provider === "discord" && url.startsWith(DISCORD_PROFILE)) {
      return json({
        id: profile.id,
        email: profile.email,
        verified: profile.emailVerified,
        global_name: profile.name,
        username: profile.name.toLowerCase(),
        discriminator: "0",
        // The hash inside the picture's address
        avatar: profile.picture.split("/").at(-1)!.replace(/\.png$/, ""),
      });
    }
    return real(input, init);
  });
  return () => vi.stubGlobal("fetch", real);
}

/** How a sign-in through a provider ended. */
export interface ProviderSignIn {
  /** Where the browser is sent once the provider has answered. */
  location: string;
  /** The cookies the browser holds then, for `fetch`: the session's when the sign-in ended signed in. */
  headers: Headers;
}

/**
 * Signs in through a provider as a browser does, from the start to the provider's way back, with the provider's
 * answers given here.
 *
 * @param provider the provider to sign in with
 * @param profile who signed in there
 * @param returnTo the path to come back to, signed in
 * @returns where the browser ends up and the cookies it holds
 */
export async function signInThrough(provider: SignInProvider, profile: ProviderProfile, returnTo = "/"): Promise<ProviderSignIn> {
  const origin = HARNESS_ENV.BETTER_AUTH_URL;
  const restore = providerAnswers(provider, profile);
  try {
    const start = await auth.handler(new Request(`${origin}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify({ provider, callbackURL: returnTo }),
    }));
    const { url } = await start.json() as { url: string };
    const callback = new URL(`${origin}/api/auth/callback/${provider}`);
    callback.searchParams.set("code", "test-code");
    callback.searchParams.set("state", new URL(url).searchParams.get("state")!);
    const back = await auth.handler(new Request(callback, {
      headers: {
        cookie: cookieHeader(start),
      },
    }));
    return {
      location: back.headers.get("location") ?? "",
      headers: new Headers({
        cookie: cookieHeader(back),
      }),
    };
  }
  finally {
    restore();
  }
}

/**
 * Links a provider's account to the Owner behind a sign-in, as the Profile does (#615): from the start to the
 * provider's way back, with the provider's answers given here.
 *
 * @param provider the provider to link
 * @param profile who signed in there
 * @param signedIn the Owner's sign-in, whose cookies the browser holds
 * @param paths where the browser comes back to
 * @param paths.returnTo after a link
 * @param paths.errorTo after a refusal, which adds `error=<code>`
 * @returns where the browser ends up: the return path, or the error path with `error=<code>`
 */
export async function linkThrough(
  provider: SignInProvider,
  profile: ProviderProfile,
  signedIn: Pick<ProviderSignIn, "headers">,
  paths: { returnTo: string; errorTo: string },
): Promise<string> {
  const origin = HARNESS_ENV.BETTER_AUTH_URL;
  const session = signedIn.headers.get("cookie") ?? "";
  const restore = providerAnswers(provider, profile);
  try {
    const start = await auth.handler(new Request(`${origin}/api/auth/link-social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin, "cookie": session },
      body: JSON.stringify({ provider, callbackURL: paths.returnTo, errorCallbackURL: paths.errorTo }),
    }));
    if (!start.ok)
      throw new Error(`The link could not start: ${start.status} ${await start.text()}`);
    const { url } = await start.json() as { url: string };
    const callback = new URL(`${origin}/api/auth/callback/${provider}`);
    callback.searchParams.set("code", "test-code");
    callback.searchParams.set("state", new URL(url).searchParams.get("state")!);
    const back = await auth.handler(new Request(callback, {
      headers: {
        // The start's own cookies first: where both carry a cookie of one name, a browser holds the newer one, and
        // the first of a name is the one that counts here.
        cookie: [
          cookieHeader(start),
          session,
        ].filter(Boolean).join("; "),
      },
    }));
    return back.headers.get("location") ?? "";
  }
  finally {
    restore();
  }
}

function cookieHeader(response: Response): string {
  return response.headers.getSetCookie().map(cookie => cookie.split(";")[0]).join("; ");
}
