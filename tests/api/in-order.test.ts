import type { SignedInOwner } from "../support/owner";
import type { WinnieRow } from "../support/rows";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { api } from "./api";
import { challengeTimerOk, confirmReset, createChallenge, createGauntlet, expectError, lose, patchChallenge, patchWinnie, postWinnie, readWinnie, recordLoss, setCount } from "./helpers";

// In order (#739, spec #698): a Gauntlet's Challenges are won top to bottom. Only the topmost Open Challenge is played:
// a timer start, Won, a Counter change and a Loss on any other Open one are refused, while pausing, un-winning and edits
// always go through. Nothing is Pinned In order: switching it on unpins every Challenge, and Pin is refused. The order
// may change until the Run is played, from its first timer start, Won, Counter change or Loss, until the Reset.
// Which Challenge is playable is the Gauntlet rule's, run case by case in `gauntlet-rule.test.ts`.

/**
 * A Gauntlet In order with three Open Challenges, the second and third with a Target.
 * @param owner its Owner
 * @param settings its other settings
 * @returns the Gauntlet and its Challenges' ids, top to bottom
 */
async function inOrderGauntlet(owner: SignedInOwner, settings: Record<string, unknown> = {}) {
  const gauntlet = await createGauntlet(owner, { lives: 3, inOrder: true, ...settings });
  const top = await createChallenge(owner, gauntlet.id, { game: "Super Mario 64", target: 5 });
  const second = await createChallenge(owner, gauntlet.id, { game: "Celeste", target: 5 });
  const third = await createChallenge(owner, gauntlet.id, { game: "Elden Ring" });
  return {
    gauntlet,
    top: top.id,
    second: second.id,
    third: third.id,
  };
}

/**
 * Reorders a Winnie's Challenges.
 * @param owner its Owner
 * @param winnieId the Winnie
 * @param ids every Challenge, in the order to store
 * @returns the answer
 */
function reorder(owner: SignedInOwner, winnieId: string, ids: string[]): Promise<Response> {
  return api(`/api/winnies/${winnieId}/reorder`, {
    as: owner,
    method: "POST",
    json: { ids },
  });
}

/**
 * Starts or stops a Challenge Timer.
 * @param owner its Owner
 * @param challengeId the Challenge
 * @param action start or stop
 * @returns the answer
 */
function timer(owner: SignedInOwner, challengeId: string, action: "start" | "stop"): Promise<Response> {
  return api(`/api/challenges/${challengeId}/timer`, {
    as: owner,
    method: "POST",
    json: { action },
  });
}

/**
 * Steps a Challenge's Counter by one.
 * @param owner its Owner
 * @param challengeId the Challenge
 * @returns the answer
 */
function stepCounter(owner: SignedInOwner, challengeId: string): Promise<Response> {
  return api(`/api/challenges/${challengeId}/counter`, {
    as: owner,
    method: "PATCH",
    json: { op: "step", delta: 1 },
  });
}

/**
 * The Challenges' ids in list order, as the Owner reads them.
 * @param winnie the Winnie as read
 * @returns their ids
 */
function order(winnie: WinnieRow): string[] {
  return winnie.challenges.map(challenge => challenge.id);
}

describe("switching In order", () => {
  it("is off by default, and Create takes it for a Gauntlet", async () => {
    const owner = await signInAsOwner();

    expect(await readWinnie(owner, (await createGauntlet(owner)).id)).toMatchObject({ inOrder: false });
    expect(await readWinnie(owner, (await createGauntlet(owner, { inOrder: true })).id)).toMatchObject({ inOrder: true });
  });

  it("is refused for a Standard Winnie, at Create and in the settings", async () => {
    const owner = await signInAsOwner();

    const refused = await postWinnie(owner, { name: "Plain", inOrder: true });
    expect(refused.status).toBe(422);
    const plain = await (await postWinnie(owner, { name: "Plain" })).json() as WinnieRow;
    expect((await patchWinnie(owner, plain.id, { inOrder: true })).status).toBe(422);
    expect(await readWinnie(owner, plain.id)).toMatchObject({ inOrder: false });
  });

  it("on unpins every Challenge in the same write", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner);
    const pinned = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    const won = await createChallenge(owner, gauntlet.id, { game: "Hades" });
    expect((await patchChallenge(owner, pinned.id, { pinned: true })).status).toBe(200);
    expect((await patchChallenge(owner, won.id, { pinned: true })).status).toBe(200);
    expect((await patchChallenge(owner, won.id, { status: "won" })).status).toBe(200);

    const switched = await patchWinnie(owner, gauntlet.id, { inOrder: true });

    expect(switched.status).toBe(200);
    expect(await switched.json()).toMatchObject({ inOrder: true });
    expect((await readWinnie(owner, gauntlet.id)).challenges.map(challenge => challenge.pinned)).toEqual([false, false]);
  });

  it("goes off when the Gauntlet switches to Standard, and a switch back leaves it off", async () => {
    const owner = await signInAsOwner();
    const { gauntlet } = await inOrderGauntlet(owner);

    expect((await patchWinnie(owner, gauntlet.id, { gameMode: "standard" })).status).toBe(200);
    expect(await readWinnie(owner, gauntlet.id)).toMatchObject({ gameMode: "standard", inOrder: false });
    expect((await patchWinnie(owner, gauntlet.id, { gameMode: "gauntlet" })).status).toBe(200);
    expect(await readWinnie(owner, gauntlet.id)).toMatchObject({ gameMode: "gauntlet", inOrder: false });
  });
});

describe("playing In order", () => {
  it("refuses a timer start, Won, a Counter change and a Loss on any Open Challenge but the topmost", async () => {
    const owner = await signInAsOwner();
    const { gauntlet, second, third } = await inOrderGauntlet(owner);

    for (const locked of [second, third]) {
      await expectError(await timer(owner, locked, "start"), 409, "out-of-order");
      await expectError(await patchChallenge(owner, locked, { status: "won" }), 409, "out-of-order");
      await expectError(await recordLoss(owner, locked), 409, "out-of-order");
    }
    await expectError(await stepCounter(owner, second), 409, "out-of-order");
    await expectError(await setCount(owner, second, 2), 409, "out-of-order");

    const after = await readWinnie(owner, gauntlet.id);
    expect(after.runPlayed).toBe(false);
    expect(after.challenges.slice(1)).toMatchObject([
      {
        status: "todo",
        count: 0,
        runLosses: 0,
        runningSince: null,
      },
      {
        status: "todo",
        count: 0,
        runLosses: 0,
        runningSince: null,
      },
    ]);
  });

  it("plays the topmost, and the next one once it is Won", async () => {
    const owner = await signInAsOwner();
    const { top, second } = await inOrderGauntlet(owner);

    await challengeTimerOk(owner, top, "start");
    expect((await stepCounter(owner, top)).status).toBe(200);
    await lose(owner, top);
    expect((await patchChallenge(owner, top, { status: "won" })).status).toBe(200);

    await challengeTimerOk(owner, second, "start");
    expect((await stepCounter(owner, second)).status).toBe(200);
  });

  it("pauses a timer, un-wins and takes edits and Notes on any Challenge", async () => {
    const owner = await signInAsOwner();
    const { gauntlet, top, second } = await inOrderGauntlet(owner);
    await challengeTimerOk(owner, top, "start");
    // The topmost Won makes the second playable; un-winning it puts the second back behind it
    expect((await patchChallenge(owner, top, { status: "won" })).status).toBe(200);
    await challengeTimerOk(owner, second, "start");
    expect((await patchChallenge(owner, top, { status: "active" })).status).toBe(200);

    await challengeTimerOk(owner, second, "stop");
    expect((await patchChallenge(owner, second, { game: "Celeste B-Sides", spec: "All hearts", note: "Dash early" })).status).toBe(200);

    expect((await readWinnie(owner, gauntlet.id)).challenges[1]).toMatchObject({ game: "Celeste B-Sides", note: "Dash early", runningSince: null });
  });

  it("refuses Pin, and takes an unpin", async () => {
    const owner = await signInAsOwner();
    const { top } = await inOrderGauntlet(owner);

    await expectError(await patchChallenge(owner, top, { pinned: true }), 409, "pinned-in-order");
    expect((await patchChallenge(owner, top, { pinned: false })).status).toBe(200);
  });

  it("puts a Challenge added mid-Run at the end of the Open ones", async () => {
    const owner = await signInAsOwner();
    const { gauntlet, top, second, third } = await inOrderGauntlet(owner);
    expect((await patchChallenge(owner, top, { status: "won" })).status).toBe(200);

    const added = await createChallenge(owner, gauntlet.id, { game: "Hades" });

    expect(order(await readWinnie(owner, gauntlet.id))).toEqual([top, second, third, added.id]);
    await expectError(await timer(owner, added.id, "start"), 409, "out-of-order");
  });

  it("with In order off plays any Challenge and takes Pin again", async () => {
    const owner = await signInAsOwner();
    const { gauntlet, third } = await inOrderGauntlet(owner);

    expect((await patchWinnie(owner, gauntlet.id, { inOrder: false })).status).toBe(200);

    await challengeTimerOk(owner, third, "start");
    expect((await patchChallenge(owner, third, { pinned: true })).status).toBe(200);
  });
});

describe("the order In order", () => {
  it("changes until the Run is played", async () => {
    const owner = await signInAsOwner();
    const { gauntlet, top, second, third } = await inOrderGauntlet(owner);

    expect((await reorder(owner, gauntlet.id, [third, top, second])).status).toBe(204);

    expect(order(await readWinnie(owner, gauntlet.id))).toEqual([third, top, second]);
    // The new topmost is the one playable now
    await challengeTimerOk(owner, third, "start");
  });

  it.each([
    [
      "a timer start",
      (owner: SignedInOwner, top: string) => timer(owner, top, "start"),
    ],
    [
      "a Won",
      (owner: SignedInOwner, top: string) => patchChallenge(owner, top, { status: "won" }),
    ],
    [
      "a Counter change",
      (owner: SignedInOwner, top: string) => stepCounter(owner, top),
    ],
    [
      "a Loss",
      (owner: SignedInOwner, top: string) => recordLoss(owner, top),
    ],
  ])("locks once %s plays the Run", async (_, play) => {
    const owner = await signInAsOwner();
    const { gauntlet, top, second, third } = await inOrderGauntlet(owner);

    expect((await play(owner, top)).status).toBe(200);

    expect(await readWinnie(owner, gauntlet.id)).toMatchObject({ runPlayed: true });
    await expectError(await reorder(owner, gauntlet.id, [third, second, top]), 409, "order-locked");
    expect(order(await readWinnie(owner, gauntlet.id))).toEqual([top, second, third]);
  });

  it("is free again after a Reset, until the new Run is played", async () => {
    const owner = await signInAsOwner();
    const { gauntlet, top, second, third } = await inOrderGauntlet(owner, { lives: 1 });
    await confirmReset(owner, top);

    expect(await readWinnie(owner, gauntlet.id)).toMatchObject({ runNumber: 2, runPlayed: false });
    expect((await reorder(owner, gauntlet.id, [second, top, third])).status).toBe(204);

    await challengeTimerOk(owner, second, "start");
    await expectError(await reorder(owner, gauntlet.id, [top, second, third]), 409, "order-locked");
  });

  it("is free at once when In order goes off, and locks again when it comes back on in a played Run", async () => {
    const owner = await signInAsOwner();
    const { gauntlet, top, second, third } = await inOrderGauntlet(owner);
    await challengeTimerOk(owner, top, "start");

    expect((await patchWinnie(owner, gauntlet.id, { inOrder: false })).status).toBe(200);
    expect((await reorder(owner, gauntlet.id, [second, top, third])).status).toBe(204);

    expect((await patchWinnie(owner, gauntlet.id, { inOrder: true })).status).toBe(200);
    await expectError(await reorder(owner, gauntlet.id, [top, second, third]), 409, "order-locked");
  });

  it("leaves a Standard Winnie's order free, however much it is played", async () => {
    const owner = await signInAsOwner();
    const plain = await (await postWinnie(owner, { name: "Plain" })).json() as WinnieRow;
    const a = await createChallenge(owner, plain.id, { game: "a" });
    const b = await createChallenge(owner, plain.id, { game: "b" });
    await challengeTimerOk(owner, a.id, "start");

    expect((await reorder(owner, plain.id, [b.id, a.id])).status).toBe(204);
    expect(await readWinnie(owner, plain.id)).toMatchObject({ runPlayed: false });
  });
});
