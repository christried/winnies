import type { SignedInOwner } from "../support/owner";
import type { TimerResponse, WinnieRow } from "../support/rows";
import { setTimeout as sleep } from "node:timers/promises";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { winnie as winnieTable } from "../../server/db/schema";
import { createTestDb } from "../support/db";
import { signInAgain, signInAsAdmin, signInAsOwner } from "../support/owner";
import { shareApiPath } from "../support/share-address";
import { api } from "./api";
import { challengeTimerOk, deleteChallenge, expectError, ISO, MIN_RUN_MS, patchChallenge, readWinnie, winnieTimer, winnieWith } from "./helpers";

// Still running? (#622, spec #603). The Winnie keeps two moments: since when its Total Timer has run with no Challenge
// Timer running (alone-since), and until when Keep running holds the question. Pause from the question pauses the
// Winnie as of the stored alone-since moment and no other.

const MINUTE_MS = 60_000;

async function ok(response: Promise<Response>): Promise<void> {
  expect((await response).status).toBe(200);
}

async function aloneSince(owner: SignedInOwner, winnieId: string): Promise<string | null> {
  return (await readWinnie(owner, winnieId)).totalAloneSince;
}

/**
 * The question's Pause: pauses the Winnie as of a moment.
 *
 * @param owner the Owner who pauses, or nobody
 * @param winnieId the Winnie to pause
 * @param moment the alone-since moment the question showed, as sent
 * @returns the raw response
 */
function pauseAsOf(owner: SignedInOwner | undefined, winnieId: string, moment: unknown): Promise<Response> {
  return api(`/api/winnies/${winnieId}/timer`, {
    as: owner,
    method: "POST",
    json: { action: "stop", aloneSince: moment },
  });
}

/**
 * The question's Keep running.
 *
 * @param owner the Owner who answers, or nobody
 * @param winnieId the Winnie that asked
 * @returns the raw response
 */
function keepRunning(owner: SignedInOwner | undefined, winnieId: string): Promise<Response> {
  return api(`/api/winnies/${winnieId}/keep-running`, { as: owner, method: "POST" });
}

/**
 * Stores an alone-since moment as a deployment from before the moments left it: by hand, past the app's own writes.
 *
 * @param winnieId the Winnie
 * @param moment the moment left behind
 */
async function leaveMoment(winnieId: string, moment: string): Promise<void> {
  const { db, pool } = createTestDb();
  try {
    await db.update(winnieTable).set({
      totalAloneSince: new Date(moment),
    }).where(eq(winnieTable.id, winnieId));
  }
  finally {
    await pool.end();
  }
}

describe("the alone-since moment", () => {
  it("is none on a new Winnie, and the Owner's list and read carry both moments", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);

    expect(await readWinnie(owner, winnie.id)).toMatchObject({ totalAloneSince: null, keepRunningUntil: null });
    const listed = await api("/api/winnies", { as: owner });
    expect((await listed.json() as WinnieRow[])[0]).toMatchObject({ totalAloneSince: null, keepRunningUntil: null });
  });

  it("is the Total Timer's start when the Winnie is started with no Challenge Timer running", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);

    const started: TimerResponse = await (await winnieTimer(owner, winnie.id, "start")).json();

    expect(started.winnie.totalAloneSince).toMatch(ISO);
    expect(started.winnie.totalAloneSince).toBe(started.winnie.totalRunningSince);

    // A second start starts nothing and moves nothing
    await ok(winnieTimer(owner, winnie.id, "start"));
    expect(await aloneSince(owner, winnie.id)).toBe(started.winnie.totalAloneSince);
  });

  it("is none while a Challenge Timer runs, and set when the last running one stops", async () => {
    const owner = await signInAsOwner();
    const { challenges: [c1, c2] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
    ]);

    // Starting a Challenge Timer starts the Total Timer with it: not alone
    expect((await challengeTimerOk(owner, c1.id, "start")).winnie.totalAloneSince).toBeNull();
    expect((await challengeTimerOk(owner, c2.id, "start")).winnie.totalAloneSince).toBeNull();
    // One of two stops: the other still runs
    expect((await challengeTimerOk(owner, c1.id, "stop")).winnie.totalAloneSince).toBeNull();

    const alone = await challengeTimerOk(owner, c2.id, "stop");
    expect(alone.winnie.totalAloneSince).toMatch(ISO);
    expect(Date.parse(alone.winnie.totalAloneSince!)).toBeGreaterThan(Date.parse(alone.winnie.totalRunningSince!));
    expect(Date.parse(alone.winnie.totalAloneSince!)).toBeLessThanOrEqual(Date.parse(alone.serverNow));

    // Stopping a Challenge Timer that stands moves nothing
    expect((await challengeTimerOk(owner, c1.id, "stop")).winnie.totalAloneSince).toBe(alone.winnie.totalAloneSince);
  });

  it("is cleared when a Challenge Timer starts and when the Winnie is paused", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);
    await ok(winnieTimer(owner, winnie.id, "start"));
    expect(await aloneSince(owner, winnie.id)).toMatch(ISO);

    expect((await challengeTimerOk(owner, c1.id, "start")).winnie.totalAloneSince).toBeNull();

    await challengeTimerOk(owner, c1.id, "stop");
    expect(await aloneSince(owner, winnie.id)).toMatch(ISO);
    await ok(winnieTimer(owner, winnie.id, "stop"));
    expect(await aloneSince(owner, winnie.id)).toBeNull();
  });

  it("is none when a paused Winnie resumes the Challenge Timers it remembered", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);
    await challengeTimerOk(owner, c1.id, "start");
    await ok(winnieTimer(owner, winnie.id, "stop"));

    await ok(winnieTimer(owner, winnie.id, "start"));

    expect(await aloneSince(owner, winnie.id)).toBeNull();
  });

  it("is set when the last running Challenge Timer ends by a Won, a reset or a delete, by its Owner or an Admin", async () => {
    const owner = await signInAsOwner();
    const admin = await signInAsAdmin();
    const { winnie, challenges: [won, reset, deleted, adminWon, adminDeleted] } = await winnieWith(owner, [
      { game: "Won" },
      { game: "Reset" },
      { game: "Deleted" },
      { game: "Won by an Admin" },
      { game: "Deleted by an Admin" },
      { game: "Stays Open" },
    ]);
    const ends: [string, () => Promise<Response>][] = [
      [
        won.id,
        () => patchChallenge(owner, won.id, { status: "won" }),
      ],
      [
        reset.id,
        () => api(`/api/challenges/${reset.id}/timer`, {
          as: owner,
          method: "POST",
          json: { action: "reset" },
        }),
      ],
      [
        deleted.id,
        () => deleteChallenge(owner, deleted.id),
      ],
      [
        adminWon.id,
        () => api(`/api/admin/challenges/${adminWon.id}`, {
          as: admin,
          method: "PATCH",
          json: { won: true },
        }),
      ],
      [
        adminDeleted.id,
        () => api(`/api/admin/challenges/${adminDeleted.id}`, { as: admin, method: "DELETE" }),
      ],
    ];

    for (const [challengeId, end] of ends) {
      await challengeTimerOk(owner, challengeId, "start");
      expect(await aloneSince(owner, winnie.id)).toBeNull();

      await ok(end());

      expect(await aloneSince(owner, winnie.id)).toMatch(ISO);
    }
  });

  it("is none once the Winnie is Complete, which stops the Total Timer", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);
    await ok(winnieTimer(owner, winnie.id, "start"));

    await ok(patchChallenge(owner, c1.id, { status: "won" }));

    expect(await readWinnie(owner, winnie.id)).toMatchObject({ totalRunningSince: null, totalAloneSince: null });
  });

  it("never reaches a Viewer", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);
    await ok(winnieTimer(owner, winnie.id, "start"));
    await ok(keepRunning(owner, winnie.id));

    const shared = await (await api(shareApiPath(await readWinnie(owner, winnie.id)))).json();

    expect(shared.winnie.totalRunningSince).toMatch(ISO);
    expect(shared.winnie).not.toHaveProperty("totalAloneSince");
    expect(shared.winnie).not.toHaveProperty("keepRunningUntil");
  });
});

describe("pause from Still running?", () => {
  it("banks the Total Timer up to the alone-since moment and sets Last played to it", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);
    const started = await challengeTimerOk(owner, c1.id, "start");
    await sleep(MIN_RUN_MS);
    const alone = await challengeTimerOk(owner, c1.id, "stop");
    const moment = alone.winnie.totalAloneSince!;
    // The forgotten time: the Total Timer goes on alone
    await sleep(MIN_RUN_MS);

    const response = await pauseAsOf(owner, winnie.id, moment);

    expect(response.status).toBe(200);
    const paused: TimerResponse = await response.json();
    expect(paused.changed).toBe(true);
    expect(paused.winnie).toMatchObject({ totalRunningSince: null, totalAloneSince: null, lastPlayedAt: moment });
    // What ran until the moment is banked and what ran after it is not: the wait after the moment is not in the bound
    const untilMoment = (Date.parse(moment) - Date.parse(started.winnie.totalRunningSince!)) / 1000;
    expect(paused.winnie.totalAccumulatedSeconds).toBeGreaterThanOrEqual(Math.floor(MIN_RUN_MS / 1000));
    expect(paused.winnie.totalAccumulatedSeconds).toBeLessThanOrEqual(Math.ceil(untilMoment));

    // The Shared View shows it as any pause
    const shared = await (await api(shareApiPath(paused.winnie))).json();
    expect(shared.winnie).toMatchObject({ totalRunningSince: null, totalAccumulatedSeconds: paused.winnie.totalAccumulatedSeconds });
  });

  it("takes back everything when the Total Timer has run alone since its start", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);
    const started: TimerResponse = await (await winnieTimer(owner, winnie.id, "start")).json();
    await sleep(MIN_RUN_MS);

    const paused: TimerResponse = await (await pauseAsOf(owner, winnie.id, started.winnie.totalAloneSince)).json();

    expect(paused.winnie).toMatchObject({
      totalAccumulatedSeconds: 0,
      totalRunningSince: null,
      lastPlayedAt: started.winnie.totalAloneSince,
    });
  });

  it("refuses an earlier moment, a later one and one on a Winnie that does not run alone, and pauses nothing", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);
    const started: TimerResponse = await (await winnieTimer(owner, winnie.id, "start")).json();
    const moment = Date.parse(started.winnie.totalAloneSince!);

    await expectError(await pauseAsOf(owner, winnie.id, new Date(moment - 60 * MINUTE_MS).toISOString()), 409, "not-alone-since");
    await expectError(await pauseAsOf(owner, winnie.id, new Date(moment - 1).toISOString()), 409, "not-alone-since");
    await expectError(await pauseAsOf(owner, winnie.id, new Date(moment + 1).toISOString()), 409, "not-alone-since");
    expect(await readWinnie(owner, winnie.id)).toMatchObject({
      totalRunningSince: started.winnie.totalRunningSince,
      totalAloneSince: started.winnie.totalAloneSince,
      totalAccumulatedSeconds: 0,
    });

    // A Challenge Timer started meanwhile: the moment the question showed is no longer the stored one
    await challengeTimerOk(owner, c1.id, "start");
    await expectError(await pauseAsOf(owner, winnie.id, started.winnie.totalAloneSince), 409, "not-alone-since");
    expect((await readWinnie(owner, winnie.id)).totalRunningSince).toBe(started.winnie.totalRunningSince);

    // Paused meanwhile: there is nothing to take back
    await ok(winnieTimer(owner, winnie.id, "stop"));
    const paused = await readWinnie(owner, winnie.id);
    await expectError(await pauseAsOf(owner, winnie.id, started.winnie.totalAloneSince), 409, "not-alone-since");
    expect(await readWinnie(owner, winnie.id)).toMatchObject({
      totalAccumulatedSeconds: paused.totalAccumulatedSeconds,
      lastPlayedAt: paused.lastPlayedAt,
    });
  });

  it("refuses a stale moment while a Challenge Timer runs, and stops nothing", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);
    const started: TimerResponse = await (await winnieTimer(owner, winnie.id, "start")).json();
    const moment = started.winnie.totalAloneSince!;
    await challengeTimerOk(owner, c1.id, "start");
    // A deployment from before the moments started the Challenge Timer and left the moment behind
    await leaveMoment(winnie.id, moment);

    await expectError(await pauseAsOf(owner, winnie.id, moment), 409, "not-alone-since");
    const held: TimerResponse = await (await keepRunning(owner, winnie.id)).json();

    expect(held).toMatchObject({
      changed: false,
      winnie: { keepRunningUntil: null },
    });
    expect(await readWinnie(owner, winnie.id)).toMatchObject({
      totalRunningSince: started.winnie.totalRunningSince,
      totalAccumulatedSeconds: 0,
      challenges: [
        {
          runningSince: expect.stringMatching(ISO),
        },
      ],
    });
  });

  it("refuses a moment that is no moment", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);
    await ok(winnieTimer(owner, winnie.id, "start"));

    await expectError(await pauseAsOf(owner, winnie.id, "yesterday"), 422, "invalid");
    expect((await readWinnie(owner, winnie.id)).totalRunningSince).toMatch(ISO);
  });

  it("is refused for another Owner and for nobody", async () => {
    const owner = await signInAsOwner();
    const other = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);
    const started: TimerResponse = await (await winnieTimer(owner, winnie.id, "start")).json();

    await expectError(await pauseAsOf(other, winnie.id, started.winnie.totalAloneSince), 403, "not-your-winnie");
    await expectError(await pauseAsOf(undefined, winnie.id, started.winnie.totalAloneSince), 401, "not-signed-in");
    expect((await readWinnie(owner, winnie.id)).totalRunningSince).toBe(started.winnie.totalRunningSince);
  });
});

describe("keep running", () => {
  it("holds the question for 30 minutes from now, in every session of the Owner", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);
    const started: TimerResponse = await (await winnieTimer(owner, winnie.id, "start")).json();

    const response = await keepRunning(owner, winnie.id);

    expect(response.status).toBe(200);
    const held: TimerResponse = await response.json();
    expect(held.changed).toBe(true);
    expect(held.winnie.keepRunningUntil).toMatch(ISO);
    const hold = Date.parse(held.winnie.keepRunningUntil!) - Date.parse(held.serverNow);
    expect(hold).toBeGreaterThan(29 * MINUTE_MS);
    expect(hold).toBeLessThanOrEqual(30 * MINUTE_MS);
    // Nothing else moved: the Total Timer runs on, alone since the same moment
    expect(held.winnie).toMatchObject({
      totalRunningSince: started.winnie.totalRunningSince,
      totalAloneSince: started.winnie.totalAloneSince,
      lastPlayedAt: started.winnie.lastPlayedAt,
    });

    const elsewhere = await signInAgain(owner);
    expect((await readWinnie(elsewhere, winnie.id)).keepRunningUntil).toBe(held.winnie.keepRunningUntil);
  });

  it("holds nothing on a Winnie whose Total Timer does not run alone", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);

    const standing: TimerResponse = await (await keepRunning(owner, winnie.id)).json();
    expect(standing).toMatchObject({
      changed: false,
      winnie: { keepRunningUntil: null },
    });

    await challengeTimerOk(owner, c1.id, "start");
    const busy: TimerResponse = await (await keepRunning(owner, winnie.id)).json();
    expect(busy).toMatchObject({
      changed: false,
      winnie: { keepRunningUntil: null },
    });
  });

  it("is refused for another Owner and for nobody", async () => {
    const owner = await signInAsOwner();
    const other = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);
    await ok(winnieTimer(owner, winnie.id, "start"));

    await expectError(await keepRunning(other, winnie.id), 403, "not-your-winnie");
    await expectError(await keepRunning(undefined, winnie.id), 401, "not-signed-in");
    expect((await readWinnie(owner, winnie.id)).keepRunningUntil).toBeNull();
  });
});
