import type { SignedInOwner } from "../support/owner";
import type { WinnieRow } from "../support/rows";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { copyApiPath, shareApiPath } from "../support/share-address";
import { api } from "./api";
import { challengeTimerOk, createChallenge, deleteChallenge, duplicateChallenge, ISO, patchChallenge, readWinnie, setCount, winnieTimer, winnieWith } from "./helpers";

// Last played (#569, spec #564): set by every write that starts or stops the Total Timer or makes the Winnie Complete, and by nothing else.

async function lastPlayed(owner: SignedInOwner, winnieId: string): Promise<string | null> {
  return (await readWinnie(owner, winnieId)).lastPlayedAt;
}

async function ok(response: Promise<Response>): Promise<void> {
  expect((await response).ok).toBe(true);
}

describe("last played", () => {
  it("is empty on a new Winnie and stays empty while Challenges are added", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);

    expect(await lastPlayed(owner, winnie.id)).toBeNull();
  });

  it("is set by starting the Winnie, and a start of a Running Winnie leaves it", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);

    await ok(winnieTimer(owner, winnie.id, "start"));
    const started = await readWinnie(owner, winnie.id);
    expect(started.lastPlayedAt).toMatch(ISO);
    expect(started.lastPlayedAt).toBe(started.totalRunningSince);

    await ok(winnieTimer(owner, winnie.id, "start"));
    expect(await lastPlayed(owner, winnie.id)).toBe(started.lastPlayedAt);
  });

  it("is not set by a start that starts nothing", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, []);

    await ok(winnieTimer(owner, winnie.id, "start"));

    expect(await lastPlayed(owner, winnie.id)).toBeNull();
  });

  it("is set by starting a Challenge Timer while the Total Timer is stopped, and left by one while it runs", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
    ]);

    await challengeTimerOk(owner, c1.id, "start");
    const started = await readWinnie(owner, winnie.id);
    expect(started.lastPlayedAt).toMatch(ISO);
    expect(started.lastPlayedAt).toBe(started.totalRunningSince);

    // The Total Timer runs already: neither another Challenge Timer nor stopping one starts or stops it
    await challengeTimerOk(owner, c2.id, "start");
    await challengeTimerOk(owner, c1.id, "stop");
    expect(await lastPlayed(owner, winnie.id)).toBe(started.lastPlayedAt);
  });

  it("is set by pausing the Winnie, and a pause of a Paused Winnie leaves it", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);
    await ok(winnieTimer(owner, winnie.id, "start"));
    const started = await lastPlayed(owner, winnie.id);

    await ok(winnieTimer(owner, winnie.id, "stop"));
    const paused = await lastPlayed(owner, winnie.id);
    expect(paused).toMatch(ISO);
    expect(Date.parse(paused!)).toBeGreaterThan(Date.parse(started!));

    await ok(winnieTimer(owner, winnie.id, "stop"));
    expect(await lastPlayed(owner, winnie.id)).toBe(paused);
  });

  it("is set when winning the last Challenge makes a Running Winnie Complete", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
    ]);
    await ok(winnieTimer(owner, winnie.id, "start"));
    const started = await lastPlayed(owner, winnie.id);

    // Winning one of two neither starts nor stops the Total Timer
    await ok(patchChallenge(owner, c1.id, { status: "won" }));
    expect(await lastPlayed(owner, winnie.id)).toBe(started);

    await ok(patchChallenge(owner, c2.id, { status: "won" }));
    const complete = await readWinnie(owner, winnie.id);
    expect(complete.totalRunningSince).toBeNull();
    expect(Date.parse(complete.lastPlayedAt!)).toBeGreaterThan(Date.parse(started!));
  });

  it("is set when a Counter reaching its Target makes a Running Winnie Complete", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [counter] } = await winnieWith(owner, [
      { game: "Counter", target: 2 },
    ]);
    await ok(winnieTimer(owner, winnie.id, "start"));
    const started = await lastPlayed(owner, winnie.id);

    await ok(setCount(owner, counter.id, 1));
    expect(await lastPlayed(owner, winnie.id)).toBe(started);

    await ok(setCount(owner, counter.id, 2));
    const complete = await readWinnie(owner, winnie.id);
    expect(complete.totalRunningSince).toBeNull();
    expect(Date.parse(complete.lastPlayedAt!)).toBeGreaterThan(Date.parse(started!));
  });

  it("is set when deleting the last Open Challenge makes a Running Winnie Complete", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
    ]);
    await ok(winnieTimer(owner, winnie.id, "start"));
    await ok(patchChallenge(owner, c1.id, { status: "won" }));
    const started = await lastPlayed(owner, winnie.id);

    await ok(deleteChallenge(owner, c2.id));

    const complete = await readWinnie(owner, winnie.id);
    expect(complete.totalRunningSince).toBeNull();
    expect(Date.parse(complete.lastPlayedAt!)).toBeGreaterThan(Date.parse(started!));
  });

  it("is set when a Winnie becomes Complete with its Total Timer stopped, also one never played", async () => {
    const owner = await signInAsOwner();
    const { winnie: neverPlayed, challenges: [only] } = await winnieWith(owner, [
      { game: "One" },
    ], "Never played");
    const { winnie: paused, challenges: [p1, p2] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
    ], "Paused");
    const { winnie: countered, challenges: [counter] } = await winnieWith(owner, [
      { game: "Counter", target: 2 },
    ], "Countered");
    const { winnie: trimmed, challenges: [t1, t2] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
    ], "Trimmed");
    await ok(winnieTimer(owner, paused.id, "start"));
    await ok(winnieTimer(owner, paused.id, "stop"));
    const pausedAt = await lastPlayed(owner, paused.id);

    // Winning the last Challenge with nothing running: a Winnie never played, and a Paused one
    await ok(patchChallenge(owner, only.id, { status: "won" }));
    const completed = await readWinnie(owner, neverPlayed.id);
    expect(completed.totalRunningSince).toBeNull();
    expect(completed.lastPlayedAt).toMatch(ISO);

    await ok(patchChallenge(owner, p1.id, { status: "won" }));
    expect(await lastPlayed(owner, paused.id)).toBe(pausedAt);
    await ok(patchChallenge(owner, p2.id, { status: "won" }));
    expect(Date.parse((await lastPlayed(owner, paused.id))!)).toBeGreaterThan(Date.parse(pausedAt!));

    // A Counter reaching its Target
    await ok(setCount(owner, counter.id, 1));
    expect(await lastPlayed(owner, countered.id)).toBeNull();
    await ok(setCount(owner, counter.id, 2));
    expect(await lastPlayed(owner, countered.id)).toMatch(ISO);

    // Deleting the last Open Challenge
    await ok(patchChallenge(owner, t1.id, { status: "won" }));
    expect(await lastPlayed(owner, trimmed.id)).toBeNull();
    await ok(deleteChallenge(owner, t2.id));
    expect(await lastPlayed(owner, trimmed.id)).toMatch(ISO);
  });

  it("is set again when a Winnie becomes Complete again, and left by writes that do not complete it", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2, counter] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
      { game: "Counter", target: 2 },
    ]);
    await ok(patchChallenge(owner, c1.id, { status: "won" }));
    await ok(patchChallenge(owner, c2.id, { status: "won" }));
    await ok(setCount(owner, counter.id, 2));
    const completedAt = await lastPlayed(owner, winnie.id);
    expect(completedAt).toMatch(ISO);

    // A Complete Winnie whose Challenges are Won, set or deleted again is not becoming Complete
    await ok(patchChallenge(owner, c1.id, { status: "won" }));
    await ok(setCount(owner, counter.id, 2));
    await ok(patchChallenge(owner, counter.id, { target: 2 }));
    await ok(deleteChallenge(owner, c2.id));
    expect(await lastPlayed(owner, winnie.id)).toBe(completedAt);

    // Reopened it is not played, Complete again it is
    await ok(patchChallenge(owner, c1.id, { status: "todo" }));
    expect(await lastPlayed(owner, winnie.id)).toBe(completedAt);
    await ok(patchChallenge(owner, c1.id, { status: "won" }));
    expect(Date.parse((await lastPlayed(owner, winnie.id))!)).toBeGreaterThan(Date.parse(completedAt!));
  });

  it("is left alone by renaming and by Challenges added, edited, moved, pinned, duplicated or deleted", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2, c3] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
      { game: "Three", target: 3 },
    ]);
    await ok(winnieTimer(owner, winnie.id, "start"));
    await ok(winnieTimer(owner, winnie.id, "stop"));
    const played = await lastPlayed(owner, winnie.id);
    expect(played).toMatch(ISO);

    await ok(api(`/api/winnies/${winnie.id}`, {
      as: owner,
      method: "PATCH",
      json: { name: "Renamed" },
    }));
    const added = await createChallenge(owner, winnie.id, { game: "Four" });
    await ok(patchChallenge(owner, c1.id, { game: "One, edited", spec: "any%" }));
    await ok(patchChallenge(owner, c2.id, { pinned: true }));
    await ok(setCount(owner, c3.id, 1));
    await ok(api(`/api/winnies/${winnie.id}/reorder`, {
      as: owner,
      method: "POST",
      json: {
        ids: [added.id, c3.id, c2.id, c1.id],
      },
    }));
    await ok(duplicateChallenge(owner, c1.id));
    await ok(deleteChallenge(owner, added.id));

    const after = await readWinnie(owner, winnie.id);
    expect(after.name).toBe("Renamed");
    expect(after.lastPlayedAt).toBe(played);
  });

  it("starts empty on a Copy, and making one leaves the original's", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);
    await ok(winnieTimer(owner, winnie.id, "start"));
    const played = await lastPlayed(owner, winnie.id);

    const duplicated = await api(`/api/winnies/${winnie.id}/duplicate`, { as: owner, method: "POST" });
    expect(duplicated.status).toBe(200);
    const copy: WinnieRow = await duplicated.json();
    const shared = await api(copyApiPath(winnie), {
      as: owner,
      method: "POST",
      json: { name: "Shared copy" },
    });
    expect(shared.status).toBe(200);
    const sharedCopy: WinnieRow = await shared.json();

    expect(copy.lastPlayedAt).toBeNull();
    expect(sharedCopy.lastPlayedAt).toBeNull();
    expect(await lastPlayed(owner, copy.id)).toBeNull();
    expect(await lastPlayed(owner, winnie.id)).toBe(played);
  });

  it("is on the Owner's list of Winnies and not on the public payload", async () => {
    const owner = await signInAsOwner();
    const { winnie: played } = await winnieWith(owner, [
      { game: "One" },
    ], "Played");
    const { winnie: fresh } = await winnieWith(owner, [
      { game: "One" },
    ], "Fresh");
    await ok(winnieTimer(owner, played.id, "start"));

    const list: { id: string; lastPlayedAt: string | null }[] = await (await api("/api/winnies", { as: owner })).json();
    expect(list.find(w => w.id === played.id)!.lastPlayedAt).toBe(await lastPlayed(owner, played.id));
    expect(list.find(w => w.id === fresh.id)).toHaveProperty("lastPlayedAt", null);

    const shared = await (await api(shareApiPath(played))).json();
    expect(Object.keys(shared.winnie)).not.toContain("lastPlayedAt");
  });
});
