import type { AdminExpectedTime, AdminGameDetail, AdminPart, AdminTimeCheck, AdminWinCondition } from "../../shared/utils/admin-catalog";
import type { SignedInOwner } from "../support/owner";
import { afterAll, describe, expect, it } from "vitest";
import { createTestDb } from "../support/db";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { expectError, expectValidationError, patchChallenge, timerAt, uniqueWord, winnieWith } from "./helpers";

// An Admin's Expected time (spec #654 stories 60 to 62, #706): the Expected time whatever is counted, the median shown
// beside it, removed back to the median, whole minutes from 1 minute to 999 hours. The Catalog is one for the whole run,
// so every test plays Games of its own.

const { db, pool } = createTestDb();
afterAll(() => pool.end());

const MINUTE = 60;
const HOUR = 3600;

/**
 * Wins a Challenge with a time as its Owner, and lets the time count as an Admin.
 * @param admin the Admin
 * @param owner the Challenge's Owner
 * @param challenge the Challenge
 * @param challenge.id its id
 * @param seconds its time
 */
async function winAndCount(admin: SignedInOwner, owner: SignedInOwner, challenge: { id: string }, seconds: number) {
  await timerAt(db, challenge.id, seconds, null);
  expect((await patchChallenge(owner, challenge.id, { status: "won" })).status).toBe(200);

  const rows: AdminTimeCheck[] = [];
  let after: string | undefined;
  for (;;) {
    const part: AdminPart<AdminTimeCheck> = await (await api(`/api/admin/catalog/time-checks?${new URLSearchParams(after
      ? { after }
      : {})}`, { as: admin })).json();
    rows.push(...part.rows);
    if (!part.more)
      break;
    after = part.rows.at(-1)!.id;
  }
  const seen = rows.find(row => row.id === challenge.id)!;
  const given = await api(`/api/admin/catalog/time-checks/${seen.id}`, {
    as: admin,
    method: "PATCH",
    json: { result: "counts", seconds: seen.seconds, winConditionId: seen.winConditionId },
  });
  expect(given.status).toBe(200);
}

/**
 * Sets or removes a Win Condition's Expected time as an Admin.
 * @param admin the Admin
 * @param winConditionId the Win Condition
 * @param seconds the time, null to remove it, or whatever is to be refused
 * @returns the answer
 */
function setExpectedTime(admin: SignedInOwner, winConditionId: string, seconds: unknown): Promise<Response> {
  return api(`/api/admin/catalog/win-conditions/${winConditionId}/expected-time`, {
    as: admin,
    method: "PUT",
    json: { seconds },
  });
}

/**
 * A Win Condition as its Game's page shows it.
 * @param admin the Admin
 * @param seen a Challenge of it
 * @param seen.gameId its Game
 * @param seen.winConditionId its Win Condition
 * @returns the Win Condition's row
 */
async function winConditionOf(admin: SignedInOwner, { gameId, winConditionId }: { gameId: string; winConditionId: string }): Promise<AdminWinCondition> {
  const response = await api(`/api/admin/catalog/games/${gameId}`, { as: admin });
  expect(response.status).toBe(200);
  const detail: AdminGameDetail = await response.json();
  return detail.winConditions.find(one => one.id === winConditionId)!;
}

/**
 * The Expected time of the open Time check of a Challenge as the list shows it.
 * @param admin the Admin
 * @param challengeId the Challenge
 * @returns its Expected time
 */
async function listedExpected(admin: SignedInOwner, challengeId: string): Promise<number | null | undefined> {
  let after: string | undefined;
  for (;;) {
    const part: AdminPart<AdminTimeCheck> = await (await api(`/api/admin/catalog/time-checks?${new URLSearchParams(after
      ? { after }
      : {})}`, { as: admin })).json();
    const row = part.rows.find(one => one.id === challengeId);
    if (row)
      return row.expectedSeconds;
    if (!part.more)
      return undefined;
    after = part.rows.at(-1)!.id;
  }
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

    await winAndCount(admin, owner, hitless, 2 * HOUR);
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
    await winAndCount(admin, owner, hitless, 45 * MINUTE);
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
    await winAndCount(admin, owner, counted, HOUR);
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
