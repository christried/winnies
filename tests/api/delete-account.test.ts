import type { SignedInOwner } from "../support/owner";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { account, avatar, challenge, creation, session, user, winnie } from "../../server/db/schema";
import { createTestDb } from "../support/db";
import { setRole, signInAgain, signInAsAdmin, signInAsOwner } from "../support/owner";
import { plainPicture } from "../support/pictures";
import { shareApiPath } from "../support/share-address";
import { api } from "./api";
import { afterResponse, createWinnie, expectError, NOT_SIGNED_IN, winnieWith } from "./helpers";

// An Owner deletes their own account on their Profile (#616, spec #602 stories 73 to 77): everything of theirs goes
// with it by the cascading foreign keys, their Share Links show Gone, the answer ends the session, and an Admin is
// refused, so that the admin panel never loses its last Admin.

const deleteAccount = (owner: Pick<SignedInOwner, "headers"> | undefined) => api("/api/user", { as: owner, method: "DELETE" });

/** How many rows of everything an account takes with it belong to this Owner, read in the database itself. */
async function rowsOf(ownerId: string) {
  const { db, pool } = createTestDb();
  try {
    const count = async (rows: Promise<unknown[]>) => (await rows).length;
    return {
      user: await count(db.select({ id: user.id }).from(user).where(eq(user.id, ownerId))),
      winnies: await count(db.select({ id: winnie.id }).from(winnie).where(eq(winnie.ownerId, ownerId))),
      challenges: await count(db.select({ id: challenge.id }).from(challenge).innerJoin(winnie, eq(challenge.winnieId, winnie.id)).where(eq(winnie.ownerId, ownerId))),
      creations: await count(db.select({ id: creation.id }).from(creation).where(eq(creation.ownerId, ownerId))),
      sessions: await count(db.select({ id: session.id }).from(session).where(eq(session.userId, ownerId))),
      accounts: await count(db.select({ id: account.id }).from(account).where(eq(account.userId, ownerId))),
      avatars: await count(db.select({ userId: avatar.userId }).from(avatar).where(eq(avatar.userId, ownerId))),
    };
  }
  finally {
    await pool.end();
  }
}

/** Gives an Owner a linked sign-in account, as Discord's sign-in leaves one; the test sign-in makes none. */
async function linkAccount(owner: SignedInOwner) {
  const { db, pool } = createTestDb();
  try {
    await db.insert(account).values({
      id: crypto.randomUUID(),
      accountId: `discord-${owner.user.id}`,
      providerId: "discord",
      userId: owner.user.id,
    });
  }
  finally {
    await pool.end();
  }
}

describe("an Owner deleting their account", () => {
  it("takes their Winnies, Challenges, Quota records, sessions, accounts and Avatar with it", async () => {
    const owner = await signInAsOwner("kittyspeedruns");
    const { winnie: first } = await winnieWith(owner, [
      { game: "Celeste" },
      { game: "Hades" },
    ]);
    await createWinnie(owner, "Second");
    await linkAccount(owner);
    // A second device's session goes too. (The test sign-in makes two sessions per sign-in, one per cookie form.)
    await signInAgain(owner);
    expect((await api("/api/user/avatar", { as: owner, method: "PUT", file: await plainPicture("png") })).status).toBe(200);
    expect(await rowsOf(owner.user.id)).toEqual({
      user: 1,
      winnies: 2,
      challenges: 2,
      // Two Winnies, two Challenges and the Avatar upload (#636)
      creations: 5,
      sessions: 4,
      accounts: 1,
      avatars: 1,
    });

    const answer = await deleteAccount(owner);

    expect(answer.status).toBe(204);
    expect(await rowsOf(owner.user.id)).toEqual({
      user: 0,
      winnies: 0,
      challenges: 0,
      creations: 0,
      sessions: 0,
      accounts: 0,
      avatars: 0,
    });
    // The Share Links show Gone.
    await expectError(await api(shareApiPath(first)), 404, "winnie-not-found");
  });

  it("leaves every other Owner's Winnies as they are", async () => {
    const owner = await signInAsOwner();
    const bystander = await signInAsOwner("moth");
    const kept = await createWinnie(bystander, "Kept");

    expect((await deleteAccount(owner)).status).toBe(204);

    expect((await rowsOf(bystander.user.id)).winnies).toBe(1);
    expect((await api(shareApiPath(kept))).status).toBe(200);
  });

  it("ends the session in its answer: the browser is signed out", async () => {
    const owner = await signInAsOwner();

    const answer = await deleteAccount(owner);

    const cleared = answer.headers.getSetCookie().filter(cookie => /^[^=]*session_token=;/.test(cookie));
    expect(cleared).toHaveLength(1);
    expect(cleared[0]).toMatch(/max-age=0/i);
    await expectError(await api("/api/winnies", {
      as: afterResponse(owner, answer),
    }), 401, NOT_SIGNED_IN);
  });

  it("refuses an Admin, whose account stays with everything in it", async () => {
    const admin = await signInAsAdmin();
    await createWinnie(admin, "Mine");

    await expectError(await deleteAccount(admin), 409, "admin-account");

    expect(await rowsOf(admin.user.id)).toMatchObject({ user: 1, winnies: 1, sessions: 2 });
    expect((await api("/api/winnies", { as: admin })).status).toBe(200);
  });

  it("counts a role given a moment ago, while the session's cookie cache still says Owner", async () => {
    const owner = await signInAsOwner();
    // The session's cookie cache now holds the Owner (server/utils/auth.ts, five minutes).
    const cached = afterResponse(owner, await api("/api/auth/get-session", { as: owner }));
    await setRole(owner, "admin");

    await expectError(await deleteAccount(cached), 409, "admin-account");

    expect(await rowsOf(owner.user.id)).toMatchObject({ user: 1 });
  });

  it("counts a role taken away a moment ago, while the session's cookie cache still says Admin", async () => {
    const admin = await signInAsAdmin();
    const cached = afterResponse(admin, await api("/api/auth/get-session", { as: admin }));
    await setRole(admin, "user");

    expect((await deleteAccount(cached)).status).toBe(204);

    expect(await rowsOf(admin.user.id)).toMatchObject({ user: 0 });
  });

  it("refuses someone signed out", async () => {
    await expectError(await deleteAccount(undefined), 401, NOT_SIGNED_IN);
  });
});
