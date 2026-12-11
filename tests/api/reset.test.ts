import type { SignedInOwner } from "../support/owner";
import type { ChallengeRow, CompletionResult, WinnieRow } from "../support/rows";
import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { challenge as challengeTable, winnie as winnieTable } from "../../server/db/schema";
import { MAX_LOSSES } from "../../shared/constants";
import { createTestDb } from "../support/db";
import { signInAsOwner } from "../support/owner";
import { api } from "./api";
import { addPlayer, createChallenge, expectError, giveUp, patchChallenge, pickUp, postWinnie, putOn, readWinnie, recordLoss, setCount, setPlayerSwitches, storedWinners, undoLoss, winnieTimer } from "./helpers";

// The Reset (#735, spec #698): the Loss that takes a Gauntlet's last Life ends the Run, once the Owner confirms it. In
// one write the Loss is counted, every Challenge is Open with its Counter at zero, its timer paused with nothing to
// resume and its Run begun at its time now; the Run number goes up and the next Run begins at the Total Timer's time,
// which keeps running. Totals, Notes, Pinned, the order and the Players where they stand stay; the record of who won
// each Challenge goes, as with an un-win. No Loss of the new Run is there to undo.

const { pool, db } = createTestDb();
afterAll(() => pool.end());

/** The answer of the Loss that is the Reset: the Challenge that ended the Run, the Run it ended and the Winnie after it. */
type ResetAnswer = ChallengeRow & { endedRun: number; winnie: WinnieRow; serverNow: string };

/**
 * Creates a Gauntlet and checks that it was created.
 * @param owner its Owner
 * @param settings its Lives, Per Challenge and any other setting
 * @returns the created row
 */
async function createGauntlet(owner: SignedInOwner, settings: Record<string, unknown> = {}): Promise<WinnieRow> {
  const created = await postWinnie(owner, { name: "Kitty vs. the world", gameMode: "gauntlet", ...settings });
  expect(created.status).toBe(200);
  return created.json();
}

/**
 * Records a Loss and checks that it went through.
 * @param owner the Owner
 * @param challengeId the Challenge lost
 * @returns the Challenge as it stands after it
 */
async function lose(owner: SignedInOwner, challengeId: string): Promise<ChallengeRow> {
  const response = await recordLoss(owner, challengeId);
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * Confirms the Loss that is the Reset and checks that it went through.
 * @param owner the Owner
 * @param challengeId the Challenge that takes the last Life
 * @returns what the Reset answers
 */
async function confirmReset(owner: SignedInOwner, challengeId: string): Promise<ResetAnswer> {
  const response = await recordLoss(owner, challengeId, { confirmReset: true });
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * Sets a timer's banked time and whether it runs, as if it had run that long: no test waits for minutes.
 * @param challengeId the Challenge whose timer it is
 * @param accumulatedSeconds its banked time
 * @param runningForSeconds how long it has been running since, or null for paused
 */
async function timerAt(challengeId: string, accumulatedSeconds: number, runningForSeconds: number | null) {
  await db.update(challengeTable).set({
    accumulatedSeconds,
    status: "active",
    runningSince: runningForSeconds === null
      ? null
      : sql`now() - make_interval(secs => ${runningForSeconds})`,
  }).where(eq(challengeTable.id, challengeId));
}

/**
 * Sets the Total Timer's banked time, running since a minute ago.
 * @param winnieId the Winnie
 * @param accumulatedSeconds its banked time
 */
async function totalRunningAt(winnieId: string, accumulatedSeconds: number) {
  await db.update(winnieTable).set({
    totalAccumulatedSeconds: accumulatedSeconds,
    totalRunningSince: sql`now() - make_interval(secs => 60)`,
  }).where(eq(winnieTable.id, winnieId));
}

describe("the Loss that takes the last Life", () => {
  it("is refused without the Owner's confirmation and changes nothing", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 2 });
    const challenge = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    await lose(owner, challenge.id);

    await expectError(await recordLoss(owner, challenge.id), 409, "reset-not-confirmed");

    const after = await readWinnie(owner, gauntlet.id);
    expect(after.runNumber).toBe(1);
    expect(after.challenges[0]).toMatchObject({ losses: 1, runLosses: 1 });
  });

  it("with the confirmation counts the Loss and starts the next Run", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 2 });
    const challenge = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    await lose(owner, challenge.id);

    const answer = await confirmReset(owner, challenge.id);

    expect(answer).toMatchObject({
      id: challenge.id,
      losses: 2,
      runLosses: 0,
      endedRun: 1,
    });
    expect(answer.winnie).toMatchObject({ id: gauntlet.id, runNumber: 2 });
    expect(await readWinnie(owner, gauntlet.id)).toMatchObject({ runNumber: 2, runPlayed: false });
  });

  it("a confirmation on a Loss with Lives left is refused, and so is one in a Standard Winnie", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 3 });
    const challenge = await createChallenge(owner, gauntlet.id, { game: "Celeste" });

    await expectError(await recordLoss(owner, challenge.id, { confirmReset: true }), 409, "reset-not-due");
    expect((await readWinnie(owner, gauntlet.id)).challenges[0]).toMatchObject({ losses: 0, runLosses: 0 });

    const plain = await (await postWinnie(owner, { name: "Plain", trackLosses: true })).json() as WinnieRow;
    const other = await createChallenge(owner, plain.id, { game: "Celeste" });
    await expectError(await recordLoss(owner, other.id, { confirmReset: true }), 409, "reset-not-due");
  });

  it("is another Owner's to confirm on their own Challenge only", async () => {
    const owner = await signInAsOwner();
    const stranger = await signInAsOwner();
    const gauntlet = await createGauntlet(owner);
    const challenge = await createChallenge(owner, gauntlet.id, { game: "Celeste" });

    await expectError(await recordLoss(stranger, challenge.id, { confirmReset: true }), 403, "not-your-challenge");
    expect((await readWinnie(owner, gauntlet.id)).runNumber).toBe(1);
  });
});

describe("after the Reset", () => {
  it("every Challenge is Open, its Counter at zero, its timer paused and its Run at zero; totals stay and the Total Timer runs", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 2 });
    const elden = await createChallenge(owner, gauntlet.id, { game: "Elden Ring" });
    const mario = await createChallenge(owner, gauntlet.id, { game: "Super Mario 64", target: 120 });
    const celeste = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    expect((await setCount(owner, mario.id, 87)).status).toBe(200);
    expect((await patchChallenge(owner, celeste.id, { status: "won" })).status).toBe(200);
    await totalRunningAt(gauntlet.id, 1000);
    await timerAt(elden.id, 600, 60);
    await timerAt(mario.id, 300, null);
    await lose(owner, mario.id);

    await confirmReset(owner, elden.id);

    const after = await readWinnie(owner, gauntlet.id);
    expect(after.totalRunningSince).not.toBeNull();
    expect(after.runNumber).toBe(2);
    expect(after.runStartSeconds).toBeGreaterThanOrEqual(1060);
    expect(after.runStartSeconds).toBeLessThan(1070);
    const [eldenAfter, marioAfter, celesteAfter] = after.challenges;
    expect(eldenAfter).toMatchObject({
      status: "active",
      runningSince: null,
      resumeOnStart: false,
      losses: 1,
      runLosses: 0,
    });
    expect(eldenAfter!.accumulatedSeconds).toBeGreaterThanOrEqual(660);
    expect(eldenAfter!.runStartSeconds).toBe(eldenAfter!.accumulatedSeconds);
    expect(marioAfter).toMatchObject({
      status: "active",
      count: 0,
      target: 120,
      accumulatedSeconds: 300,
      runStartSeconds: 300,
      losses: 1,
      runLosses: 0,
    });
    expect(celesteAfter).toMatchObject({ status: "todo", accumulatedSeconds: 0, runStartSeconds: 0 });
    // The Total Timer runs alone now, so Still running? starts counting
    expect(after.totalAloneSince).not.toBeNull();
  });

  it("notes, Pinned, the order and the Players where they stand stay; who won a Challenge is forgotten", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner);
    await setPlayerSwitches(owner, gauntlet.id, { playersOn: true });
    const kitty = await addPlayer(owner, gauntlet.id, "Kitty");
    const bear = await addPlayer(owner, gauntlet.id, "Bear");
    const elden = await createChallenge(owner, gauntlet.id, { game: "Elden Ring" });
    const celeste = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    expect((await patchChallenge(owner, elden.id, { note: "Malenia first", pinned: true })).status).toBe(200);
    await putOn(owner, gauntlet.id, kitty.id, celeste.id);
    expect((await patchChallenge(owner, celeste.id, { status: "won" })).status).toBe(200);
    expect(await storedWinners(db, celeste.id)).toEqual([
      { playerId: kitty.id, name: "Kitty" },
    ]);
    await putOn(owner, gauntlet.id, bear.id, elden.id);
    const before = await readWinnie(owner, gauntlet.id);

    await confirmReset(owner, elden.id);

    const after = await readWinnie(owner, gauntlet.id);
    expect(after.challenges.map(c => [c.id, c.position, c.pinned, c.note])).toEqual(before.challenges.map(c => [c.id, c.position, c.pinned, c.note]));
    expect(after.assignments).toEqual(before.assignments);
    expect(after.players).toEqual(before.players);
    expect(after.challenges.find(c => c.id === celeste.id)?.status).toBe("todo");
    expect(await storedWinners(db, celeste.id)).toEqual([]);
  });

  it("refuses Undo: the new Run holds no Loss to take back", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner);
    const challenge = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    await confirmReset(owner, challenge.id);

    await expectError(await undoLoss(owner, challenge.id), 409, "no-loss-to-undo");

    expect((await readWinnie(owner, gauntlet.id)).challenges[0]).toMatchObject({ losses: 1, runLosses: 0 });
  });

  it("the next Run takes Losses with its Lives full again", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 2 });
    const challenge = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    await lose(owner, challenge.id);
    await confirmReset(owner, challenge.id);

    expect(await lose(owner, challenge.id)).toMatchObject({ losses: 3, runLosses: 1 });
    await expectError(await recordLoss(owner, challenge.id), 409, "reset-not-confirmed");
  });

  it("a Gauntlet's total Losses past the Loss bound still take a Loss", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 2 });
    const challenge = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    await db.update(challengeTable).set({ losses: MAX_LOSSES }).where(eq(challengeTable.id, challenge.id));

    expect(await lose(owner, challenge.id)).toMatchObject({ losses: MAX_LOSSES + 1, runLosses: 1 });
    expect(await confirmReset(owner, challenge.id)).toMatchObject({ losses: MAX_LOSSES + 2, runLosses: 0 });
  });
});

describe("per Challenge Lives", () => {
  it("the Challenge whose own Lives run out resets everything; Losses on the others don't", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 2, livesPerChallenge: true });
    const elden = await createChallenge(owner, gauntlet.id, { game: "Elden Ring" });
    const celeste = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    const cuphead = await createChallenge(owner, gauntlet.id, { game: "Cuphead" });
    await lose(owner, elden.id);
    await lose(owner, celeste.id);

    await expectError(await recordLoss(owner, cuphead.id, { confirmReset: true }), 409, "reset-not-due");
    await expectError(await recordLoss(owner, elden.id), 409, "reset-not-confirmed");
    await confirmReset(owner, celeste.id);

    const after = await readWinnie(owner, gauntlet.id);
    expect(after.runNumber).toBe(2);
    expect(after.challenges.map(c => [c.losses, c.runLosses])).toEqual([
      [1, 0],
      [2, 0],
      [0, 0],
    ]);
  });
});

describe("reset timer on a Gauntlet's Challenge", () => {
  it("sets its time back to the Run's start, so earlier Runs keep theirs", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner);
    const challenge = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    await timerAt(challenge.id, 500, null);
    await confirmReset(owner, challenge.id);
    await timerAt(challenge.id, 740, 30);

    const reset = await api(`/api/challenges/${challenge.id}/timer`, {
      as: owner,
      method: "POST",
      json: { action: "reset" },
    });

    expect(reset.status).toBe(200);
    expect((await readWinnie(owner, gauntlet.id)).challenges[0]).toMatchObject({ accumulatedSeconds: 500, runStartSeconds: 500, runningSince: null });
  });

  it("on a Standard Winnie still sets it to zero", async () => {
    const owner = await signInAsOwner();
    const plain = await (await postWinnie(owner, { name: "Plain" })).json() as WinnieRow;
    const challenge = await createChallenge(owner, plain.id, { game: "Celeste" });
    await timerAt(challenge.id, 500, null);

    await api(`/api/challenges/${challenge.id}/timer`, {
      as: owner,
      method: "POST",
      json: { action: "reset" },
    });

    expect((await readWinnie(owner, plain.id)).challenges[0]).toMatchObject({ accumulatedSeconds: 0 });
  });
});

describe("the Complete moment in a Gauntlet", () => {
  /**
   * Wins a Challenge and says what the answer says of the Complete moment.
   * @param owner the Owner
   * @param challengeId the Challenge
   * @returns the answer's completion fields
   */
  async function win(owner: SignedInOwner, challengeId: string): Promise<Partial<CompletionResult>> {
    const response = await patchChallenge(owner, challengeId, { status: "won" });
    expect(response.status).toBe(200);
    return response.json();
  }

  it("comes the first time the Gauntlet is Complete in each Run, and only once in a Run", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner);
    const elden = await createChallenge(owner, gauntlet.id, { game: "Elden Ring" });
    const celeste = await createChallenge(owner, gauntlet.id, { game: "Celeste" });

    await win(owner, elden.id);
    expect(await win(owner, celeste.id)).toMatchObject({ firstCompletedNow: true });
    expect((await readWinnie(owner, gauntlet.id)).celebratedRun).toBe(1);

    // Complete again within the same Run, after an un-win: not celebrated twice
    expect((await patchChallenge(owner, celeste.id, { status: "active" })).status).toBe(200);
    expect(await win(owner, celeste.id)).toMatchObject({ firstCompletedNow: false });

    // A Reset, then every Challenge Won again in Run 2: celebrated again
    expect((await patchChallenge(owner, celeste.id, { status: "active" })).status).toBe(200);
    await confirmReset(owner, celeste.id);
    await win(owner, elden.id);
    expect(await win(owner, celeste.id)).toMatchObject({ firstCompletedNow: true });
    expect((await readWinnie(owner, gauntlet.id)).celebratedRun).toBe(2);
  });

  it("a Standard Winnie's comes the first time ever, as before", async () => {
    const owner = await signInAsOwner();
    const plain = await (await postWinnie(owner, { name: "Plain" })).json() as WinnieRow;
    const challenge = await createChallenge(owner, plain.id, { game: "Celeste" });

    expect(await win(owner, challenge.id)).toMatchObject({ firstCompletedNow: true });
    expect((await patchChallenge(owner, challenge.id, { status: "active" })).status).toBe(200);
    expect(await win(owner, challenge.id)).toMatchObject({ firstCompletedNow: false });
    expect((await readWinnie(owner, plain.id)).celebratedRun).toBeNull();
  });
});

describe("a Given up Gauntlet", () => {
  it("refuses the Loss, the Reset's too, and Pick up again goes on in the same Run with the same Lives", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 2 });
    const challenge = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    await lose(owner, challenge.id);
    expect((await winnieTimer(owner, gauntlet.id, "start")).status).toBe(200);
    expect((await giveUp(owner, gauntlet.id)).status).toBe(200);

    await expectError(await recordLoss(owner, challenge.id), 409, "winnie-given-up");
    await expectError(await recordLoss(owner, challenge.id, { confirmReset: true }), 409, "winnie-given-up");

    expect((await pickUp(owner, gauntlet.id)).status).toBe(200);
    const after = await readWinnie(owner, gauntlet.id);
    expect(after).toMatchObject({ runNumber: 1, lives: 2 });
    expect(after.challenges[0]).toMatchObject({ losses: 1, runLosses: 1 });
  });
});
