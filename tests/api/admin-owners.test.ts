import type { AdminOwner } from "../../shared/utils/admin-owner";
import type { SignedInOwner } from "../support/owner";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { challenge as challengeTable } from "../../server/db/schema";
import { createTestDb } from "../support/db";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { shareApiPath } from "../support/share-address";
import { api } from "./api";
import { createWinnie, expectAdminPages, expectError, expectValidationError, ISO, listAdminOwners, listAdminWinnies, postWinnie, readAdminPage, uniqueWord, winnieWith } from "./helpers";

// The admin panel's Owners (#586, spec #566 stories 44 to 48): every Owner with their name, email, join date, number of
// Winnies and role; an Admin deletes an Owner with their Winnies and Challenges, and gives or takes the role `admin`,
// never on their own account.

/**
 * The listed Owner with this id; the test database holds other tests' Owners too.
 * @param admin the Admin who reads the list
 * @param ownerId the Owner
 * @param through an Owner who joined before them, to read up to when they may be gone; none reads up to them
 * @returns the Owner as listed, or undefined when they are not
 */
async function listed(admin: SignedInOwner, ownerId: string, through = ownerId): Promise<AdminOwner | undefined> {
  return (await listAdminOwners(admin, [through])).find(owner => owner.id === ownerId);
}

/** Gives an Owner a role through the admin API. */
function setRoleOf(admin: SignedInOwner, ownerId: string, role: string): Promise<Response> {
  return api(`/api/admin/owners/${ownerId}`, {
    as: admin,
    method: "PATCH",
    json: { role },
  });
}

/**
 * Whether a Challenge is still in the database. No route reads a Challenge whose Owner is gone, so the cascade is
 * checked where it happens.
 */
async function challengeExists(challengeId: string): Promise<boolean> {
  const { db, pool } = createTestDb();
  try {
    return (await db.select({ id: challengeTable.id }).from(challengeTable).where(eq(challengeTable.id, challengeId))).length > 0;
  }
  finally {
    await pool.end();
  }
}

describe("the admin panel's list of Owners", () => {
  it("holds every Owner with their name, email, join date, number of Winnies and role", async () => {
    const admin = await signInAsAdmin("The Admin");
    const kitty = await signInAsOwner("kittyspeedruns");
    await createWinnie(kitty, "One");
    await createWinnie(kitty, "Two");
    const moth = await signInAsOwner("moth");

    const all = await listAdminOwners(admin, [kitty.user.id, moth.user.id, admin.user.id]);

    expect(all.find(owner => owner.id === kitty.user.id)).toEqual({
      id: kitty.user.id,
      name: "kittyspeedruns",
      email: kitty.user.email,
      createdAt: expect.stringMatching(ISO),
      winnieCount: 2,
      role: "user",
    });
    expect(all.find(owner => owner.id === moth.user.id)).toMatchObject({ name: "moth", winnieCount: 0, role: "user" });
    expect(all.find(owner => owner.id === admin.user.id)).toMatchObject({ name: "The Admin", role: "admin" });
  });

  it("lists the newest Owner first", async () => {
    const admin = await signInAsAdmin();
    const older = await signInAsOwner("Older");
    // Two Owners made in the same millisecond would have joined at the same moment.
    await new Promise(resolve => setTimeout(resolve, 10));
    const newer = await signInAsOwner("Newer");

    const ids = (await listAdminOwners(admin, [older.user.id, newer.user.id])).map(owner => owner.id);

    expect(ids.indexOf(newer.user.id)).toBeLessThan(ids.indexOf(older.user.id));
  });

  // Spec #808 stories 1, 2 and 6 (#832)
  it("comes in pages of 10, 25 or 50, with how many Owners there are", async () => {
    const admin = await signInAsAdmin();
    for (let owner = 0; owner < 26; owner++)
      await signInAsOwner();

    await expectAdminPages(admin, "/api/admin/owners");
  });
});

// Spec #808 stories 5, 36 and 37 (#833): the search runs on the server, over every page, the newest Owner first.
describe("searching the admin panel's Owners", () => {
  it("finds Owners by a part of their Display name or email, whatever the case, the newest first, over every page", async () => {
    const admin = await signInAsAdmin();
    const word = uniqueWord();
    const fans: SignedInOwner[] = [];
    for (let i = 0; i < 11; i++) {
      fans.push(await signInAsOwner(`Fan ${i} of ${word}`));
      // Two Owners made in the same millisecond would have joined at the same moment.
      await new Promise(resolve => setTimeout(resolve, 5));
    }
    await signInAsOwner("Nobody's word");

    const searched = {
      text: word.slice(2, 8).toUpperCase(),
    };
    const first = await readAdminPage<AdminOwner>(admin, "/api/admin/owners", searched);
    expect(first).toMatchObject({ total: 11, page: 1 });
    const second = await readAdminPage<AdminOwner>(admin, "/api/admin/owners", { ...searched, page: "2" });
    expect(second).toMatchObject({ total: 11, page: 2 });
    expect([
      ...first.rows,
      ...second.rows,
    ].map(owner => owner.id)).toEqual(fans.map(fan => fan.user.id).reverse());

    // By email: an Owner's own address, and a part of it
    const [one] = fans;
    const byEmail = await readAdminPage<AdminOwner>(admin, "/api/admin/owners", {
      text: one!.user.email.toUpperCase(),
    });
    expect(byEmail.rows.map(owner => owner.id)).toEqual([one!.user.id]);
    const part = one!.user.email.split("@")[0]!.slice(-10);
    expect((await readAdminPage<AdminOwner>(admin, "/api/admin/owners", { text: part })).rows.map(owner => owner.id)).toEqual([one!.user.id]);
    expect((await readAdminPage(admin, "/api/admin/owners", {
      text: uniqueWord(),
    })).total).toBe(0);
  });

  it("refuses a search longer than an email", async () => {
    const admin = await signInAsAdmin();

    await expectError(await api(`/api/admin/owners?text=${"a".repeat(255)}`, { as: admin }), 400, "invalid");
  });
});

describe("an Admin and another Owner's role", () => {
  it("makes another Owner an Admin, who gets into the panel at once", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner("moth");

    const answer = await setRoleOf(admin, owner.user.id, "admin");

    expect(answer.status).toBe(200);
    expect(await answer.json()).toMatchObject({ id: owner.user.id, role: "admin" });
    expect((await listed(admin, owner.user.id))?.role).toBe("admin");
    expect((await api("/api/admin/owners", { as: owner })).status).toBe(200);
  });

  it("takes the role away again, and the panel is gone for them at once", async () => {
    const admin = await signInAsAdmin();
    const other = await signInAsAdmin("Other Admin");

    const answer = await setRoleOf(admin, other.user.id, "user");

    expect(answer.status).toBe(200);
    expect((await listed(admin, other.user.id))?.role).toBe("user");
    expect((await api("/api/admin/owners", { as: other })).status).toBe(404);
  });

  it("refuses a role that is not one", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();

    await expectValidationError(await setRoleOf(admin, owner.user.id, "root"), "role", "invalid");
    expect((await listed(admin, owner.user.id))?.role).toBe("user");
  });

  it("refuses the Admin's own role, which stays", async () => {
    const admin = await signInAsAdmin();

    await expectError(await setRoleOf(admin, admin.user.id, "user"), 409, "own-account");
    expect((await listed(admin, admin.user.id))?.role).toBe("admin");
  });

  it("answers an Owner who is not there with not found", async () => {
    const admin = await signInAsAdmin();

    await expectError(await setRoleOf(admin, crypto.randomUUID(), "admin"), 404, "account-not-found");
  });
});

describe("an Admin deleting an Owner", () => {
  it("removes them with their Winnies and Challenges, and their Share Links are gone", async () => {
    const admin = await signInAsAdmin();
    // Another Owner's Winnie stays. Made first, the lists are read up to them, past where the deleted ones were.
    const bystander = await signInAsOwner("moth");
    const kept = await createWinnie(bystander, "Kept");
    const owner = await signInAsOwner("kittyspeedruns");
    const { winnie, challenges: [challenge] } = await winnieWith(owner, [
      { game: "Celeste" },
    ]);
    const other = await createWinnie(owner, "Second");

    const answer = await api(`/api/admin/owners/${owner.user.id}`, { as: admin, method: "DELETE" });

    expect(answer.status).toBe(200);
    expect(await listed(admin, owner.user.id, bystander.user.id)).toBeUndefined();
    const winnieIds = (await listAdminWinnies(admin, [kept.id])).map(listedWinnie => listedWinnie.id);
    expect(winnieIds).not.toContain(winnie.id);
    expect(winnieIds).not.toContain(other.id);
    expect(winnieIds).toContain(kept.id);
    await expectError(await api(shareApiPath(winnie)), 404, "winnie-not-found");
    expect(await challengeExists(challenge.id)).toBe(false);
    // Their session goes with them.
    expect((await api("/api/winnies", { as: owner })).ok).toBe(false);
    expect((await listed(admin, bystander.user.id))?.winnieCount).toBe(1);
  });

  it("refuses to delete the Admin's own account, which stays", async () => {
    const admin = await signInAsAdmin();
    await createWinnie(admin, "Mine");

    await expectError(await api(`/api/admin/owners/${admin.user.id}`, { as: admin, method: "DELETE" }), 409, "own-account");
    expect((await listed(admin, admin.user.id))?.winnieCount).toBe(1);
  });

  it("answers an Owner who is not there with not found", async () => {
    const admin = await signInAsAdmin();

    await expectError(await api(`/api/admin/owners/${crypto.randomUUID()}`, { as: admin, method: "DELETE" }), 404, "account-not-found");
  });
});

describe("an Admin's writes and the Quota", () => {
  it("are never refused by the Admin's own used-up Quota, since they create nothing", async () => {
    const admin = await signInAsAdmin();
    for (let i = 1; i <= 10; i++)
      await createWinnie(admin, `Winnie ${i}`);
    expect((await postWinnie(admin, { name: "Eleventh" })).status).toBe(429);
    const owner = await signInAsOwner();

    expect((await setRoleOf(admin, owner.user.id, "admin")).status).toBe(200);
    expect((await api(`/api/admin/owners/${owner.user.id}`, { as: admin, method: "DELETE" })).status).toBe(200);
  });
});
