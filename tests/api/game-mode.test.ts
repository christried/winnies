import type { SignedInOwner } from "../support/owner";
import type { WinnieRow } from "../support/rows";
import { setTimeout as sleep } from "node:timers/promises";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { winnie as winnieTable } from "../../server/db/schema";
import { createTestDb } from "../support/db";
import { signInAsOwner } from "../support/owner";
import { copyApiPath } from "../support/share-address";
import { api } from "./api";
import { addPlayer, challengeTimerOk, createChallenge, createGauntlet, expectError, expectValidationError, giveUp, listWinnies, lose, MIN_RUN_MS, NOT_SIGNED_IN, patchChallenge, patchWinnie, postWinnie, readWinnie, recordLoss, setCount, undoLoss, winnieTimer, withWebhook } from "./helpers";

// A Winnie's Game Mode (#734, spec #698): Standard, the default, or Gauntlet, with its Lives, Shared or Per Challenge.
// Picked with Create and changed through the Winnie settings, by the Owner only. A switch either way keeps the run state
// (Wins, timers, Counters, total Losses) and Track losses, Players and Discord; to Gauntlet it starts Run 1, to Standard
// it puts the Gauntlet's settings and Run back to their start. In a Gauntlet every Loss is tracked and costs a Life, and
// the Loss that would take the last Life is the Reset, which needs the Owner's confirmation (`reset.test.ts`). A Copy
// carries the Game Mode at Run 1.

const { pool, db } = createTestDb();
afterAll(() => pool.end());

/** What a Standard Winnie holds of the Game Mode: the defaults, at the start of Run 1. */
const STANDARD_AT_START = {
  gameMode: "standard",
  lives: 1,
  livesPerChallenge: false,
  inOrder: false,
  runNumber: 1,
  runStartSeconds: 0,
  runPlayed: false,
  celebratedRun: null,
};

/** A Challenge's Run fields at the start of Run 1. */
const RUN_AT_START = { runLosses: 0, runStartSeconds: 0 };

/**
 * Changes a Winnie's settings and checks that they were taken.
 * @param owner its Owner
 * @param winnieId the Winnie
 * @param body the settings to change
 * @returns the updated row
 */
async function changed(owner: SignedInOwner, winnieId: string, body: Record<string, unknown>): Promise<WinnieRow> {
  const response = await patchWinnie(owner, winnieId, body);
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * The run state a switch of the Game Mode keeps, as the Owner reads it.
 * @param winnie the Winnie as read
 * @returns its Wins, timers, Counters, total Losses, Track losses, Players and Discord
 */
function runState(winnie: WinnieRow) {
  return {
    trackLosses: winnie.trackLosses,
    playersOn: winnie.playersOn,
    totalAccumulatedSeconds: winnie.totalAccumulatedSeconds,
    totalRunningSince: winnie.totalRunningSince,
    discord: winnie.discord,
    players: winnie.players,
    challenges: winnie.challenges.map(({ id, status, count, target, losses, accumulatedSeconds, runningSince }) => ({
      id,
      status,
      count,
      target,
      losses,
      accumulatedSeconds,
      runningSince,
    })),
  };
}

/**
 * A Winnie with something of everything a switch keeps: Track losses on, a Player, a Discord webhook, a Won Challenge,
 * a Counter, Losses and time on the timers.
 * @param owner its Owner
 * @param gameMode the Game Mode it starts in
 * @returns the Winnie as read, and its Challenges
 */
async function playedWinnie(owner: SignedInOwner, gameMode: "standard" | "gauntlet") {
  const created = await postWinnie(owner, {
    name: "Played",
    gameMode,
    lives: gameMode === "gauntlet"
      ? 5
      : 1,
    trackLosses: true,
    playersOn: true,
  });
  expect(created.status).toBe(200);
  const { id } = await created.json() as WinnieRow;
  const won = await createChallenge(owner, id, { game: "Celeste" });
  const counted = await createChallenge(owner, id, { game: "Hades", target: 5 });
  await addPlayer(owner, id, "Kitty");
  await withWebhook(owner, id, { notifyLoss: true });
  await challengeTimerOk(owner, counted.id, "start");
  await sleep(MIN_RUN_MS);
  await challengeTimerOk(owner, counted.id, "stop");
  expect((await setCount(owner, counted.id, 2)).status).toBe(200);
  await lose(owner, counted.id);
  await lose(owner, counted.id);
  expect((await patchChallenge(owner, won.id, { status: "won" })).status).toBe(200);
  return { winnie: await readWinnie(owner, id), won, counted };
}

describe("picking the Game Mode with Create", () => {
  it("a Winnie is Standard unless Gauntlet is picked, at Run 1 with the Gauntlet's defaults", async () => {
    const owner = await signInAsOwner();

    const created = await (await postWinnie(owner, { name: "Plain" })).json() as WinnieRow;

    expect(created).toMatchObject(STANDARD_AT_START);
    // Its read carries nothing else of the Game Mode ("the Owner's read")
    expect(await readWinnie(owner, created.id)).toMatchObject({ gameMode: "standard" });
  });

  it("a Gauntlet starts at Run 1 with one Shared Life unless the Owner sets them", async () => {
    const owner = await signInAsOwner();

    const created = await createGauntlet(owner);

    expect(await readWinnie(owner, created.id)).toMatchObject({ ...STANDARD_AT_START, gameMode: "gauntlet" });
  });

  it("a Gauntlet takes its Lives and Per Challenge with it", async () => {
    const owner = await signInAsOwner();

    const created = await createGauntlet(owner, { lives: 7, livesPerChallenge: true });

    expect(await readWinnie(owner, created.id)).toMatchObject({
      gameMode: "gauntlet",
      lives: 7,
      livesPerChallenge: true,
      runNumber: 1,
    });
  });

  it.each([0, 100, 2.5, "3"])("lives of %j are refused and nothing is created", async (lives) => {
    const owner = await signInAsOwner();

    await expectValidationError(await postWinnie(owner, { name: "Odd", gameMode: "gauntlet", lives }), "lives", "lives-out-of-range");
    expect(await listWinnies(owner)).toEqual([]);
  });

  it("a Game Mode that is neither is refused", async () => {
    const owner = await signInAsOwner();

    const refused = await postWinnie(owner, { name: "Odd", gameMode: "timeboxed" });

    expect(refused.status).toBe(422);
    expect(await listWinnies(owner)).toEqual([]);
  });

  it("a Standard Winnie takes no Lives other than the default, nor Per Challenge", async () => {
    const owner = await signInAsOwner();

    await expectValidationError(await postWinnie(owner, { name: "Odd", lives: 3 }), "lives", "invalid");
    await expectValidationError(await postWinnie(owner, { name: "Odd", livesPerChallenge: true }), "livesPerChallenge", "invalid");
    expect((await postWinnie(owner, {
      name: "Fine",
      gameMode: "standard",
      lives: 1,
      livesPerChallenge: false,
    })).status).toBe(200);
  });
});

describe("changing the Lives in the Winnie settings", () => {
  it("a Gauntlet's Lives and Per Challenge change, each on its own", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner);

    expect(await changed(owner, gauntlet.id, { lives: 12 })).toMatchObject({ lives: 12, livesPerChallenge: false });
    expect(await changed(owner, gauntlet.id, { livesPerChallenge: true })).toMatchObject({ lives: 12, livesPerChallenge: true });
    expect(await readWinnie(owner, gauntlet.id)).toMatchObject({ gameMode: "gauntlet", lives: 12, livesPerChallenge: true });
  });

  it.each([0, 100, 1.5])("lives of %j are refused and the Lives stay", async (lives) => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 4 });

    await expectValidationError(await patchWinnie(owner, gauntlet.id, { lives }), "lives", "lives-out-of-range");
    expect((await readWinnie(owner, gauntlet.id)).lives).toBe(4);
  });

  it("a Standard Winnie's Lives and Per Challenge are refused: they belong to a Gauntlet", async () => {
    const owner = await signInAsOwner();
    const created = await (await postWinnie(owner, { name: "Plain" })).json() as WinnieRow;

    await expectValidationError(await patchWinnie(owner, created.id, { lives: 3 }), "lives", "invalid");
    await expectValidationError(await patchWinnie(owner, created.id, { livesPerChallenge: true }), "livesPerChallenge", "invalid");
    // Nothing was taken: switched to Gauntlet, it has the defaults
    expect(await changed(owner, created.id, { gameMode: "gauntlet" })).toMatchObject({ ...STANDARD_AT_START, gameMode: "gauntlet" });
  });

  it("only the Owner changes the Game Mode and the Lives", async () => {
    const owner = await signInAsOwner();
    const stranger = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 3 });

    await expectError(await patchWinnie(stranger, gauntlet.id, { gameMode: "standard" }), 403, "not-your-winnie");
    await expectError(await patchWinnie(stranger, gauntlet.id, { lives: 9 }), 403, "not-your-winnie");
    await expectError(await patchWinnie(undefined, gauntlet.id, { lives: 9 }), 401, NOT_SIGNED_IN);
    expect(await readWinnie(owner, gauntlet.id)).toMatchObject({ gameMode: "gauntlet", lives: 3 });
  });
});

describe("the Owner's read", () => {
  // Of the Game Mode a Standard Winnie's read carries only the mode itself, as the Share Link's and the Overlay's do
  const STANDARD_KEYS = [
    "assignments",
    // The Briefing (#740), of every Winnie
    "briefing",
    "challenges",
    "createdAt",
    "discord",
    "firstCompletedAt",
    "gameMode",
    "givenUpAt",
    "id",
    "keepRunningUntil",
    "lastPlayedAt",
    "name",
    "ownerId",
    "players",
    "playersOn",
    "severalAtOnce",
    "shareCode",
    "shareSlug",
    "totalAccumulatedSeconds",
    "totalAloneSince",
    "totalRunningSince",
    "trackLosses",
    "updatedAt",
    // A Won Challenge's Winners (#799), none while Players is off
    "winners",
  ];
  const STANDARD_CHALLENGE_KEYS = [
    "accumulatedSeconds",
    "allPlayers",
    "count",
    "createdAt",
    "game",
    "gameId",
    "id",
    "losses",
    "note",
    "pinned",
    "position",
    "resumeOnStart",
    "runningSince",
    "spec",
    "status",
    "target",
    "updatedAt",
    "winConditionId",
    "winnieId",
  ];
  // A Gauntlet's adds its Lives, Per Challenge, In order, its Run and its last Reset, and each Challenge's Run
  const GAUNTLET_KEYS = [
    ...STANDARD_KEYS,
    "celebratedRun",
    "inOrder",
    "lastReset",
    "lives",
    "livesPerChallenge",
    "runNumber",
    "runPlayed",
    "runStartSeconds",
  ].sort();
  const GAUNTLET_CHALLENGE_KEYS = [
    ...STANDARD_CHALLENGE_KEYS,
    "runLosses",
    "runStartSeconds",
  ].sort();

  /**
   * Checks the keys of a Winnie as read and of each of its Challenges.
   * @param read the Winnie as read
   * @param keys the Winnie's keys
   * @param challengeKeys each Challenge's keys
   */
  function expectKeys(read: WinnieRow, keys: string[], challengeKeys: string[]) {
    expect(Object.keys(read).sort()).toEqual(keys);
    expect(read.challenges).not.toHaveLength(0);
    for (const challenge of read.challenges)
      expect(Object.keys(challenge).sort()).toEqual(challengeKeys);
  }

  it("of a Standard Winnie carries only its Game Mode, also in a write's answer and after a switch from a Gauntlet", async () => {
    const owner = await signInAsOwner();
    const plain = await (await postWinnie(owner, { name: "Plain" })).json() as WinnieRow;
    await createChallenge(owner, plain.id, { game: "Celeste" });

    expectKeys(await readWinnie(owner, plain.id), STANDARD_KEYS, STANDARD_CHALLENGE_KEYS);
    const started = await winnieTimer(owner, plain.id, "start");
    expect(started.status).toBe(200);
    expectKeys((await started.json()).winnie, STANDARD_KEYS, STANDARD_CHALLENGE_KEYS);

    await changed(owner, plain.id, { gameMode: "gauntlet", lives: 3 });
    expectKeys(await readWinnie(owner, plain.id), GAUNTLET_KEYS, GAUNTLET_CHALLENGE_KEYS);
    await changed(owner, plain.id, { gameMode: "standard" });
    expectKeys(await readWinnie(owner, plain.id), STANDARD_KEYS, STANDARD_CHALLENGE_KEYS);
  });
});

describe("switching the Game Mode", () => {
  it("to Gauntlet keeps the run state and starts Run 1 with full Lives: the Losses so far cost none", async () => {
    const owner = await signInAsOwner();
    const { winnie, counted } = await playedWinnie(owner, "standard");

    const switched = await changed(owner, winnie.id, { gameMode: "gauntlet", lives: 3 });

    expect(switched).toMatchObject({
      gameMode: "gauntlet",
      lives: 3,
      livesPerChallenge: false,
      runNumber: 1,
      runStartSeconds: 0,
      runPlayed: false,
    });
    const after = await readWinnie(owner, winnie.id);
    expect(runState(after)).toEqual(runState(winnie));
    expect(after.challenges.map(({ runLosses, runStartSeconds }) => ({ runLosses, runStartSeconds }))).toEqual([RUN_AT_START, RUN_AT_START]);
    // The two Losses of before the switch are in the total, not in the Run: none to take back
    await expectError(await undoLoss(owner, counted.id), 409, "no-loss-to-undo");
  });

  it("to Standard keeps the run state and puts the Gauntlet's settings and its Run back to their start", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await playedWinnie(owner, "gauntlet");
    await changed(owner, winnie.id, { livesPerChallenge: true, inOrder: true });
    // A Run beyond the first, as a Reset (#735) leaves it
    await db.update(winnieTable)
      .set({
        runNumber: 3,
        runStartSeconds: 40,
        runPlayed: true,
        celebratedRun: 2,
      })
      .where(eq(winnieTable.id, winnie.id));
    const before = await readWinnie(owner, winnie.id);
    expect(before.challenges.map(c => c.runLosses)).toEqual([0, 2]);

    const switched = await changed(owner, winnie.id, { gameMode: "standard" });

    expect(switched).toMatchObject(STANDARD_AT_START);
    // Its read carries nothing else of the Game Mode ("the Owner's read")
    const after = await readWinnie(owner, winnie.id);
    expect(after).toMatchObject({ gameMode: "standard" });
    expect(runState(after)).toEqual(runState(before));
  });

  it("to Standard with Lives in the same write is refused and changes nothing", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 3 });

    await expectValidationError(await patchWinnie(owner, gauntlet.id, { gameMode: "standard", lives: 5 }), "lives", "invalid");
    expect(await readWinnie(owner, gauntlet.id)).toMatchObject({ gameMode: "gauntlet", lives: 3 });
  });

  it("to the Game Mode it already has changes nothing", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 3 });
    const challenge = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    await lose(owner, challenge.id);

    await changed(owner, gauntlet.id, { gameMode: "gauntlet" });

    const after = await readWinnie(owner, gauntlet.id);
    expect(after).toMatchObject({ gameMode: "gauntlet", lives: 3 });
    expect(after.challenges[0]).toMatchObject({ losses: 1, runLosses: 1 });
  });

  it("works on a Given up Winnie, as every other setting does", async () => {
    const owner = await signInAsOwner();
    const created = await (await postWinnie(owner, { name: "Stuck" })).json() as WinnieRow;
    await createChallenge(owner, created.id, { game: "Celeste" });
    expect((await winnieTimer(owner, created.id, "start")).status).toBe(200);
    expect((await giveUp(owner, created.id)).status).toBe(200);

    expect(await changed(owner, created.id, { gameMode: "gauntlet", lives: 2 })).toMatchObject({ gameMode: "gauntlet", lives: 2 });
    expect(await changed(owner, created.id, { lives: 4 })).toMatchObject({ lives: 4 });
    expect((await readWinnie(owner, created.id)).givenUpAt).not.toBeNull();
  });
});

describe("losses in a Gauntlet", () => {
  it("are tracked with Track losses off: each costs a Life, in the Run and in total, and Undo gives it back", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 3, trackLosses: false });
    const challenge = await createChallenge(owner, gauntlet.id, { game: "Celeste" });

    expect(await lose(owner, challenge.id)).toMatchObject({ losses: 1, runLosses: 1 });
    expect(await lose(owner, challenge.id)).toMatchObject({ losses: 2, runLosses: 2 });

    const undone = await undoLoss(owner, challenge.id);
    expect(undone.status).toBe(200);
    expect(await undone.json()).toMatchObject({ losses: 1, runLosses: 1 });
    expect((await readWinnie(owner, gauntlet.id)).trackLosses).toBe(false);
  });

  it("the Loss that would take the last Life is refused without the confirmation and changes nothing", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 2 });
    const challenge = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    await lose(owner, challenge.id);

    await expectError(await recordLoss(owner, challenge.id), 409, "reset-not-confirmed");

    expect((await readWinnie(owner, gauntlet.id)).challenges[0]).toMatchObject({ status: "todo", losses: 1, runLosses: 1 });
  });

  it("a Won Challenge's Losses stay locked", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 3 });
    const challenge = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    expect((await patchChallenge(owner, challenge.id, { status: "won" })).status).toBe(200);

    await expectError(await recordLoss(owner, challenge.id), 409, "losses-locked");
  });

  it("a Standard Winnie still needs Track losses, and never runs out of Lives", async () => {
    const owner = await signInAsOwner();
    const plain = await (await postWinnie(owner, { name: "Plain" })).json() as WinnieRow;
    const challenge = await createChallenge(owner, plain.id, { game: "Celeste" });

    await expectError(await recordLoss(owner, challenge.id), 409, "losses-not-tracked");

    await changed(owner, plain.id, { trackLosses: true });
    await lose(owner, challenge.id);
    expect(await lose(owner, challenge.id)).toMatchObject({ losses: 2, runLosses: 0 });
  });
});

describe("a Copy of a Gauntlet", () => {
  /**
   * A Gauntlet with 4 Lives Per Challenge, played into a Run beyond the first.
   * @param owner its Owner
   * @returns the Gauntlet
   */
  async function playedGauntlet(owner: SignedInOwner) {
    const gauntlet = await createGauntlet(owner, { lives: 4, livesPerChallenge: true, inOrder: true });
    const challenge = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    await lose(owner, challenge.id);
    await db.update(winnieTable).set({ runNumber: 3, runStartSeconds: 40, runPlayed: true }).where(eq(winnieTable.id, gauntlet.id));
    return gauntlet;
  }

  const AT_RUN_1 = {
    gameMode: "gauntlet",
    lives: 4,
    livesPerChallenge: true,
    inOrder: true,
    runNumber: 1,
    runStartSeconds: 0,
    runPlayed: false,
    celebratedRun: null,
  };

  it("by Duplicate carries the Game Mode, the Lives, Per Challenge and In order, at Run 1", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await playedGauntlet(owner);

    const response = await api(`/api/winnies/${gauntlet.id}/duplicate`, { as: owner, method: "POST" });

    expect(response.status).toBe(200);
    const copy = await response.json() as WinnieRow;
    expect(copy).toMatchObject(AT_RUN_1);
    expect((await readWinnie(owner, copy.id)).challenges[0]).toMatchObject({ losses: 0, ...RUN_AT_START });
  });

  it("by Play this myself! carries the Game Mode, the Lives, Per Challenge and In order, at Run 1", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const gauntlet = await playedGauntlet(owner);

    const response = await api(copyApiPath(gauntlet), {
      as: viewer,
      method: "POST",
      json: { name: "My Gauntlet" },
    });

    expect(response.status).toBe(200);
    const copy = await response.json() as WinnieRow;
    expect(await readWinnie(viewer, copy.id)).toMatchObject(AT_RUN_1);
  });
});
