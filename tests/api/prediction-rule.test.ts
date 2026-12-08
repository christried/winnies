import type { SignedInOwner } from "../support/owner";
import type { ChallengeRow } from "../support/rows";
import type { RuleStart } from "../support/rule-cases";
import { setTimeout as sleep } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { RETARGET_CASES, STOP_CASES, UNWIN_CASES, WIN_CASES } from "../support/rule-cases";
import { api } from "./api";
import { challengeTimerOk, createChallenge, createWinnie, MIN_RUN_MS, patchChallenge, readChallenges, readWinnie, winnieTimer } from "./helpers";

// The Workspace shows a Won, an un-win, a Remove counter and the timers a completing write stops before the server
// answered (spec #517), by the shared functions `wonChallenge`, `unwonChallenge`, `retargetedChallenge` and
// `stoppedTimer`. The server writes the same rules in SQL. Both sides run one table of cases
// (`tests/support/rule-cases.ts`): the shared functions in their unit tests, the server here. Each case builds its
// Challenge through the routes, checks that the server reads it as the table says, makes the change and checks that the
// server stores what the table says.

function counter(owner: SignedInOwner, challengeId: string, body: unknown): Promise<Response> {
  return api(`/api/challenges/${challengeId}/counter`, { as: owner, method: "PATCH", json: body });
}

/**
 * Builds a case's Challenge on a Winnie of its own and reads it back.
 * @param owner the Owner
 * @param start where the Challenge stands before the change
 * @returns the Winnie's id and the Challenge as the Owner reads it
 */
async function challengeAt(owner: SignedInOwner, start: RuleStart): Promise<{ winnieId: string; before: ChallengeRow }> {
  const { id: winnieId } = await createWinnie(owner);
  const won = start.status === "won";
  const challenge = await createChallenge(owner, winnieId, start.target > 0
    ? { game: "Hollow Knight", target: start.target }
    : { game: "Hollow Knight" });
  // A Won puts the Counter at its Target itself; a count past the Target is counted, which wins by the Counter.
  if (start.count > 0 && (!won || start.count > start.target))
    expect((await counter(owner, challenge.id, { op: "set", count: start.count })).status).toBe(200);
  if (start.ran) {
    await challengeTimerOk(owner, challenge.id, "start");
    await sleep(MIN_RUN_MS);
    await challengeTimerOk(owner, challenge.id, "stop");
  }
  if (start.running)
    await challengeTimerOk(owner, challenge.id, "start");
  if (won)
    expect((await patchChallenge(owner, challenge.id, { status: "won" })).status).toBe(200);

  const before = (await readChallenges(owner, winnieId))[0]!;
  expect(before).toMatchObject({ status: start.status, target: start.target, count: start.count });
  expect(before.runningSince !== null).toBe(start.running ?? false);
  expect(before.accumulatedSeconds > 0).toBe(start.ran ?? false);
  return { winnieId, before };
}

/** The least a timer that ran through `ranFor` has banked. */
const BANKED_SECONDS = Math.floor(MIN_RUN_MS / 1000);

/**
 * How long a case lets its timer run before the change.
 * @param banks the case's timer runs until the change
 * @returns the wait in milliseconds
 */
function ranFor(banks: boolean): number {
  return banks
    ? MIN_RUN_MS
    : 0;
}

/**
 * Checks what a timer holds after the change that stopped it.
 * @param seconds what it holds now
 * @param before what it held before
 * @param banks it ran until the change, for `ranFor`: the time is added; else it holds what it held
 */
function expectBanked(seconds: number, before: number, banks: boolean) {
  if (banks)
    expect(seconds).toBeGreaterThanOrEqual(before + BANKED_SECONDS);
  else
    expect(seconds).toBe(before);
}

describe("a new Target, as the Workspace predicts it and the server stores it", () => {
  it.each(RETARGET_CASES)("$name", async ({ before: start, target, after }) => {
    const owner = await signInAsOwner();
    const { winnieId, before } = await challengeAt(owner, start);

    const response = await counter(owner, before.id, {
      op: "target",
      target: target === 0
        ? null
        : target,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject(after);
    expect((await readChallenges(owner, winnieId))[0]).toMatchObject(after);
  });
});

describe("a Won, as the Workspace predicts it and the server stores it", () => {
  it.each(WIN_CASES)("$name", async ({ before: start, after, banks }) => {
    const owner = await signInAsOwner();
    const { winnieId, before } = await challengeAt(owner, start);
    await sleep(ranFor(banks));

    const response = await patchChallenge(owner, before.id, { status: "won" });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject(after);
    const stored = (await readChallenges(owner, winnieId))[0]!;
    expect(stored).toMatchObject(after);
    expectBanked(stored.accumulatedSeconds, before.accumulatedSeconds, banks);
  });
});

describe("an un-win, as the Workspace predicts it and the server stores it", () => {
  it.each(UNWIN_CASES)("$name", async ({ before: start, after }) => {
    const owner = await signInAsOwner();
    const { winnieId, before } = await challengeAt(owner, start);

    const response = await patchChallenge(owner, before.id, { status: "active" });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject(after);
    expect((await readChallenges(owner, winnieId))[0]).toMatchObject(after);
  });
});

describe("the Total Timer of a Winnie its last Won completes, as the Workspace predicts it and the server stores it", () => {
  it.each(STOP_CASES)("$name", async ({ running, banks }) => {
    const owner = await signInAsOwner();
    const { winnieId, before } = await challengeAt(owner, { status: "todo", target: 0, count: 0 });
    const started = await winnieTimer(owner, winnieId, running
      ? "start"
      : "stop");
    expect(started.status).toBe(200);
    await sleep(ranFor(banks));

    expect((await patchChallenge(owner, before.id, { status: "won" })).status).toBe(200);

    const stored = await readWinnie(owner, winnieId);
    expect(stored.totalRunningSince).toBeNull();
    expectBanked(stored.totalAccumulatedSeconds, 0, banks);
  });
});
