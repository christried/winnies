import type { AdminExpectedTime } from "../../shared/utils/admin-catalog";
import type { SignedInOwner } from "../support/owner";
import { afterAll, describe, expect, it } from "vitest";
import { createTestDb } from "../support/db";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { allTimeChecks, expectError, expectValidationError, patchChallenge, setExpectedTime, timerAt, uniqueWord, winAndCheck, winConditionOf, winnieWith } from "./helpers";

// An Admin's Expected time (spec #654 stories 60 to 62, #706): the Expected time whatever is counted, the median shown
// beside it, removed back to the median, whole minutes from 1 minute to 999 hours. The Catalog is one for the whole run,
// so every test plays Games of its own.

const { db, pool } = createTestDb();
afterAll(() => pool.end());

const MINUTE = 60;
const HOUR = 3600;

/**
 * The Expected time of the open Time check of a Challenge as the list shows it.
 * @param admin the Admin
 * @param challengeId the Challenge
 * @returns its Expected time
 */
async function listedExpected(admin: SignedInOwner, challengeId: string): Promise<number | null | undefined> {
  return (await allTimeChecks(admin)).find(row => row.id === challengeId)?.expectedSeconds;
}

describe("an Admin's Expected time", () => {
  it("is the Expected time with no counted time, and the median shows beside it once there is one", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    expect(await winConditionOf(admin, hitless)).toMatchObject({ adminExpectedSeconds: null, medianSeconds: null, expectedSeconds: null });

    const set = await setExpectedTime(admin, hitless.winConditionId, 90 * MINUTE);
    expect(set.status).toBe(200);
    expect(await set.json()).toEqual({
      id: hitless.winConditionId,
      adminExpectedSeconds: 5400,
      medianSeconds: null,
      expectedSeconds: 5400,
    } satisfies AdminExpectedTime);

    await winAndCheck(db, admin, owner, hitless.id, 2 * HOUR, "counts");
    // Theirs is the Expected time whatever is counted, the median is there to see how far off it is
    expect(await winConditionOf(admin, hitless)).toMatchObject({
      countedTimeCount: 1,
      adminExpectedSeconds: 5400,
      medianSeconds: 7200,
      expectedSeconds: 5400,
    });
  });

  it("is removed back to the median", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winAndCheck(db, admin, owner, hitless.id, 45 * MINUTE, "counts");
    expect((await setExpectedTime(admin, hitless.winConditionId, 3 * HOUR)).status).toBe(200);
    expect(await winConditionOf(admin, hitless)).toMatchObject({ adminExpectedSeconds: 3 * HOUR, medianSeconds: 2700, expectedSeconds: 3 * HOUR });

    const removed = await setExpectedTime(admin, hitless.winConditionId, null);
    expect(removed.status).toBe(200);
    expect(await removed.json()).toEqual({
      id: hitless.winConditionId,
      adminExpectedSeconds: null,
      medianSeconds: 2700,
      expectedSeconds: 2700,
    } satisfies AdminExpectedTime);
    expect(await winConditionOf(admin, hitless)).toMatchObject({ adminExpectedSeconds: null, medianSeconds: 2700, expectedSeconds: 2700 });
  });

  it("is what the list of Time checks shows as the Expected time, as it is now", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [counted, waiting] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winAndCheck(db, admin, owner, counted.id, HOUR, "counts");
    await timerAt(db, waiting.id, 30 * MINUTE, null);
    expect((await patchChallenge(owner, waiting.id, { status: "won" })).status).toBe(200);
    expect(await listedExpected(admin, waiting.id)).toBe(HOUR);

    expect((await setExpectedTime(admin, waiting.winConditionId, 10 * MINUTE)).status).toBe(200);
    expect(await listedExpected(admin, waiting.id)).toBe(10 * MINUTE);

    expect((await setExpectedTime(admin, waiting.winConditionId, null)).status).toBe(200);
    expect(await listedExpected(admin, waiting.id)).toBe(HOUR);
  });

  it("can be set on \"no Win Condition\" too, and is the answer of its own Win Condition only", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [plain, hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}` },
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    expect((await setExpectedTime(admin, plain.winConditionId, MINUTE)).status).toBe(200);
    expect(await winConditionOf(admin, plain)).toMatchObject({ adminExpectedSeconds: 60, expectedSeconds: 60 });
    expect(await winConditionOf(admin, hitless)).toMatchObject({ adminExpectedSeconds: null, expectedSeconds: null });
  });
});

describe("the range of an Admin's Expected time", () => {
  it("is whole minutes from 1 minute to 999 hours, and the bounds are in", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    const id = hitless.winConditionId;

    expect((await setExpectedTime(admin, id, 999 * HOUR)).status).toBe(200);
    expect(await winConditionOf(admin, hitless)).toMatchObject({ adminExpectedSeconds: 999 * HOUR });
    expect((await setExpectedTime(admin, id, MINUTE)).status).toBe(200);
    expect(await winConditionOf(admin, hitless)).toMatchObject({ adminExpectedSeconds: MINUTE });

    for (const refused of [
      0,
      59,
      61,
      90,
      -MINUTE,
      999 * HOUR + MINUTE,
      1000 * HOUR,
      1.5 * MINUTE,
      "5400",
      true,
    ]) {
      await expectValidationError(await setExpectedTime(admin, id, refused), "seconds", "expected-time-out-of-range");
    }
    await expectValidationError(await api(`/api/admin/catalog/win-conditions/${id}/expected-time`, { as: admin, method: "PUT", json: {} }), "seconds", "expected-time-out-of-range");
    // Nothing was written by a refusal
    expect(await winConditionOf(admin, hitless)).toMatchObject({ adminExpectedSeconds: MINUTE });
  });

  it("answers 404 for a Win Condition that is not there", async () => {
    const admin = await signInAsAdmin();
    await expectError(await setExpectedTime(admin, crypto.randomUUID(), HOUR), 404, "win-condition-not-found");
  });
});
