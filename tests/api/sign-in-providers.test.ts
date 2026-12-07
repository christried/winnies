import type { SignInProvider } from "../../shared/utils/sign-in-provider";
import type { ProviderProfile, ProviderSignIn } from "../support/provider-sign-in";
import { describe, expect, inject, it } from "vitest";
import { HARNESS_ENV } from "../support/env";
import { discordPicture, signInThrough } from "../support/provider-sign-in";
import { api } from "./api";

// Sign in with Twitch beside Discord, and one Owner per email (#574, spec #565). The providers' answers are the
// test's (`tests/support/provider-sign-in.ts`); the linking is Better Auth's with the app's own options, and what an
// Owner sees afterwards is asked of the server under test.

/**
 * Someone as a provider knows them, under an id and an email no other test uses.
 * @param provider where they have the account
 * @param name the display name there
 * @param email the email there, when it is someone else's too
 * @returns the provider's profile
 */
function person(provider: SignInProvider, name: string, email?: string): ProviderProfile {
  const unique = crypto.randomUUID();
  const id = BigInt(`0x${unique.replaceAll("-", "").slice(0, 15)}`).toString();
  return {
    id,
    email: email ?? `${unique}@winnies.test`,
    emailVerified: true,
    name,
    picture: provider === "discord"
      ? discordPicture(id, "a1b2c3")
      : `https://static-cdn.jtvnw.net/jtv_user_pictures/${unique}-profile_image-300x300.png`,
  };
}

/**
 * The Owner the server under test sees behind a sign-in's cookies.
 * @param signedIn how the sign-in ended
 * @returns the Owner, or null for a browser that is not signed in
 */
async function ownerOf(signedIn: ProviderSignIn): Promise<{ id: string; name: string; image: string; email: string } | null> {
  const response = await api("/api/auth/get-session", { as: signedIn });
  expect(response.status).toBe(200);
  return (await response.json())?.user ?? null;
}

async function winnieNames(signedIn: ProviderSignIn): Promise<string[]> {
  const response = await api("/api/winnies", { as: signedIn });
  expect(response.status).toBe(200);
  return (await response.json()).map((winnie: { name: string }) => winnie.name);
}

describe("signing in with a provider", () => {
  it("sign in with Twitch leaves for Twitch's authorise address and asks for the email, the name and the picture", async () => {
    const origin = HARNESS_ENV.BETTER_AUTH_URL;
    const started = await fetch(new URL("/api/auth/sign-in/social", inject("serverUrl")), {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify({ provider: "twitch", callbackURL: "/" }),
    });

    expect(started.status).toBe(200);
    const address = new URL((await started.json()).url);
    expect(address.origin + address.pathname).toBe("https://id.twitch.tv/oauth2/authorize");
    expect(address.searchParams.get("client_id")).toBe(HARNESS_ENV.TWITCH_CLIENT_ID);
    expect(address.searchParams.get("redirect_uri")).toBe(`${origin}/api/auth/callback/twitch`);
    expect(address.searchParams.get("scope")!.split(" ").sort()).toEqual(["openid", "user:read:email"]);
    expect(Object.keys(JSON.parse(address.searchParams.get("claims")!).id_token).sort()).toEqual([
      "email",
      "email_verified",
      "picture",
      "preferred_username",
    ]);
  });

  it("a first sign-in with Twitch makes an Owner with the Twitch name and picture, and comes back to the return path", async () => {
    const onTwitch = person("twitch", "KittyOnTwitch");

    const signedIn = await signInThrough("twitch", onTwitch, "/s/some-winnie-x7k2qp?play=1");

    expect(signedIn.location).toBe("/s/some-winnie-x7k2qp?play=1");
    expect(await ownerOf(signedIn)).toMatchObject({
      name: "KittyOnTwitch",
      image: onTwitch.picture,
      email: onTwitch.email,
    });
    expect(await winnieNames(signedIn)).toEqual([]);
  });

  it("twitch under the email of a Discord Owner opens that Owner, with the name and picture from Discord", async () => {
    const onDiscord = person("discord", "Kitty");
    const onTwitch = person("twitch", "KittyOnTwitch", onDiscord.email);
    const withDiscord = await signInThrough("discord", onDiscord);
    const owner = await ownerOf(withDiscord);
    expect(owner).toMatchObject({ name: "Kitty", image: onDiscord.picture });
    expect((await api("/api/winnies", {
      as: withDiscord,
      method: "POST",
      json: { name: "Kitty vs. the world" },
    })).status).toBe(200);

    const withTwitch = await signInThrough("twitch", onTwitch);

    expect(withTwitch.location).toBe("/");
    expect(await ownerOf(withTwitch)).toEqual(owner);
    expect(await winnieNames(withTwitch)).toEqual(["Kitty vs. the world"]);
    // Either of them afterwards, and always the same Owner
    expect(await ownerOf(await signInThrough("discord", onDiscord))).toEqual(owner);
    expect(await ownerOf(await signInThrough("twitch", onTwitch))).toEqual(owner);
  });

  it("discord under the email of a Twitch Owner opens that Owner, with the name and picture from Twitch", async () => {
    const onTwitch = person("twitch", "KittyOnTwitch");
    const onDiscord = person("discord", "Kitty", onTwitch.email.toUpperCase());
    const owner = await ownerOf(await signInThrough("twitch", onTwitch));

    const withDiscord = await signInThrough("discord", onDiscord);

    expect(await ownerOf(withDiscord)).toEqual(owner);
    expect(owner).toMatchObject({ name: "KittyOnTwitch", image: onTwitch.picture });
  });

  it("a Twitch email that differs from the Discord one makes a second Owner", async () => {
    const first = await ownerOf(await signInThrough("discord", person("discord", "Kitty")));

    const second = await ownerOf(await signInThrough("twitch", person("twitch", "Kitty")));

    expect(second!.id).not.toBe(first!.id);
  });

  it("a Twitch email that Twitch has not verified does not open the Discord Owner of that email", async () => {
    const onDiscord = person("discord", "Kitty");
    const owner = await ownerOf(await signInThrough("discord", onDiscord));
    const stranger = {
      ...person("twitch", "NotKitty", onDiscord.email),
      emailVerified: false,
    };

    const refused = await signInThrough("twitch", stranger);

    // Back with an error, as any failed sign-in, and signed in as nobody
    expect(new URL(refused.location, HARNESS_ENV.BETTER_AUTH_URL).searchParams.get("error")).toBe("account_not_linked");
    expect(await ownerOf(refused)).toBeNull();
    // The Owner is as before, and Discord still opens them
    expect(await ownerOf(await signInThrough("discord", onDiscord))).toEqual(owner);
  });
});
