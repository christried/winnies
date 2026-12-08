import type { SignedInOwner } from "../support/owner";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { challenge as challengeTable } from "../../server/db/schema";
import { createTestDb } from "../support/db";
import { signInAsOwner } from "../support/owner";
import { copyApiPath, shareApiPath } from "../support/share-address";
import { api } from "./api";
import { challengeTimerOk, createChallenge, createWinnie, expectError, patchChallenge, postWinnie, readChallenges, readWinnie } from "./helpers";

// Losses (#619, spec #603): on a Winnie that tracks them, a press records one Loss on a Challenge and the toast's Undo
// takes one back. Both are refused while the Winnie doesn't track Losses or the Challenge is Won, a record at 9999 and
// an undo at 0. Losses never touch Won, Complete, a timer or Last played, and a Copy's start at 0.

const { pool, db } = createTestDb();
afterAll(() => pool.end());

function recordLoss(owner: SignedInOwner | undefined, challengeId: string): Promise<Response> {
  return api(`/api/challenges/${challengeId}/loss`, { as: owner, method: "POST" });
}

function undoLoss(owner: SignedInOwner | undefined, challengeId: string): Promise<Response> {
  return api(`/api/challenges/${challengeId}/loss`, { as: owner, method: "DELETE" });
}

function setTrackLosses(owner: SignedInOwner, winnieId: string, trackLosses: boolean): Promise<Response> {
  return api(`/api/winnies/${winnieId}`, {
    as: owner,
    method: "PATCH",
    json: { trackLosses },
  });
}

/** A Winnie that tracks Losses, with one Challenge on it. */
async function trackingWith(owner: SignedInOwner, body: { game: string; target?: number } = { game: "Elden Ring" }) {
  const created = await postWinnie(owner, { name: "Losses count", trackLosses: true });
  expect(created.status).toBe(200);
  const winnie = await created.json() as { id: string; shareCode: string };
  const challenge = await createChallenge(owner, winnie.id, body);
  return { winnie, challenge };
}

async function lossesOf(owner: SignedInOwner, winnieId: string): Promise<number> {
  return (await readChallenges(owner, winnieId))[0]!.losses;
}

/** Puts a Challenge's Losses straight in the database: 9999 presses are too many for a test. */
async function storeLosses(challengeId: string, losses: number) {
  await db.update(challengeTable).set({ losses }).where(eq(challengeTable.id, challengeId));
}

describe("recording and undoing a Loss", () => {
  it("a new Challenge has no Losses", async () => {
    const owner = await signInAsOwner();
    const { challenge } = await trackingWith(owner);

    expect(challenge.losses).toBe(0);
  });

  it("a record adds one Loss, answered with the Challenge and kept for the next read", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenge } = await trackingWith(owner);

    const first = await recordLoss(owner, challenge.id);
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ id: challenge.id, losses: 1 });

    expect((await recordLoss(owner, challenge.id)).status).toBe(200);
    expect(await lossesOf(owner, winnie.id)).toBe(2);
  });

  it("an undo takes one Loss back", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenge } = await trackingWith(owner);
    await recordLoss(owner, challenge.id);
    await recordLoss(owner, challenge.id);

    const undone = await undoLoss(owner, challenge.id);

    expect(undone.status).toBe(200);
    expect(await undone.json()).toMatchObject({ id: challenge.id, losses: 1 });
    expect(await lossesOf(owner, winnie.id)).toBe(1);
  });

  it("a Challenge added after Track losses was switched on records Losses too", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    expect((await setTrackLosses(owner, winnie.id, true)).status).toBe(200);
    const later = await createChallenge(owner, winnie.id, { game: "Celeste" });

    expect(await (await recordLoss(owner, later.id)).json()).toMatchObject({ losses: 1 });
  });
});

describe("refusals", () => {
  it("both are refused while the Winnie doesn't track Losses, and the Losses stay", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnie.id, { game: "Hades" });

    await expectError(await recordLoss(owner, challenge.id), 409, "losses-not-tracked");
    await expectError(await undoLoss(owner, challenge.id), 409, "losses-not-tracked");

    expect(await lossesOf(owner, winnie.id)).toBe(0);
  });

  it("switching Track losses off keeps the count, refuses both, and switching it on again shows it as it was", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenge } = await trackingWith(owner);
    await recordLoss(owner, challenge.id);
    await recordLoss(owner, challenge.id);

    expect((await setTrackLosses(owner, winnie.id, false)).status).toBe(200);
    await expectError(await recordLoss(owner, challenge.id), 409, "losses-not-tracked");
    expect(await lossesOf(owner, winnie.id)).toBe(2);

    expect((await setTrackLosses(owner, winnie.id, true)).status).toBe(200);
    expect(await lossesOf(owner, winnie.id)).toBe(2);
  });

  it("a Won Challenge's Losses are locked both ways, and un-winning unlocks them", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenge } = await trackingWith(owner);
    await recordLoss(owner, challenge.id);
    expect((await patchChallenge(owner, challenge.id, { status: "won" })).status).toBe(200);

    await expectError(await recordLoss(owner, challenge.id), 409, "losses-locked");
    await expectError(await undoLoss(owner, challenge.id), 409, "losses-locked");
    expect(await lossesOf(owner, winnie.id)).toBe(1);

    expect((await patchChallenge(owner, challenge.id, { status: "active" })).status).toBe(200);
    expect(await (await recordLoss(owner, challenge.id)).json()).toMatchObject({ losses: 2 });
  });

  it("a record at 9999 is refused and the Losses stay at 9999; an undo still takes one back", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenge } = await trackingWith(owner);
    await storeLosses(challenge.id, 9999);

    await expectError(await recordLoss(owner, challenge.id), 409, "losses-at-most");
    expect(await lossesOf(owner, winnie.id)).toBe(9999);

    expect(await (await undoLoss(owner, challenge.id)).json()).toMatchObject({ losses: 9998 });
  });

  it("an undo at 0 is refused and the Losses stay at 0", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenge } = await trackingWith(owner);

    await expectError(await undoLoss(owner, challenge.id), 409, "no-loss-to-undo");

    expect(await lossesOf(owner, winnie.id)).toBe(0);
  });

  it("another Owner is refused both ways and the Losses stay", async () => {
    const owner = await signInAsOwner();
    const other = await signInAsOwner();
    const { winnie, challenge } = await trackingWith(owner);
    await recordLoss(owner, challenge.id);

    await expectError(await recordLoss(other, challenge.id), 403, "not-your-challenge");
    await expectError(await undoLoss(other, challenge.id), 403, "not-your-challenge");

    expect(await lossesOf(owner, winnie.id)).toBe(1);
  });

  it("signed out is refused", async () => {
    const owner = await signInAsOwner();
    const { challenge } = await trackingWith(owner);

    await expectError(await recordLoss(undefined, challenge.id), 401, "not-signed-in");
    await expectError(await undoLoss(undefined, challenge.id), 401, "not-signed-in");
  });
});

describe("losses touch nothing else", () => {
  it("a Loss leaves Won, the Counter, a running timer, Complete and Last played as they were", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenge } = await trackingWith(owner, { game: "Hollow Knight", target: 3 });
    await challengeTimerOk(owner, challenge.id, "start");
    const before = await readWinnie(owner, winnie.id);
    const [shown] = before.challenges;

    await recordLoss(owner, challenge.id);
    await recordLoss(owner, challenge.id);
    await undoLoss(owner, challenge.id);

    const after = await readWinnie(owner, winnie.id);
    expect(after.challenges[0]).toMatchObject({
      losses: 1,
      status: shown!.status,
      count: shown!.count,
      runningSince: shown!.runningSince,
      accumulatedSeconds: shown!.accumulatedSeconds,
    });
    expect(after).toMatchObject({
      firstCompletedAt: before.firstCompletedAt,
      lastPlayedAt: before.lastPlayedAt,
      totalRunningSince: before.totalRunningSince,
      totalAccumulatedSeconds: before.totalAccumulatedSeconds,
    });
  });
});

describe("the Share Link carries the Losses (#620)", () => {
  async function shared(winnie: { shareCode: string }) {
    const response = await api(shareApiPath(winnie));
    expect(response.status).toBe(200);
    return (await response.json()).winnie as { trackLosses: boolean; challenges: { losses: number }[] };
  }

  it("a Viewer reads Track losses and each Challenge's Losses, and the next read follows a record and an undo", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenge } = await trackingWith(owner);
    await createChallenge(owner, winnie.id, { game: "Hades" });
    await recordLoss(owner, challenge.id);
    await recordLoss(owner, challenge.id);

    const first = await shared(winnie);
    expect(first.trackLosses).toBe(true);
    expect(first.challenges.map(c => c.losses)).toEqual([2, 0]);

    await undoLoss(owner, challenge.id);
    expect((await shared(winnie)).challenges.map(c => c.losses)).toEqual([1, 0]);
  });

  it("with Track losses off the Share Link says so, and the kept count is still there for when it is on again", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenge } = await trackingWith(owner);
    await recordLoss(owner, challenge.id);

    await setTrackLosses(owner, winnie.id, false);

    const read = await shared(winnie);
    expect(read.trackLosses).toBe(false);
    expect(read.challenges.map(c => c.losses)).toEqual([1]);
  });
});

describe("a Copy starts at 0 Losses", () => {
  it("a Duplicate's Challenges start at 0, with Track losses carried", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenge } = await trackingWith(owner);
    await recordLoss(owner, challenge.id);

    const copy = await (await api(`/api/winnies/${winnie.id}/duplicate`, { as: owner, method: "POST" })).json();

    const read = await readWinnie(owner, copy.id);
    expect(read.trackLosses).toBe(true);
    expect(read.challenges.map(c => c.losses)).toEqual([0]);
  });

  it("a Copy by Play this myself! starts at 0, with Track losses carried", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const { winnie, challenge } = await trackingWith(owner);
    await recordLoss(owner, challenge.id);

    const copy = await (await api(copyApiPath(winnie), {
      as: viewer,
      method: "POST",
      json: { name: "My run" },
    })).json();

    const read = await readWinnie(viewer, copy.id);
    expect(read.trackLosses).toBe(true);
    expect(read.challenges.map(c => c.losses)).toEqual([0]);
  });

  it("a duplicated Challenge starts at 0", async () => {
    const owner = await signInAsOwner();
    const { challenge } = await trackingWith(owner);
    await recordLoss(owner, challenge.id);

    const duplicated = await api(`/api/challenges/${challenge.id}/duplicate`, { as: owner, method: "POST" });

    expect(await duplicated.json()).toMatchObject({ losses: 0 });
  });
});
