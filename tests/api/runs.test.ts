import type { SignedInOwner } from "../support/owner";
import { afterAll, describe, expect, it } from "vitest";
import { createTestDb } from "../support/db";
import { signInAsOwner } from "../support/owner";
import { runsApiPath, unusedShareCode } from "../support/share-address";
import { api } from "./api";
import { confirmReset, createChallenge, createGauntlet, createWinnie, deleteChallenge, expectError, ISO, lose, NOT_SIGNED_IN, patchChallenge, patchWinnie, readWinnie, timerAt, totalRunningAt } from "./helpers";

// Runs (#736, spec #698): the record of a Gauntlet's ended Runs. The Reset writes the Run it ends, with its length by
// the Total Timer, the Challenge that ended it and every Challenge's time, Losses and outcome in it. The Owner reads them
// under the Winnie, everyone under the share code, with the current Run as running. A deleted Challenge's rows go while
// the Run still names the game that ended it; a switch to Standard deletes the Runs, and a Copy has none.

const { pool, db } = createTestDb();
afterAll(() => pool.end());

/**
 * The Owner's read of a Winnie's Runs.
 * @param owner the Owner who reads, or nobody
 * @param winnieId the Winnie
 * @returns the raw response
 */
function runs(owner: SignedInOwner | undefined, winnieId: string): Promise<Response> {
  return api(`/api/winnies/${winnieId}/runs`, { as: owner });
}

/**
 * The Owner's read of a Gauntlet's Runs, checked to have gone through.
 * @param owner the Owner
 * @param winnieId the Gauntlet
 * @returns its Runs
 */
async function readRuns(owner: SignedInOwner, winnieId: string) {
  const response = await runs(owner, winnieId);
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * A Gauntlet of one Life with Celeste, Cuphead and Elden Ring, the Total Timer at ten minutes running since a minute
 * ago: Celeste Won after 5 minutes, Cuphead Open after 2 and Elden Ring, at 3 minutes, takes the last Life.
 * @param owner its Owner
 * @returns the Gauntlet and its Challenges
 */
async function endedRun(owner: SignedInOwner) {
  const gauntlet = await createGauntlet(owner, { lives: 1 });
  const celeste = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
  const cuphead = await createChallenge(owner, gauntlet.id, { game: "Cuphead" });
  const elden = await createChallenge(owner, gauntlet.id, { game: "Elden Ring" });
  await timerAt(db, celeste.id, 300, null);
  await timerAt(db, cuphead.id, 120, null);
  await timerAt(db, elden.id, 180, null);
  expect((await patchChallenge(owner, celeste.id, { status: "won" })).status).toBe(200);
  await totalRunningAt(db, gauntlet.id, 600);
  await confirmReset(owner, elden.id);
  return { gauntlet, celeste, cuphead, elden };
}

describe("a Gauntlet's Runs", () => {
  it("at Run 1 have none ended, and the current Run running", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 3 });
    const celeste = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    await lose(owner, celeste.id);

    expect(await readRuns(owner, gauntlet.id)).toEqual({
      lives: 3,
      livesPerChallenge: false,
      current: {
        number: 1,
        seconds: 0,
        runningSince: null,
        livesLeft: 2,
        challenges: [
          {
            challengeId: celeste.id,
            game: "Celeste",
            seconds: 0,
            runningSince: null,
            losses: 1,
            outcome: "open",
          },
        ],
      },
      ended: [],
    });
  });

  it("the Reset writes the Run it ended: its length, the Challenge that ended it and every Challenge's part", async () => {
    const owner = await signInAsOwner();
    const { gauntlet, celeste, cuphead, elden } = await endedRun(owner);

    const read = await readRuns(owner, gauntlet.id);

    expect(read.ended).toHaveLength(1);
    const [run] = read.ended;
    expect(run).toMatchObject({
      number: 1,
      endedBy: "Elden Ring",
      endedAt: expect.stringMatching(ISO),
      challenges: [
        {
          challengeId: celeste.id,
          game: "Celeste",
          seconds: 300,
          losses: 0,
          outcome: "won",
        },
        {
          challengeId: cuphead.id,
          game: "Cuphead",
          seconds: 120,
          losses: 0,
          outcome: "open",
        },
        {
          challengeId: elden.id,
          game: "Elden Ring",
          seconds: 180,
          losses: 1,
          outcome: "ended",
        },
      ],
    });
    // Ten minutes banked and a minute running
    expect(run.seconds).toBeGreaterThanOrEqual(660);
    expect(run.seconds).toBeLessThan(670);
    expect(read.current).toMatchObject({ number: 2, seconds: 0, livesLeft: 1 });
    expect(read.current.runningSince).toEqual(expect.any(String));
  });

  it("after a Reset with the Total Timer running, has the current Run at 0 and running from the Reset", async () => {
    const owner = await signInAsOwner();
    // The Total Timer had run for a minute when the Reset came
    const { gauntlet } = await endedRun(owner);

    const { current } = await readRuns(owner, gauntlet.id);

    expect(current.seconds).toBe(0);
    const runningFor = Date.now() - new Date(current.runningSince).getTime();
    expect(runningFor).toBeGreaterThanOrEqual(-5_000);
    expect(runningFor).toBeLessThan(30_000);
  });

  it("counts a later Run's time and Losses from its own start, newest first", async () => {
    const owner = await signInAsOwner();
    const { gauntlet, celeste, cuphead } = await endedRun(owner);
    // Five more minutes on Cuphead in Run 2, which takes its last Life
    await timerAt(db, cuphead.id, 420, null);
    await confirmReset(owner, cuphead.id);

    const read = await readRuns(owner, gauntlet.id);

    expect(read.ended.map((run: { number: number }) => run.number)).toEqual([2, 1]);
    expect(read.ended[0]).toMatchObject({
      endedBy: "Cuphead",
      challenges: [
        {
          challengeId: celeste.id,
          seconds: 0,
          losses: 0,
          outcome: "open",
        },
        {
          challengeId: cuphead.id,
          seconds: 300,
          losses: 1,
          outcome: "ended",
        },
        expect.objectContaining({
          game: "Elden Ring",
          seconds: 0,
          losses: 0,
          outcome: "open",
        }),
      ],
    });
    expect(read.ended[0].seconds).toBeLessThan(read.ended[1].seconds);
    expect(read.current.number).toBe(3);
  });

  it("keeps the game that ended a Run as it read then, through a rename and a delete", async () => {
    const owner = await signInAsOwner();
    const { gauntlet, celeste, elden } = await endedRun(owner);

    expect((await patchChallenge(owner, elden.id, { game: "Sekiro" })).status).toBe(200);
    expect((await readRuns(owner, gauntlet.id)).ended[0].endedBy).toBe("Elden Ring");

    expect((await deleteChallenge(owner, elden.id)).status).toBe(200);
    const [run] = (await readRuns(owner, gauntlet.id)).ended;
    expect(run.endedBy).toBe("Elden Ring");
    expect(run.challenges.map((part: { challengeId: string }) => part.challengeId)).not.toContain(elden.id);
    expect(run.challenges[0]).toMatchObject({ challengeId: celeste.id });
  });

  it("go with a switch to Standard, which has none", async () => {
    const owner = await signInAsOwner();
    const { gauntlet } = await endedRun(owner);

    expect((await patchWinnie(owner, gauntlet.id, { gameMode: "standard" })).status).toBe(200);
    await expectError(await runs(owner, gauntlet.id), 404, "not-a-gauntlet");

    expect((await patchWinnie(owner, gauntlet.id, { gameMode: "gauntlet" })).status).toBe(200);
    expect((await readRuns(owner, gauntlet.id)).ended).toEqual([]);
  });

  it("are none of a Copy's", async () => {
    const owner = await signInAsOwner();
    const { gauntlet } = await endedRun(owner);

    const copied = await api(`/api/winnies/${gauntlet.id}/duplicate`, { as: owner, method: "POST", json: {} });
    expect(copied.status).toBe(200);
    const copy = await copied.json();

    expect(await readRuns(owner, copy.id)).toMatchObject({
      current: { number: 1 },
      ended: [],
    });
  });

  it("are the Owner's to read: anyone else is refused", async () => {
    const owner = await signInAsOwner();
    const other = await signInAsOwner("Someone else");
    const { gauntlet } = await endedRun(owner);

    await expectError(await runs(other, gauntlet.id), 403, "not-your-winnie");
    await expectError(await runs(undefined, gauntlet.id), 401, NOT_SIGNED_IN);
  });

  it("are nothing of a Standard Winnie's", async () => {
    const owner = await signInAsOwner();
    const standard = await createWinnie(owner);

    await expectError(await runs(owner, standard.id), 404, "not-a-gauntlet");
    await expectError(await api(runsApiPath(standard)), 404, "not-a-gauntlet");
  });
});

describe("the Workspace's read of a Gauntlet", () => {
  it("carries the last Reset, so its note survives a reload, and none before the first or in Standard", async () => {
    const owner = await signInAsOwner();
    const fresh = await createGauntlet(owner);
    expect((await readWinnie(owner, fresh.id)).lastReset).toBeNull();

    const { gauntlet } = await endedRun(owner);
    expect((await readWinnie(owner, gauntlet.id)).lastReset).toEqual({
      endedRun: 1,
      game: "Elden Ring",
      endedAt: expect.stringMatching(ISO),
    });

    // A Standard Winnie's read carries nothing of the Game Mode but the mode itself (spec #698)
    const standard = await createWinnie(owner);
    expect(await readWinnie(owner, standard.id)).not.toHaveProperty("lastReset");
  });
});

describe("the public read of Runs", () => {
  it("by share code gives everyone what the Owner reads, signed in or not", async () => {
    const owner = await signInAsOwner();
    const other = await signInAsOwner("A Viewer");
    const { gauntlet } = await endedRun(owner);
    const owned = await readRuns(owner, gauntlet.id);

    for (const viewer of [undefined, other]) {
      const response = await api(runsApiPath(gauntlet), { as: viewer });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual(owned);
    }
  });

  it("refuses a share code no Winnie has", async () => {
    await expectError(await api(runsApiPath({
      shareCode: unusedShareCode(),
    })), 404, "winnie-not-found");
  });
});
