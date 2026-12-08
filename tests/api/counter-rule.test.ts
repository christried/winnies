import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { countedChallenge } from "../../shared/utils/counter";
import { signInAsOwner } from "../support/owner";
import { challengeTimerOk, createChallenge, createWinnie, patchChallenge, readChallenges, setCount } from "./helpers";

// The Counter shows a count at once by `countedChallenge` (#417) and then saves it through the Counter's route, whose
// rule is the server's (`setChallengeCounter`). The two must agree, or a row would jump when the answer lands: each
// case below sets up a Challenge, asks `countedChallenge` what the count makes of it as the Owner reads it, and checks
// that the server stores exactly that.

/** Where a case's Challenge stands before the count. */
interface Start {
  /** The Counter's Target; 0 for no Counter */
  target: number;
  /** The count before, set through the Counter's route */
  count?: number;
  /** Its Challenge Timer runs */
  running?: boolean;
  /** It is Won, by the Win toggle */
  won?: boolean;
}

// The Challenge of a case, as the Owner reads it on the Winnie.
async function challengeAt(owner: SignedInOwner, winnieId: string, start: Start) {
  const challenge = await createChallenge(owner, winnieId, start.target > 0
    ? { game: "Hollow Knight", target: start.target }
    : { game: "Hollow Knight" });
  if (start.count)
    expect((await setCount(owner, challenge.id, start.count)).status).toBe(200);
  if (start.running)
    await challengeTimerOk(owner, challenge.id, "start");
  if (start.won)
    expect((await patchChallenge(owner, challenge.id, { status: "won" })).status).toBe(200);
  return (await readChallenges(owner, winnieId))[0]!;
}

describe("the Counter's count, shown at once and stored by the server", () => {
  it.each<[string, Start, number]>([
    [
      "Open, set below its Target",
      { target: 3 },
      2,
    ],
    [
      "Open, set to its Target",
      { target: 3 },
      3,
    ],
    [
      "Open, set past its Target",
      { target: 3 },
      9,
    ],
    [
      "Open, set back to 0",
      { target: 3, count: 2 },
      0,
    ],
    [
      "Open and running, set below its Target",
      { target: 3, running: true },
      1,
    ],
    [
      "Open and running, set to its Target",
      { target: 3, running: true },
      3,
    ],
    [
      "Won, set below its Target",
      { target: 3, won: true },
      1,
    ],
    [
      "Won from a running timer, set below its Target",
      { target: 3, running: true, won: true },
      1,
    ],
    [
      "Won, set to its Target again",
      { target: 3, won: true },
      3,
    ],
    [
      "Open, set past 9999",
      { target: 3 },
      10_000,
    ],
    [
      "Won past its Target, set further past it",
      { target: 3, count: 5 },
      8,
    ],
    [
      "Won past its Target, set back to its Target",
      { target: 3, count: 5 },
      3,
    ],
    [
      "Won past its Target, set below its Target",
      { target: 3, count: 5 },
      2,
    ],
    [
      "without a Counter",
      { target: 0 },
      4,
    ],
  ])("agrees for a Challenge %s", async (_, start, count) => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const before = await challengeAt(owner, winnieId, start);
    const shown = countedChallenge(before, count);

    const response = await setCount(owner, before.id, count);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject(shown);
    expect((await readChallenges(owner, winnieId))[0]).toMatchObject(shown);
  });
});
