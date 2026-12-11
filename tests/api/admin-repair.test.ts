import type { AdminWinnieDetail } from "../../shared/utils/admin-winnie";
import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { shareApiPath } from "../support/share-address";
import { api } from "./api";
import { createWinnie, expectError, expectValidationError, findChallenge, listWinnies, patchChallenge, readChallenges, readWinnie, setCount, winnieTimer, winnieWith } from "./helpers";

// An Admin repairs Winnies and Challenges of any Owner (#585, spec #566 stories 35 to 43): opens a Winnie, renames and
// deletes it, edits a Challenge's game, Win Condition, Note, Target and Won, and deletes it. No ownership check and no
// Quota, by design; the same schemas and the same rules as the Owner's own writes.

/**
 * Reads a Winnie as the admin panel shows it.
 *
 * @param admin the Admin who reads it
 * @param winnieId the Winnie
 * @returns the Winnie with its Challenges
 */
async function adminRead(admin: SignedInOwner, winnieId: string): Promise<AdminWinnieDetail> {
  const response = await api(`/api/admin/winnies/${winnieId}`, { as: admin });
  expect(response.status).toBe(200);
  return response.json();
}

function adminRename(admin: SignedInOwner, winnieId: string, body: unknown): Promise<Response> {
  return api(`/api/admin/winnies/${winnieId}`, { as: admin, method: "PATCH", json: body });
}

function adminDeleteWinnie(admin: SignedInOwner, winnieId: string): Promise<Response> {
  return api(`/api/admin/winnies/${winnieId}`, { as: admin, method: "DELETE" });
}

function adminEdit(admin: SignedInOwner, challengeId: string, body: unknown): Promise<Response> {
  return api(`/api/admin/challenges/${challengeId}`, { as: admin, method: "PATCH", json: body });
}

function adminDeleteChallenge(admin: SignedInOwner, challengeId: string): Promise<Response> {
  return api(`/api/admin/challenges/${challengeId}`, { as: admin, method: "DELETE" });
}

function share(winnie: { shareCode: string }): Promise<Response> {
  return api(shareApiPath(winnie));
}

/** Lets a Total Timer run for over a second, so it counts as having run once stopped. */
async function runTotalTimer(owner: SignedInOwner, winnieId: string) {
  expect((await winnieTimer(owner, winnieId, "start")).status).toBe(200);
  await new Promise(resolve => setTimeout(resolve, 1100));
}

describe("an Admin opens a Winnie", () => {
  it("of another Owner, with its Challenges in the Owner's order: game, Win Condition, Note, Counter, Target and Won", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner("kittyspeedruns");
    const { winnie, challenges: [celeste, hades, tunic] } = await winnieWith(owner, [
      { game: "Celeste", spec: "All B-sides" },
      { game: "Hades", target: 3 },
      { game: "Tunic" },
    ], "Kitty vs. the world");
    expect((await patchChallenge(owner, celeste.id, { note: "No assist mode.\nChat decides." })).status).toBe(200);
    expect((await setCount(owner, hades.id, 2)).status).toBe(200);
    expect((await patchChallenge(owner, tunic.id, { status: "won" })).status).toBe(200);
    // The Owner's order, not the order of creation
    expect((await api(`/api/winnies/${winnie.id}/reorder`, {
      as: owner,
      method: "POST",
      json: {
        ids: [tunic.id, celeste.id, hades.id],
      },
    })).ok).toBe(true);

    const read = await adminRead(admin, winnie.id);

    expect(read).toEqual({
      id: winnie.id,
      name: "Kitty vs. the world",
      owner: { id: owner.user.id, name: "kittyspeedruns" },
      state: "not-started",
      // Its Game Mode (spec #698): a Standard Winnie has no Run of its own
      gameMode: "standard",
      runNumber: null,
      challenges: [
        {
          id: tunic.id,
          game: "Tunic",
          spec: "",
          note: null,
          count: 0,
          target: 0,
          won: true,
        },
        {
          id: celeste.id,
          game: "Celeste",
          spec: "All B-sides",
          note: "No assist mode.\nChat decides.",
          count: 0,
          target: 0,
          won: false,
        },
        {
          id: hades.id,
          game: "Hades",
          spec: "",
          note: null,
          count: 2,
          target: 3,
          won: false,
        },
      ],
    });
  });

  it("that does not exist: not found", async () => {
    const admin = await signInAsAdmin();

    await expectError(await api(`/api/admin/winnies/${crypto.randomUUID()}`, { as: admin }), 404, "winnie-not-found");
  });
});

describe("an Admin renames a Winnie", () => {
  it("of another Owner, and the Owner and the Share Link show the new name", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Typo'd nmae");

    const renamed = await adminRename(admin, winnie.id, { name: "  Fixed name  " });

    expect(renamed.status).toBe(200);
    expect((await readWinnie(owner, winnie.id)).name).toBe("Fixed name");
    expect((await (await share(winnie)).json()).winnie.name).toBe("Fixed name");
  });

  it("under the Owner's rules for a name", async () => {
    const admin = await signInAsAdmin();
    const winnie = await createWinnie(await signInAsOwner(), "Kept");

    await expectValidationError(await adminRename(admin, winnie.id, { name: "   " }), "name", "name-required");
    await expectValidationError(await adminRename(admin, winnie.id, {
      name: "W".repeat(31),
    }), "name", "name-too-long");
    expect((await adminRead(admin, winnie.id)).name).toBe("Kept");
  });

  it("that does not exist: not found", async () => {
    const admin = await signInAsAdmin();

    await expectError(await adminRename(admin, crypto.randomUUID(), { name: "Nobody's" }), 404, "winnie-not-found");
  });
});

describe("an Admin edits a Challenge", () => {
  it("of another Owner: its game, Win Condition, Note and Target, which the Owner and the Share Link show", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [challenge] } = await winnieWith(owner, [
      { game: "Celste", spec: "any%" },
    ]);

    const edited = await adminEdit(admin, challenge.id, {
      game: "Celeste",
      spec: "Any%",
      note: "  Golden strawberry counts.  ",
      target: 5,
    });

    expect(edited.status).toBe(200);
    expect(findChallenge(await readWinnie(owner, winnie.id), challenge.id)).toMatchObject({
      game: "Celeste",
      spec: "Any%",
      note: "Golden strawberry counts.",
      target: 5,
      count: 0,
      status: "todo",
    });
    const [shared] = (await (await share(winnie)).json()).winnie.challenges;
    expect(shared).toMatchObject({ game: "Celeste", note: "Golden strawberry counts.", target: 5 });
  });

  it("removes a Note and a Counter as the Owner's edit does", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [challenge] } = await winnieWith(owner, [
      { game: "Hades", target: 3 },
    ]);
    expect((await patchChallenge(owner, challenge.id, { note: "Heat 8" })).status).toBe(200);

    expect((await adminEdit(admin, challenge.id, { note: "   ", target: null })).status).toBe(200);

    expect(findChallenge(await readWinnie(owner, winnie.id), challenge.id)).toMatchObject({ note: null, target: 0 });
  });

  it("under the Owner's rules for each field", async () => {
    const admin = await signInAsAdmin();
    const { challenges: [challenge] } = await winnieWith(await signInAsOwner(), [
      { game: "Celeste" },
    ]);

    await expectValidationError(await adminEdit(admin, challenge.id, { game: "" }), "game", "game-required");
    await expectValidationError(await adminEdit(admin, challenge.id, {
      game: "G".repeat(81),
    }), "game", "game-too-long");
    await expectValidationError(await adminEdit(admin, challenge.id, {
      spec: "S".repeat(81),
    }), "spec", "spec-too-long");
    await expectValidationError(await adminEdit(admin, challenge.id, {
      note: "N".repeat(201),
    }), "note", "note-too-long");
    await expectValidationError(await adminEdit(admin, challenge.id, { target: 0 }), "target", "target-out-of-range");
    await expectValidationError(await adminEdit(admin, challenge.id, { target: 10_000 }), "target", "target-out-of-range");
    const empty = await adminEdit(admin, challenge.id, {});
    expect(empty.status).toBe(422);
    expect(await empty.text()).toContain("nothing-to-update");
  });

  it("that does not exist: not found", async () => {
    const admin = await signInAsAdmin();

    await expectError(await adminEdit(admin, crypto.randomUUID(), { game: "Nobody's" }), 404, "challenge-not-found");
  });

  describe("under the Counter and Won rules", () => {
    it("a Target lowered to the Counter wins the Challenge, and the last one completes the Winnie", async () => {
      const admin = await signInAsAdmin();
      const owner = await signInAsOwner();
      const { winnie, challenges: [challenge] } = await winnieWith(owner, [
        { game: "Hades", target: 5 },
      ]);
      expect((await setCount(owner, challenge.id, 3)).status).toBe(200);

      expect((await adminEdit(admin, challenge.id, { target: 3 })).status).toBe(200);

      const read = await adminRead(admin, winnie.id);
      expect(read.challenges[0]).toMatchObject({ count: 3, target: 3, won: true });
      expect(read.state).toBe("complete");
      expect((await readWinnie(owner, winnie.id)).firstCompletedAt).not.toBeNull();
    });

    it("won puts the Counter at its Target, and winning the last one completes the Winnie and stops its timers", async () => {
      const admin = await signInAsAdmin();
      const owner = await signInAsOwner();
      const { winnie, challenges: [counted, plain] } = await winnieWith(owner, [
        { game: "Hades", target: 5 },
        { game: "Tunic" },
      ]);
      expect((await patchChallenge(owner, plain.id, { status: "won" })).status).toBe(200);
      await runTotalTimer(owner, winnie.id);

      expect((await adminEdit(admin, counted.id, { won: true })).status).toBe(200);

      const read = await adminRead(admin, winnie.id);
      expect(read.challenges[0]).toMatchObject({ count: 5, target: 5, won: true });
      expect(read.state).toBe("complete");
      const stored = await readWinnie(owner, winnie.id);
      expect(stored.totalRunningSince).toBeNull();
      expect(stored.firstCompletedAt).not.toBeNull();
    });

    it("a Counter past its Target keeps its count: under a lowered Target, under won, and one below the Target once un-won", async () => {
      const admin = await signInAsAdmin();
      const owner = await signInAsOwner();
      const { winnie, challenges: [challenge] } = await winnieWith(owner, [
        { game: "Hades", target: 5 },
      ]);
      expect((await setCount(owner, challenge.id, 8)).status).toBe(200);

      expect((await adminEdit(admin, challenge.id, { target: 4 })).status).toBe(200);
      expect((await adminRead(admin, winnie.id)).challenges[0]).toMatchObject({ count: 8, target: 4, won: true });

      expect((await adminEdit(admin, challenge.id, { game: "Hades II", won: true })).status).toBe(200);
      expect((await adminRead(admin, winnie.id)).challenges[0]).toMatchObject({ count: 8, target: 4, won: true });

      expect((await adminEdit(admin, challenge.id, { won: false })).status).toBe(200);
      expect((await adminRead(admin, winnie.id)).challenges[0]).toMatchObject({ count: 3, target: 4, won: false });
    });

    it("un-winning puts the Counter one below its Target, and makes a Complete Winnie Paused", async () => {
      const admin = await signInAsAdmin();
      const owner = await signInAsOwner();
      const { winnie, challenges: [challenge] } = await winnieWith(owner, [
        { game: "Hades", target: 5 },
      ]);
      await runTotalTimer(owner, winnie.id);
      expect((await patchChallenge(owner, challenge.id, { status: "won" })).status).toBe(200);
      expect((await adminRead(admin, winnie.id)).state).toBe("complete");

      expect((await adminEdit(admin, challenge.id, { won: false })).status).toBe(200);

      const read = await adminRead(admin, winnie.id);
      expect(read.challenges[0]).toMatchObject({ count: 4, target: 5, won: false });
      expect(read.state).toBe("paused");
      expect((await readChallenges(owner, winnie.id))[0]!.status).not.toBe("won");
    });

    it("fields and Won in one save: the fields first, then Won", async () => {
      const admin = await signInAsAdmin();
      const owner = await signInAsOwner();
      const { winnie, challenges: [challenge] } = await winnieWith(owner, [
        { game: "Hades", target: 5 },
      ]);

      expect((await adminEdit(admin, challenge.id, {
        game: "Hades II",
        note: "Any weapon",
        target: 2,
        won: true,
      })).status).toBe(200);

      expect((await adminRead(admin, winnie.id)).challenges[0]).toMatchObject({
        game: "Hades II",
        note: "Any weapon",
        count: 2,
        target: 2,
        won: true,
      });
    });

    it("a Won it already has changes nothing", async () => {
      const admin = await signInAsAdmin();
      const owner = await signInAsOwner();
      const { winnie, challenges: [challenge] } = await winnieWith(owner, [
        { game: "Hades", target: 5 },
      ]);
      expect((await setCount(owner, challenge.id, 2)).status).toBe(200);

      expect((await adminEdit(admin, challenge.id, { won: false })).status).toBe(200);

      expect((await adminRead(admin, winnie.id)).challenges[0]).toMatchObject({ count: 2, won: false });
    });
  });
});

describe("an Admin deletes a Challenge", () => {
  it("of another Owner, which the Owner no longer has", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [kept, gone] } = await winnieWith(owner, [
      { game: "Kept" },
      { game: "Gone" },
    ]);

    expect((await adminDeleteChallenge(admin, gone.id)).status).toBe(200);

    expect((await readChallenges(owner, winnie.id)).map(c => c.id)).toEqual([kept.id]);
  });

  it("the last Open one completes the Winnie", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [won, open] } = await winnieWith(owner, [
      { game: "Won" },
      { game: "Open" },
    ]);
    expect((await patchChallenge(owner, won.id, { status: "won" })).status).toBe(200);

    expect((await adminDeleteChallenge(admin, open.id)).status).toBe(200);

    expect((await adminRead(admin, winnie.id)).state).toBe("complete");
  });

  it("that does not exist: not found", async () => {
    const admin = await signInAsAdmin();

    await expectError(await adminDeleteChallenge(admin, crypto.randomUUID()), 404, "challenge-not-found");
  });
});

describe("an Admin deletes a Winnie", () => {
  it("of another Owner, with its Challenges; the Owner no longer has it and its Share Link is Gone", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [challenge] } = await winnieWith(owner, [
      { game: "Celeste" },
    ]);
    expect((await share(winnie)).status).toBe(200);

    expect((await adminDeleteWinnie(admin, winnie.id)).status).toBe(200);

    expect((await listWinnies(owner)).map(w => w.id)).not.toContain(winnie.id);
    await expectError(await share(winnie), 404, "winnie-not-found");
    await expectError(await adminDeleteChallenge(admin, challenge.id), 404, "challenge-not-found");
  });

  it("that does not exist: not found", async () => {
    const admin = await signInAsAdmin();

    await expectError(await adminDeleteWinnie(admin, crypto.randomUUID()), 404, "winnie-not-found");
  });
});

describe("a repair over Quota", () => {
  it("succeeds: the Owner and the Admin have used up their Winnie Quota, and every write still goes through", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [edited, deleted] } = await winnieWith(owner, [
      { game: "Edited" },
      { game: "Deleted" },
    ]);
    // `MAX_WINNIES_PER_DAY` each: neither may create another.
    for (let i = 1; i < 10; i++)
      await createWinnie(owner, `Filler ${i}`);
    for (let i = 0; i < 10; i++)
      await createWinnie(admin, `Admin's ${i}`);
    expect((await api("/api/winnies", {
      as: owner,
      method: "POST",
      json: { name: "Eleventh" },
    })).status).toBe(429);
    expect((await api("/api/winnies", {
      as: admin,
      method: "POST",
      json: { name: "Eleventh" },
    })).status).toBe(429);

    expect((await adminRename(admin, winnie.id, { name: "Renamed" })).status).toBe(200);
    expect((await adminEdit(admin, edited.id, { game: "Edited again", won: true })).status).toBe(200);
    expect((await adminDeleteChallenge(admin, deleted.id)).status).toBe(200);
    expect((await adminDeleteWinnie(admin, winnie.id)).status).toBe(200);
  });
});
