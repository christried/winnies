import type { SignInProvider } from "../../shared/utils/sign-in-provider";
import type { SignedInOwner } from "../support/owner";
import type { ProviderProfile } from "../support/provider-sign-in";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { discordPicture, signInThrough } from "../support/provider-sign-in";
import { api } from "./api";
import { afterResponse, expectValidationError } from "./helpers";

// An Owner's Display name (#613, spec #602 stories 54 to 57): the Owner's own route writes it, trimmed, 1 to 30
// characters; a name over 30 from the first sign-in stays until it is changed; a later sign-in or a link never writes it.

async function nameOf(owner: Pick<SignedInOwner, "headers">): Promise<string> {
  const response = await api("/api/auth/get-session", { as: owner });
  expect(response.status).toBe(200);
  return (await response.json()).user.name;
}

function saveName(owner: Pick<SignedInOwner, "headers">, json: unknown) {
  return api("/api/user/name", { as: owner, method: "PUT", json });
}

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

describe("the Owner's Display name", () => {
  it("saves the name with the blanks at either end dropped, and answers it", async () => {
    const owner = await signInAsOwner("Kitty");

    const saved = await saveName(owner, { name: "  Kitty vs. the world  " });

    expect(saved.status).toBe(200);
    expect(await saved.json()).toEqual({ name: "Kitty vs. the world" });
    expect(await nameOf(owner)).toBe("Kitty vs. the world");
  });

  it("takes 1 and 30 characters", async () => {
    const owner = await signInAsOwner("Kitty");

    expect((await saveName(owner, { name: "K" })).status).toBe(200);
    expect(await nameOf(owner)).toBe("K");
    expect((await saveName(owner, {
      name: "a".repeat(30),
    })).status).toBe(200);
    expect(await nameOf(owner)).toBe("a".repeat(30));
  });

  it("refuses an empty name, one of blanks only and one over 30 characters with the field's code, and keeps the name", async () => {
    const owner = await signInAsOwner("Kitty");

    await expectValidationError(await saveName(owner, { name: "" }), "name", "name-required");
    await expectValidationError(await saveName(owner, { name: "   " }), "name", "name-required");
    await expectValidationError(await saveName(owner, {
      name: "a".repeat(31),
    }), "name", "name-too-long");
    await expectValidationError(await saveName(owner, {}), "name", "invalid");
    expect(await nameOf(owner)).toBe("Kitty");
  });

  it("is refused to a visitor", async () => {
    expect((await api("/api/user/name", {
      method: "PUT",
      json: { name: "Kitty" },
    })).status).toBe(401);
  });

  it("is read back at once by a browser holding a cached session, as the account menu reads it", async () => {
    const owner = await signInAsOwner("Kitty");
    let browser = afterResponse(owner, await api("/api/auth/get-session", { as: owner }));
    expect(await nameOf(browser)).toBe("Kitty");

    browser = afterResponse(browser, await saveName(browser, { name: "Kitty II" }));

    expect(await nameOf(browser)).toBe("Kitty II");
  });

  it("keeps a name over 30 characters from the first sign-in until it is changed", async () => {
    const long = "A name from the first sign-in, longer than thirty";
    const owner = await signInAsOwner(long);
    expect(await nameOf(owner)).toBe(long);

    expect((await saveName(owner, { name: long })).status).toBe(422);
    expect(await nameOf(owner)).toBe(long);

    expect((await saveName(owner, { name: "Short now" })).status).toBe(200);
    expect(await nameOf(owner)).toBe("Short now");
  });

  it("cannot be written past its limits through Better Auth's own update of the user", async () => {
    const owner = await signInAsOwner("Kitty");

    const answer = await api("/api/auth/update-user", {
      as: owner,
      method: "POST",
      json: {
        name: "a".repeat(200),
      },
    });

    expect(answer.ok).toBe(false);
    expect(await nameOf(owner)).toBe("Kitty");
  });

  it("stays when the Owner signs in again with the same provider", async () => {
    const onDiscord = person("discord", "Kitty");
    const first = await signInThrough("discord", onDiscord);
    expect((await saveName(first, { name: "Chosen" })).status).toBe(200);

    const again = await signInThrough("discord", { ...onDiscord, name: "Kitty renamed on Discord" });

    expect(await nameOf(again)).toBe("Chosen");
  });

  it("stays when the Owner signs in with the other provider, which links it", async () => {
    const onTwitch = person("twitch", "KittyOnTwitch");
    const first = await signInThrough("twitch", onTwitch);
    expect((await saveName(first, { name: "Chosen" })).status).toBe(200);

    const linked = await signInThrough("discord", person("discord", "Kitty", onTwitch.email));
    expect(await nameOf(linked)).toBe("Chosen");
    expect(await nameOf(await signInThrough("twitch", { ...onTwitch, name: "Renamed on Twitch" }))).toBe("Chosen");
  });
});
