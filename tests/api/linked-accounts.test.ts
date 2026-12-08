import type { ProviderSignIn } from "../support/provider-sign-in";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { session } from "../../server/db/schema";
import { createTestDb } from "../support/db";
import { HARNESS_ENV } from "../support/env";
import { linkThrough, signInThrough } from "../support/provider-sign-in";
import { api } from "./api";
import { ownerOf, person } from "./helpers";

// An Owner's linked accounts (#615, spec #602): Better Auth's list, link and unlink with the app's own options. The
// providers' answers are the test's (`tests/support/provider-sign-in.ts`), and so is the link's round trip, which the
// server under test would take to the real Discord or Twitch; the list and the unlink are asked of the server under test.

/** Where the Profile has a link come back to: the page, and the page with the provider it tried. */
const PATHS = { returnTo: "/profile", errorTo: "/profile?linking=twitch" };

interface ListedAccount {
  id: string;
  providerId: string;
  accountId: string;
  createdAt: string;
}

async function accountsOf(signedIn: ProviderSignIn): Promise<ListedAccount[]> {
  const response = await api("/api/auth/list-accounts", { as: signedIn });
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * Asks the server under test to unlink one of the Owner's accounts, as the Profile's Unlink does.
 * @param signedIn the Owner's sign-in
 * @param accountId the account row's id, from the list
 * @returns the raw response
 */
function unlink(signedIn: Pick<ProviderSignIn, "headers">, accountId: string): Promise<Response> {
  const headers = new Headers(signedIn.headers);
  headers.set("origin", HARNESS_ENV.BETTER_AUTH_URL);
  return api("/api/auth/unlink-account", {
    as: { headers },
    method: "POST",
    json: { accountId },
  });
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * Moves every session of an Owner back in time, as if they had signed in that long ago.
 * @param userId the Owner
 * @param ms how long ago
 */
async function ageSessionsOf(userId: string, ms: number) {
  const { db, pool } = createTestDb();
  try {
    await db.update(session).set({
      createdAt: new Date(Date.now() - ms),
    }).where(eq(session.userId, userId));
  }
  finally {
    await pool.end();
  }
}

describe("an Owner's linked accounts", () => {
  it("the list has the account the Owner signed in with, and when it was linked", async () => {
    const before = Date.now();
    const onDiscord = person("discord", "Kitty");
    const signedIn = await signInThrough("discord", onDiscord);

    const accounts = await accountsOf(signedIn);

    expect(accounts).toHaveLength(1);
    expect(accounts[0]).toMatchObject({ providerId: "discord", accountId: onDiscord.id });
    expect(Date.parse(accounts[0]!.createdAt)).toBeGreaterThanOrEqual(before - 1000);
    expect(Date.parse(accounts[0]!.createdAt)).toBeLessThanOrEqual(Date.now() + 1000);
  });

  it("the list is nobody's without a sign-in", async () => {
    expect((await api("/api/auth/list-accounts")).status).toBe(401);
  });

  it("a signed-in Owner links Twitch under another email, comes back to the Profile and stays who they were", async () => {
    const onDiscord = person("discord", "Kitty");
    const onTwitch = person("twitch", "KittyOnTwitch");
    const signedIn = await signInThrough("discord", onDiscord);
    const owner = await ownerOf(signedIn);

    const location = await linkThrough("twitch", onTwitch, signedIn, PATHS);

    expect(location).toBe("/profile");
    expect((await accountsOf(signedIn)).map(account => account.providerId).sort()).toEqual(["discord", "twitch"]);
    // The name, the picture and the email of the first sign-in stay
    expect(await ownerOf(signedIn)).toEqual(owner);
    expect(owner).toMatchObject({ name: "Kitty", image: onDiscord.picture, email: onDiscord.email });
    // Twitch opens the same Owner from now on, and makes no second one
    expect(await ownerOf(await signInThrough("twitch", onTwitch))).toEqual(owner);
  });

  it("an account that belongs to another Owner is refused, and nothing is merged", async () => {
    const onTwitch = person("twitch", "SomeoneElse");
    const other = await signInThrough("twitch", onTwitch);
    const otherOwner = await ownerOf(other);
    expect((await api("/api/winnies", {
      as: other,
      method: "POST",
      json: { name: "Theirs" },
    })).status).toBe(200);
    const signedIn = await signInThrough("discord", person("discord", "Kitty"));
    const owner = await ownerOf(signedIn);

    const location = new URL(await linkThrough("twitch", onTwitch, signedIn, PATHS), HARNESS_ENV.BETTER_AUTH_URL);

    // Back on the Profile with the refusal and the provider it tried
    expect(location.pathname).toBe("/profile");
    expect(location.searchParams.get("error")).toBe("account_already_linked_to_different_user");
    expect(location.searchParams.get("linking")).toBe("twitch");
    // Both Owners are as before: the account is still the other Owner's, with their Winnie
    expect((await accountsOf(signedIn)).map(account => account.providerId)).toEqual(["discord"]);
    expect(await ownerOf(signedIn)).toEqual(owner);
    const again = await signInThrough("twitch", onTwitch);
    expect(await ownerOf(again)).toEqual(otherOwner);
    expect((await accountsOf(again)).map(account => account.providerId)).toEqual(["twitch"]);
    const theirs = await (await api("/api/winnies", { as: again })).json();
    expect(theirs.map((winnie: { name: string }) => winnie.name)).toEqual(["Theirs"]);
    expect(await (await api("/api/winnies", { as: signedIn })).json()).toEqual([]);
  });

  it("an account whose email the provider has not verified is refused", async () => {
    const signedIn = await signInThrough("discord", person("discord", "Kitty"));
    const unverified = {
      ...person("twitch", "KittyOnTwitch"),
      emailVerified: false,
    };

    const location = new URL(await linkThrough("twitch", unverified, signedIn, PATHS), HARNESS_ENV.BETTER_AUTH_URL);

    expect(location.pathname).toBe("/profile");
    expect(location.searchParams.get("error")).toBe("unable_to_link_account");
    expect((await accountsOf(signedIn)).map(account => account.providerId)).toEqual(["discord"]);
  });

  it("the server refuses to unlink the last account", async () => {
    const onDiscord = person("discord", "Kitty");
    const signedIn = await signInThrough("discord", onDiscord);
    const [only] = await accountsOf(signedIn);

    const refused = await unlink(signedIn, only!.id);

    expect(refused.status).toBe(400);
    expect((await refused.json()).code).toBe("FAILED_TO_UNLINK_LAST_ACCOUNT");
    expect(await accountsOf(signedIn)).toHaveLength(1);
    // Discord still opens the Owner
    expect(await ownerOf(await signInThrough("discord", onDiscord))).toEqual(await ownerOf(signedIn));
  });

  it("with two linked, one is unlinked and the other one stays the way in", async () => {
    const onDiscord = person("discord", "Kitty");
    const onTwitch = person("twitch", "KittyOnTwitch");
    const signedIn = await signInThrough("discord", onDiscord);
    const owner = await ownerOf(signedIn);
    await linkThrough("twitch", onTwitch, signedIn, PATHS);
    const discord = (await accountsOf(signedIn)).find(account => account.providerId === "discord")!;

    const unlinked = await unlink(signedIn, discord.id);

    expect(unlinked.status).toBe(200);
    const left = await accountsOf(signedIn);
    expect(left.map(account => account.providerId)).toEqual(["twitch"]);
    expect(await ownerOf(await signInThrough("twitch", onTwitch))).toEqual(owner);
    // And now Twitch is the last one
    expect((await unlink(signedIn, left[0]!.id)).status).toBe(400);
  });

  it("an Owner signed in for longer than a day unlinks one of two", async () => {
    const signedIn = await signInThrough("discord", person("discord", "Kitty"));
    const owner = await ownerOf(signedIn);
    await linkThrough("twitch", person("twitch", "KittyOnTwitch"), signedIn, PATHS);
    const twitch = (await accountsOf(signedIn)).find(account => account.providerId === "twitch")!;
    // The session as the database holds it, started two days ago, without the cookie that caches it for five minutes.
    await ageSessionsOf(owner!.id, 2 * DAY);
    const cookies = signedIn.headers.get("cookie")!.split("; ").filter(pair => !pair.split("=")[0]!.endsWith("session_data"));
    const onlyToken = {
      headers: new Headers({
        cookie: cookies.join("; "),
      }),
    };

    const unlinked = await unlink(onlyToken, twitch.id);

    expect(unlinked.status).toBe(200);
    expect((await accountsOf(signedIn)).map(account => account.providerId)).toEqual(["discord"]);
  });

  it("nobody unlinks another Owner's account", async () => {
    const other = await signInThrough("twitch", person("twitch", "SomeoneElse"));
    const [theirs] = await accountsOf(other);
    const signedIn = await signInThrough("discord", person("discord", "Kitty"));
    await linkThrough("twitch", person("twitch", "KittyOnTwitch"), signedIn, PATHS);

    const refused = await unlink(signedIn, theirs!.id);

    expect(refused.status).toBe(400);
    expect(await accountsOf(other)).toHaveLength(1);
    expect(await accountsOf(signedIn)).toHaveLength(2);
  });
});
