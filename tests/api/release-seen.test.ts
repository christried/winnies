import type { SignedInOwner } from "../support/owner";
import type { ProviderSignIn } from "../support/provider-sign-in";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { user } from "../../server/db/schema";
import { unseenReleases } from "../../shared/utils/release-seen";
import { createTestDb } from "../support/db";
import { signInAsOwner } from "../support/owner";
import { signInThrough } from "../support/provider-sign-in";
import { api } from "./api";
import { afterResponse, expectError, expectValidationError, NOT_SIGNED_IN, person } from "./helpers";

// What's new (#631, spec #640): the account remembers the version of the newest Release its Owner has seen, and the
// Releases above it are the ones the dialog shows (`unseenReleases`). A new account has seen the current Release; an
// account from before 1.6.2 remembers none and is shown the newest only. The dialog marks the newest it showed as seen,
// and so does opening the Changelog.

const ROOT = resolve(import.meta.dirname, "../..");
/** The version this build is: `package.json`'s, which the newest release file opens (`docs/release.md`). */
const CURRENT = (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { version: string }).version;
/** The Releases this build ships, as the Changelog lists them. */
const SHIPPED = readdirSync(join(ROOT, "content/releases/en"))
  .filter(name => name.endsWith(".md"))
  .map(name => ({
    version: name.replace(/\.md$/, ""),
  }));

/**
 * The version the account remembers, as the session hands it to every page.
 * @param owner whoever holds the session's cookies
 * @returns the version, or null for none
 */
async function releaseSeen(owner: Pick<SignedInOwner, "headers"> | ProviderSignIn): Promise<string | null> {
  const response = await api("/api/auth/get-session", { as: owner });
  expect(response.status).toBe(200);
  return (await response.json()).user.releaseSeen;
}

/**
 * The versions What's new would show the account now.
 * @param owner whoever holds the session's cookies
 * @returns the unseen Releases' versions, newest first
 */
async function unseen(owner: Pick<SignedInOwner, "headers"> | ProviderSignIn): Promise<string[]> {
  return unseenReleases(await releaseSeen(owner), SHIPPED).map(release => release.version);
}

/**
 * Leaves the account as a deployment before 1.6.2 did, or as a later Release that was rolled back: by hand, past the
 * app's own writes.
 * @param owner the Owner
 * @param version the version left behind, or none
 */
async function leaveSeen(owner: SignedInOwner, version: string | null): Promise<void> {
  const { db, pool } = createTestDb();
  try {
    await db.update(user).set({ releaseSeen: version }).where(eq(user.id, owner.user.id));
  }
  finally {
    await pool.end();
  }
}

/**
 * What's new's close: marks a version as seen.
 * @param owner whoever holds the session's cookies, or nobody
 * @param body what to send, as is
 * @returns the raw response
 */
function markSeen(owner: Pick<SignedInOwner, "headers"> | undefined, body: unknown): Promise<Response> {
  return api("/api/user/release-seen", { as: owner, method: "PUT", json: body });
}

/**
 * Marks a version as seen and checks the status.
 * @param owner the Owner
 * @param version the version
 * @returns the version the account remembers now, as the answer says
 */
async function markedSeen(owner: SignedInOwner, version: string): Promise<string> {
  const response = await markSeen(owner, { version });
  expect(response.status).toBe(200);
  return (await response.json()).releaseSeen;
}

describe("the Release an account has seen", () => {
  it("is the current one for a new account, which so has no Release unseen", async () => {
    const signedIn = await signInThrough("discord", person("discord", "Kitty"));

    expect(await releaseSeen(signedIn)).toBe(CURRENT);
    expect(await unseen(signedIn)).toEqual([]);
  });

  it("is none for an account from before 1.6.2, which is shown the newest Release only", async () => {
    const owner = await signInAsOwner();
    await leaveSeen(owner, null);

    expect(await releaseSeen(owner)).toBeNull();
    expect(await unseen(owner)).toEqual([CURRENT]);
  });
});

describe("marking a Release as seen", () => {
  it("raises the version the account remembers", async () => {
    const owner = await signInAsOwner();
    await leaveSeen(owner, null);

    expect(await markedSeen(owner, "1.5.0")).toBe("1.5.0");
    expect(await releaseSeen(owner)).toBe("1.5.0");

    expect(await markedSeen(owner, CURRENT)).toBe(CURRENT);
    expect(await releaseSeen(owner)).toBe(CURRENT);
    expect(await unseen(owner)).toEqual([]);
  });

  it("never lowers it: an older version leaves it as it was", async () => {
    const owner = await signInAsOwner();
    await leaveSeen(owner, "1.6.0");

    expect(await markedSeen(owner, "1.5.0")).toBe("1.6.0");
    expect(await releaseSeen(owner)).toBe("1.6.0");
  });

  it("compares versions by number, not by text: 0.10.0 is above 0.9.0", async () => {
    const owner = await signInAsOwner();
    await leaveSeen(owner, "0.10.0");

    expect(await markedSeen(owner, "0.9.0")).toBe("0.10.0");
  });

  it("replaces a version above the current one, as after a rollback, with the current one", async () => {
    const owner = await signInAsOwner();
    await leaveSeen(owner, "99.0.0");

    expect(await markedSeen(owner, "1.5.0")).toBe(CURRENT);
    expect(await releaseSeen(owner)).toBe(CURRENT);
  });

  it("never marks a version above the current one", async () => {
    const owner = await signInAsOwner();
    await leaveSeen(owner, null);

    expect(await markedSeen(owner, "99.0.0")).toBe(CURRENT);
  });

  it("is read back right away by a browser holding a cached session", async () => {
    const owner = await signInAsOwner();
    await leaveSeen(owner, null);
    // Better Auth caches the session, with the account's fields in it, in a cookie it hands out here.
    let browser = afterResponse(owner, await api("/api/auth/get-session", { as: owner }));
    expect(await releaseSeen(browser)).toBeNull();

    browser = afterResponse(browser, await markSeen(browser, { version: CURRENT }));

    expect(await releaseSeen(browser)).toBe(CURRENT);
  });

  it("is refused signed out", async () => {
    await expectError(await markSeen(undefined, { version: CURRENT }), 401, NOT_SIGNED_IN);
  });

  it.each([
    ["no version", {}],
    [
      "a version that is no version",
      { version: "latest" },
    ],
    [
      "a version with a part too many",
      { version: "1.6.2.1" },
    ],
  ])("refuses %s and leaves the account as it was", async (_case, body) => {
    const owner = await signInAsOwner();
    await leaveSeen(owner, "1.5.0");

    await expectValidationError(await markSeen(owner, body), "version", "invalid");
    expect(await releaseSeen(owner)).toBe("1.5.0");
  });
});

describe("opening the Changelog", () => {
  it("signed in marks the newest Release as seen, and the page's answer carries it to a cached session", async () => {
    const owner = await signInAsOwner();
    await leaveSeen(owner, "1.5.0");
    let browser = afterResponse(owner, await api("/api/auth/get-session", { as: owner }));

    const page = await api("/changelog", { as: browser });
    expect(page.status).toBe(200);
    browser = afterResponse(browser, page);

    expect(await releaseSeen(browser)).toBe(CURRENT);
    expect(await releaseSeen(owner)).toBe(CURRENT);
    expect(await unseen(owner)).toEqual([]);
  });

  it("replaces a version above the current one, as after a rollback, with the current one", async () => {
    const owner = await signInAsOwner();
    await leaveSeen(owner, "99.0.0");

    expect((await api("/changelog", { as: owner })).status).toBe(200);

    expect(await releaseSeen(owner)).toBe(CURRENT);
  });

  it("is the only page that does: the Workspace and the Profile mark nothing", async () => {
    const owner = await signInAsOwner();
    await leaveSeen(owner, null);

    expect((await api("/", { as: owner })).status).toBe(200);
    expect((await api("/profile", { as: owner })).status).toBe(200);

    expect(await releaseSeen(owner)).toBeNull();
  });

  it("signed out opens it as ever", async () => {
    expect((await api("/changelog")).status).toBe(200);
  });
});
