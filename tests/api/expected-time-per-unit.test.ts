import type { AdminCountable } from "../../shared/utils/admin-catalog";
import type { CountedChallenge } from "../support/expected-time-cases";
import type { SignedInOwner } from "../support/owner";
import type { ChallengeRow } from "../support/rows";
import { afterAll, describe, expect, it } from "vitest";
import { createTestDb } from "../support/db";
import { EXPECTED_TIME_CASES } from "../support/expected-time-cases";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { allTimeChecks, deleteChallenge, expectError, expectValidationError, giveTimeCheck, patchChallenge, readWinnie, setCount, setCountable, setExpectedTime, timeChecksOf, timerAt, uniqueWord, winConditionOf, winnieWith } from "./helpers";

// An Expected time is for one Unit (ADR 0016, spec #808 stories 20 to 25, #838): a counted time keeps its Units, the
// Counter's count at its Time check for a Challenge with a Counter, Overshoot included, else 1; the Expected time drawn
// from counted times is their median per Unit; and a Variant is Countable as an Admin chooses, until then when any of
// its counted times came from a Challenge with a Counter. The Catalog is one for the whole run, so every test plays
// Games of its own.

const { db, pool } = createTestDb();
afterAll(() => pool.end());

const MINUTE = 60;

/**
 * Wins a Challenge with a time as its Owner: with a Counter by counting to its count, else by its Won.
 * @param owner its Owner
 * @param challengeId the Challenge
 * @param won its time, Target and count
 */
async function winAs(owner: SignedInOwner, challengeId: string, won: CountedChallenge) {
  await timerAt(db, challengeId, won.seconds, null);
  const response = won.target > 0
    ? await setCount(owner, challengeId, won.count)
    : await patchChallenge(owner, challengeId, { status: "won" });
  expect(response.status).toBe(200);
}

/**
 * Plays Won Challenges in one Variant of a Game of the test's own, and lets an Admin count each one's time.
 * @param admin the Admin
 * @param owner the Owner who plays them
 * @param challenges each Challenge's time, Target and count; none plays one Challenge that is not Won
 * @returns the Challenges as created
 */
async function countedIn(admin: SignedInOwner, owner: SignedInOwner, challenges: readonly CountedChallenge[]): Promise<ChallengeRow[]> {
  const word = uniqueWord();
  const inputs = challenges.length === 0
    ? [
        { game: `Mystery Heroes ${word}`, spec: "Wins" },
      ]
    : challenges.map(one => ({
        game: `Mystery Heroes ${word}`,
        spec: "Wins",
        ...(one.target > 0 && { target: one.target }),
      }));
  const { challenges: created } = await winnieWith(owner, inputs);
  for (const [i, won] of challenges.entries())
    await winAs(owner, created[i]!.id, won);
  for (const seen of await timeChecksOf(admin, word))
    await giveTimeCheck(admin, seen, "counts");
  return created;
}

// The table the shared functions run too (`tests/support/expected-time-cases.ts`).
describe("a Variant's Expected time and Countable", () => {
  it.each(EXPECTED_TIME_CASES)("$name", async ({ counted, choice, medianSeconds, countable }) => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const [first] = await countedIn(admin, owner, counted);
    // The Admin's choice, or none: clearing one that was never set leaves it so
    expect((await setCountable(admin, first!.winConditionId, choice)).status).toBe(200);

    expect(await winConditionOf(admin, first!)).toMatchObject({
      countedTimeCount: counted.length,
      medianSeconds,
      expectedSeconds: medianSeconds,
      adminCountable: choice,
      countable,
    });
  });
});

describe("a counted time's Units", () => {
  it("are the ones at its Time check: counting on past the Target later changes nothing", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const [wins] = await countedIn(admin, owner, [
      { seconds: 90 * MINUTE, target: 3, count: 3 },
    ]);
    expect(await winConditionOf(admin, wins!)).toMatchObject({ medianSeconds: 30 * MINUTE, countable: true });

    expect((await setCount(owner, wins!.id, 6)).status).toBe(200);
    // Still Won with the time it was counted with: it counts, with its Units of then
    expect(await winConditionOf(admin, wins!)).toMatchObject({ countedTimeCount: 1, medianSeconds: 30 * MINUTE });
  });

  it("outlive the Challenge, and so does its Counter for the Countable rule", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const [wins] = await countedIn(admin, owner, [
      { seconds: 40 * MINUTE, target: 2, count: 2 },
    ]);
    // The Variant stays in the Catalog through a Challenge that is not Won
    const { challenges: [open] } = await winnieWith(owner, [
      { game: wins!.game, spec: "Wins" },
    ]);

    expect((await deleteChallenge(owner, wins!.id)).status).toBe(200);
    expect(await winConditionOf(admin, open!)).toMatchObject({ countedTimeCount: 1, medianSeconds: 20 * MINUTE, countable: true });
  });
});

describe("the Countable of a Variant", () => {
  it("is in the list of Time checks, and what giving a check answers", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const word = uniqueWord();
    const { challenges: [first, second] } = await winnieWith(owner, [
      { game: `Mystery Heroes ${word}`, spec: "Wins", target: 2 },
      { game: `Mystery Heroes ${word}`, spec: "Wins", target: 2 },
    ]);
    await winAs(owner, first!.id, { seconds: 40 * MINUTE, target: 2, count: 2 });
    await winAs(owner, second!.id, { seconds: 50 * MINUTE, target: 2, count: 2 });
    const [seen, waiting] = await timeChecksOf(admin, word);
    expect(seen).toMatchObject({ countable: false, expectedSeconds: null });

    // The first counted time with a Counter makes it Countable
    expect((await giveTimeCheck(admin, seen!, "counts")).winCondition).toEqual({
      id: first!.winConditionId,
      countedTimeCount: 1,
      expectedSeconds: 20 * MINUTE,
      countable: true,
    });
    expect((await timeChecksOf(admin, word)).find(row => row.id === waiting!.id)).toMatchObject({ countable: true, expectedSeconds: 20 * MINUTE });
  });

  it("is an Admin's choice, which clearing gives back to the rule", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const [wins] = await countedIn(admin, owner, [
      { seconds: 30 * MINUTE, target: 1, count: 1 },
    ]);

    const set = await setCountable(admin, wins!.winConditionId, false);
    expect(set.status).toBe(200);
    expect(await set.json()).toEqual({
      id: wins!.winConditionId,
      adminCountable: false,
      countable: false,
    } satisfies AdminCountable);

    const cleared = await setCountable(admin, wins!.winConditionId, null);
    expect(cleared.status).toBe(200);
    expect(await cleared.json()).toEqual({
      id: wins!.winConditionId,
      adminCountable: null,
      countable: true,
    } satisfies AdminCountable);
    expect(await winConditionOf(admin, wins!)).toMatchObject({ adminCountable: null, countable: true });
  });

  it("leaves an Admin's Expected time as it is, which is per Unit too", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const [wins] = await countedIn(admin, owner, [
      { seconds: 30 * MINUTE, target: 3, count: 3 },
    ]);
    expect((await setExpectedTime(admin, wins!.winConditionId, 15 * MINUTE)).status).toBe(200);
    expect((await setCountable(admin, wins!.winConditionId, true)).status).toBe(200);

    expect(await winConditionOf(admin, wins!)).toMatchObject({
      medianSeconds: 10 * MINUTE,
      adminExpectedSeconds: 15 * MINUTE,
      expectedSeconds: 15 * MINUTE,
      countable: true,
    });
  });

  it("is refused for anything but true, false or null, and for a Variant that is not there", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [wins] } = await winnieWith(owner, [
      { game: `Mystery Heroes ${uniqueWord()}`, spec: "Wins" },
    ]);

    for (const refused of ["true", 1, 0, "yes"])
      await expectValidationError(await setCountable(admin, wins!.winConditionId, refused), "countable", "invalid");
    await expectValidationError(await api(`/api/admin/catalog/win-conditions/${wins!.winConditionId}/countable`, { as: admin, method: "PUT", json: {} }), "countable", "invalid");
    expect(await winConditionOf(admin, wins!)).toMatchObject({ adminCountable: null });

    await expectError(await setCountable(admin, crypto.randomUUID(), true), 404, "win-condition-not-found");
  });

  it("carries nothing to an Owner", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const [wins] = await countedIn(admin, owner, [
      { seconds: 30 * MINUTE, target: 3, count: 3 },
    ]);
    expect((await setCountable(admin, wins!.winConditionId, true)).status).toBe(200);

    expect(JSON.stringify(await readWinnie(owner, wins!.winnieId))).not.toMatch(/countable|units/i);
    expect((await allTimeChecks(admin)).some(row => row.id === wins!.id)).toBe(false);
  });
});
