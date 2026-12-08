import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { api } from "./api";
import { createChallenge, createWinnie, expectValidationError, readChallenges } from "./helpers";

const TARGET_CODE = "target-out-of-range";

function counter(owner: SignedInOwner | undefined, challengeId: string, body: unknown): Promise<Response> {
  return api(`/api/challenges/${challengeId}/counter`, { as: owner, method: "PATCH", json: body });
}

function patchStatus(owner: SignedInOwner | undefined, challengeId: string, status: unknown): Promise<Response> {
  return api(`/api/challenges/${challengeId}`, {
    as: owner,
    method: "PATCH",
    json: { status },
  });
}

// A Challenge as the Owner sees it on the Winnie, to pin the response and the stored state together.
async function expectState(owner: SignedInOwner, winnieId: string, res: Response, state: { count: number; status: string; target?: number }) {
  expect(res.status).toBe(200);
  expect(await res.json()).toMatchObject(state);
  expect((await readChallenges(owner, winnieId))[0]).toMatchObject(state);
}

describe("raising the Counter", () => {
  it("raising the Counter to its Target makes the Challenge Won", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 3 });

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "step", delta: 1 }), { count: 1, status: "todo" });
    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "step", delta: 1 }), { count: 2, status: "todo" });
    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "step", delta: 1 }), { count: 3, status: "won" });
  });

  it("setting the Counter to its Target makes the Challenge Won", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 3 });

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "set", count: 3 }), { count: 3, status: "won" });
  });

  it("setting the Counter one below its Target leaves the Challenge todo", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 3 });

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "set", count: 2 }), { count: 2, status: "todo" });
  });

  it("a Counter set above its Target takes the count, and the Challenge is Won", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 5 });

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "set", count: 9 }), { count: 9, status: "won" });
  });

  it("stepping up from the Target counts on past it, and the Challenge stays Won", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 2 });
    await counter(owner, challenge.id, { op: "set", count: 2 });

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "step", delta: 1 }), { count: 3, status: "won" });
    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "step", delta: 1 }), { count: 4, status: "won" });
  });

  it("a step past the Target on a Challenge the Win toggle won counts on from the Target", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 2 });
    await expectState(owner, winnieId, await patchStatus(owner, challenge.id, "won"), { count: 2, status: "won" });

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "step", delta: 1 }), { count: 3, status: "won" });
  });

  it("a step at 9999 is refused as at a bound: the count stays, also at a Target of 9999", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 120 });
    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "set", count: 9998 }), { count: 9998, status: "won" });

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "step", delta: 1 }), { count: 9999, status: "won" });
    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "step", delta: 1 }), { count: 9999, status: "won" });
    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "target", target: 9999 }), { count: 9999, status: "won", target: 9999 });
    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "step", delta: 1 }), { count: 9999, status: "won" });
  });

  it("a count set above 9999 stops at 9999", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 5 });

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "set", count: 10_000 }), { count: 9999, status: "won" });
  });

  it("a Won that stays Won completes nothing again: a step past the Target leaves the Winnie's first completed at", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 2 });
    const reached = await counter(owner, challenge.id, { op: "set", count: 2 });
    const { firstCompletedAt } = await reached.json() as { firstCompletedAt: string };
    expect(firstCompletedAt).toEqual(expect.any(String));

    const past = await counter(owner, challenge.id, { op: "step", delta: 1 });

    expect(await past.json()).toMatchObject({
      count: 3,
      status: "won",
      firstCompletedAt,
      firstCompletedNow: false,
    });
  });
});

describe("lowering the Counter", () => {
  it("stepping down from Won gives todo one below the Target", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 3 });
    await patchStatus(owner, challenge.id, "won");

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "step", delta: -1 }), { count: 2, status: "todo" });
  });

  it("stepping down from past the Target stays Won down to the Target, and un-wins below it", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 3 });
    await counter(owner, challenge.id, { op: "set", count: 5 });

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "step", delta: -1 }), { count: 4, status: "won" });
    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "step", delta: -1 }), { count: 3, status: "won" });
    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "step", delta: -1 }), { count: 2, status: "todo" });
  });

  it("stepping down from 1 reaches 0, and from 0 stays at 0", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 3 });
    await counter(owner, challenge.id, { op: "set", count: 1 });

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "step", delta: -1 }), { count: 0, status: "todo" });
    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "step", delta: -1 }), { count: 0, status: "todo" });
  });
});

describe("un-winning a Challenge with a Counter", () => {
  it("un-winning a Challenge with a Counter puts the Counter one below its Target", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 5 });

    await expectState(owner, winnieId, await patchStatus(owner, challenge.id, "won"), { count: 5, status: "won", target: 5 });
    await expectState(owner, winnieId, await patchStatus(owner, challenge.id, "todo"), { count: 4, status: "todo", target: 5 });
  });

  it("un-winning a Challenge past its Target puts the Counter one below its Target, the Overshoot gone, and winning it again puts it at the Target", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 3 });
    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "set", count: 7 }), { count: 7, status: "won" });

    await expectState(owner, winnieId, await patchStatus(owner, challenge.id, "todo"), { count: 2, status: "todo" });
    await expectState(owner, winnieId, await patchStatus(owner, challenge.id, "won"), { count: 3, status: "won" });
  });

  it("a Counter with a Target of 1 goes to 0 when un-won", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 1 });

    await expectState(owner, winnieId, await patchStatus(owner, challenge.id, "won"), { count: 1, status: "won" });
    await expectState(owner, winnieId, await patchStatus(owner, challenge.id, "todo"), { count: 0, status: "todo" });
  });

  // Whatever non-won status is sent, the Challenge is un-won and its status comes from its time
  // (todo with none). The requested string is not stored.
  it("un-winning with the status active stores todo today", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 5 });
    await patchStatus(owner, challenge.id, "won");

    await expectState(owner, winnieId, await patchStatus(owner, challenge.id, "active"), { count: 4, status: "todo" });
  });

  // A Challenge that isn't Won has nothing to reverse, so setting it todo keeps its count (#210).
  it("patching todo on a Counter that isn't Won leaves its count", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 5 });
    await counter(owner, challenge.id, { op: "set", count: 2 });

    await expectState(owner, winnieId, await patchStatus(owner, challenge.id, "todo"), { count: 2, status: "todo" });
  });
});

describe("a Challenge without a Counter", () => {
  it("winning and un-winning a Challenge without a Counter work", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });

    await expectState(owner, winnieId, await patchStatus(owner, challenge.id, "won"), { count: 0, status: "won", target: 0 });
    await expectState(owner, winnieId, await patchStatus(owner, challenge.id, "todo"), { count: 0, status: "todo", target: 0 });
  });

  it("stepping or setting the Counter of a Challenge without one changes nothing", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "step", delta: 1 }), { count: 0, status: "todo", target: 0 });
    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "set", count: 4 }), { count: 0, status: "todo", target: 0 });
  });
});

describe("changing the Target", () => {
  it("lowering the Target below the count wins the Challenge", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 5 });
    await counter(owner, challenge.id, { op: "set", count: 4 });

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "target", target: 3 }), { count: 4, status: "won", target: 3 });
  });

  // Spec #603, story 27: a Target edit does not lower the count.
  it("a Won Challenge past its Target keeps its count and stays Won while the count is at or over the new Target", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 120 });
    await counter(owner, challenge.id, { op: "set", count: 132 });

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "target", target: 100 }), { count: 132, status: "won", target: 100 });
    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "target", target: 132 }), { count: 132, status: "won", target: 132 });
    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "target", target: 133 }), { count: 132, status: "todo", target: 133 });
  });

  it("raising the Target of a Won Challenge gives todo", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 3 });
    await patchStatus(owner, challenge.id, "won");

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "target", target: 5 }), { count: 3, status: "todo", target: 5 });
  });

  it("removing the Counter from a Won Challenge gives todo", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 5 });
    await patchStatus(owner, challenge.id, "won");

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "target", target: null }), { count: 5, status: "todo", target: 0 });
  });

  it("a Target of 1 and of 9999 is accepted", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 5 });

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "target", target: 9999 }), { count: 0, status: "todo", target: 9999 });
    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "target", target: 1 }), { count: 0, status: "todo", target: 1 });
  });

  it("giving a Challenge without a Counter a Target starts it at 0", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });

    await expectState(owner, winnieId, await counter(owner, challenge.id, { op: "target", target: 4 }), { count: 0, status: "todo", target: 4 });
  });
});

describe("an invalid Counter request", () => {
  it("set rejects a negative count", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 5 });

    await expectValidationError(await counter(owner, challenge.id, { op: "set", count: -1 }), "count", "count-negative");
    await expectValidationError(await counter(owner, challenge.id, { op: "set", count: 1.5 }), "count", "invalid");

    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({ count: 0, status: "todo" });
  });

  it("target rejects anything but a whole number from 1 to 9999", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 5 });

    for (const target of [0, -1, 1.5, 10000, "5"])
      await expectValidationError(await counter(owner, challenge.id, { op: "target", target }), "target", TARGET_CODE);

    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({ target: 5 });
  });

  it("a step other than 1 or -1, an unknown op and a missing op are rejected", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 5 });

    await expectValidationError(await counter(owner, challenge.id, { op: "step", delta: 2 }), "delta", "invalid");
    await expectValidationError(await counter(owner, challenge.id, { op: "reset" }), "op", "invalid");
    await expectValidationError(await counter(owner, challenge.id, { delta: 1 }), "op", "invalid");

    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({ count: 0, status: "todo" });
  });

  it("a status that is not todo, active or won is rejected", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });

    await expectValidationError(await patchStatus(owner, challenge.id, "done"), "status", "invalid");

    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({ status: "todo" });
  });
});

describe("the Counter without being allowed", () => {
  it("signed out, PATCH /api/challenges/:id/counter is rejected", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 3 });

    const valid = await counter(undefined, challenge.id, { op: "step", delta: 1 });
    expect(valid.status).toBe(401);
    expect(await valid.text()).toContain("not-signed-in");

    // 401 comes before the validation
    const invalid = await counter(undefined, challenge.id, { op: "set", count: -1 });
    expect(invalid.status).toBe(401);
    expect(await invalid.text()).toContain("not-signed-in");

    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({ count: 0, status: "todo" });
  });

  it("signed out, winning and un-winning a Challenge is rejected", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 3 });

    const won = await patchStatus(undefined, challenge.id, "won");
    expect(won.status).toBe(401);
    expect(await won.text()).toContain("not-signed-in");
    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({ count: 0, status: "todo" });

    await patchStatus(owner, challenge.id, "won");
    const unwon = await patchStatus(undefined, challenge.id, "todo");
    expect(unwon.status).toBe(401);
    expect(await unwon.text()).toContain("not-signed-in");
    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({ count: 3, status: "won" });
  });

  it("another Owner cannot win, un-win or count my Challenge", async () => {
    const me = await signInAsOwner();
    const other = await signInAsOwner();
    const { id: winnieId } = await createWinnie(me);
    const challenge = await createChallenge(me, winnieId, { game: "Hollow Knight", target: 3 });
    await counter(me, challenge.id, { op: "set", count: 1 });

    // Another Owner's request is checked after its body, so these are valid ones.
    const won = await patchStatus(other, challenge.id, "won");
    expect(won.status).toBe(403);
    expect(await won.text()).toContain("not-your-challenge");

    const unwon = await patchStatus(other, challenge.id, "todo");
    expect(unwon.status).toBe(403);
    expect(await unwon.text()).toContain("not-your-challenge");

    const stepped = await counter(other, challenge.id, { op: "step", delta: 1 });
    expect(stepped.status).toBe(403);
    expect(await stepped.text()).toContain("not-your-challenge");

    const set = await counter(other, challenge.id, { op: "set", count: 3 });
    expect(set.status).toBe(403);
    expect(await set.text()).toContain("not-your-challenge");

    const retargeted = await counter(other, challenge.id, { op: "target", target: 9 });
    expect(retargeted.status).toBe(403);
    expect(await retargeted.text()).toContain("not-your-challenge");

    expect((await readChallenges(me, winnieId))[0]).toMatchObject({ count: 1, status: "todo", target: 3 });
  });
});
