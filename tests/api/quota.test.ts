import type { SignedInOwner } from "../support/owner";
import type { ChallengeRow } from "../support/rows";
import { describe, expect, it } from "vitest";
import { ageCreations } from "../support/creations";
import { signInAsOwner } from "../support/owner";
import { api } from "./api";
import { createChallenge, createWinnie, deleteChallenge, duplicateChallenge, expectValidationError, listWinnies, postChallenge, postWinnie, readChallenges } from "./helpers";

const DAY_MS = 24 * 3_600_000;

const WINNIE_QUOTA_MESSAGE = "You can create 10 Winnies per day.";
const CHALLENGE_QUOTA_MESSAGE = "You can add 200 Challenges per day.";
const FULL_WINNIE_MESSAGE = "A Winnie can hold 50 Challenges.";

/** The moment a creation turns 24 hours old, as the refusal carries it. */
function dayAfter(createdAt: string): string {
  return new Date(Date.parse(createdAt) + DAY_MS).toISOString();
}

async function createTen(owner: SignedInOwner) {
  const winnies = [];
  for (let i = 1; i <= 10; i++)
    winnies.push(await createWinnie(owner, `Winnie ${i}`));
  return winnies;
}

function deleteWinnie(owner: SignedInOwner, winnieId: string): Promise<Response> {
  return api(`/api/winnies/${winnieId}`, { as: owner, method: "DELETE" });
}

describe("the Winnie Quota", () => {
  it("counts creations: after 10 Winnies, deleting one gives nothing back", async () => {
    const owner = await signInAsOwner();
    const winnies = await createTen(owner);
    expect((await deleteWinnie(owner, winnies[0]!.id)).status).toBe(200);

    const refused = await postWinnie(owner, { name: "Eleventh" });

    expect(refused.status).toBe(429);
    expect(await listWinnies(owner)).toHaveLength(9);
  });

  it("the refusal names the Quota and the moment the oldest counted Winnie turns 24 hours old", async () => {
    const owner = await signInAsOwner();
    const winnies = await createTen(owner);

    const refused = await postWinnie(owner, { name: "Eleventh" });

    expect(refused.status).toBe(429);
    expect(await refused.json()).toMatchObject({
      statusCode: 429,
      statusMessage: WINNIE_QUOTA_MESSAGE,
      data: {
        message: WINNIE_QUOTA_MESSAGE,
        reason: "winnie-quota",
        limit: 10,
        left: 0,
        retryAt: dayAfter(winnies[0]!.createdAt),
      },
    });
  });

  it("a creation that turned 24 hours old is counted no more, and the time moves on to the next oldest", async () => {
    const owner = await signInAsOwner();
    const winnies = await createTen(owner);
    expect((await postWinnie(owner, { name: "Too early" })).status).toBe(429);

    // 23 hours on, the oldest is still counted
    await ageCreations(owner, "winnie", 23);
    const stillRefused = await postWinnie(owner, { name: "Still too early" });
    expect(stillRefused.status).toBe(429);
    expect((await stillRefused.json()).data.retryAt).toBe(new Date(Date.parse(winnies[0]!.createdAt) + 3_600_000).toISOString());

    // The oldest one turns 24 hours old: one creation is free, and only one
    await ageCreations(owner, "winnie", 1, 1);
    expect((await postWinnie(owner, { name: "Eleventh" })).status).toBe(200);
    const refused = await postWinnie(owner, { name: "Twelfth" });
    expect(refused.status).toBe(429);
    expect((await refused.json()).data.retryAt).toBe(new Date(Date.parse(winnies[1]!.createdAt) + 3_600_000).toISOString());
  });

  it("at the Quota, an invalid name is a 422, not a 429", async () => {
    const owner = await signInAsOwner();
    await createTen(owner);

    const refused = await postWinnie(owner, { name: "" });

    await expectValidationError(refused, "name", "Name is required");
  });

  it("is per Owner, and no Challenge counts into it", async () => {
    const atLimit = await signInAsOwner();
    const other = await signInAsOwner();
    await createTen(atLimit);
    const { id: winnieId } = await createWinnie(other);
    for (let i = 0; i < 10; i++)
      await createChallenge(other, winnieId, { game: `Game ${i}` });

    expect((await postWinnie(other, { name: "Mine" })).status).toBe(200);
  });
});

describe("the Challenge Quota", () => {
  // 200 Challenges across four Winnies: 199 added and one duplicated, each a creation.
  async function createTwoHundred(owner: SignedInOwner) {
    const winnieIds: string[] = [];
    const challenges: ChallengeRow[] = [];
    for (let w = 0; w < 4; w++) {
      const { id } = await createWinnie(owner, `Winnie ${w}`);
      winnieIds.push(id);
      const added = w === 3
        ? 49
        : 50;
      for (let c = 0; c < added; c++)
        challenges.push(await createChallenge(owner, id, { game: `Game ${w}-${c}` }));
    }
    const duplicated = await duplicateChallenge(owner, challenges.at(-1)!.id);
    expect(duplicated.status).toBe(200);
    challenges.push(await duplicated.json());
    return { winnieIds, challenges };
  }

  it("counts creations across an Owner's Winnies, deletes give nothing back, and a full Winnie's refusal wins", async () => {
    const owner = await signInAsOwner();
    const { winnieIds, challenges } = await createTwoHundred(owner);
    const [first, last] = [winnieIds[0]!, winnieIds[3]!];

    // Room on the last Winnie again, but none in the Quota
    expect((await deleteChallenge(owner, challenges[198]!.id)).status).toBe(200);
    expect((await deleteChallenge(owner, challenges[199]!.id)).status).toBe(200);
    expect(await readChallenges(owner, last)).toHaveLength(48);

    const refused = await postChallenge(owner, last, { game: "One too many" });
    expect(refused.status).toBe(429);
    expect(await refused.json()).toMatchObject({
      statusCode: 429,
      statusMessage: CHALLENGE_QUOTA_MESSAGE,
      data: {
        message: CHALLENGE_QUOTA_MESSAGE,
        reason: "challenge-quota",
        limit: 200,
        left: 0,
        retryAt: dayAfter(challenges[0]!.createdAt),
      },
    });

    // A duplicate is a creation too
    const refusedDuplicate = await duplicateChallenge(owner, challenges[150]!.id);
    expect(refusedDuplicate.status).toBe(429);
    expect((await refusedDuplicate.json()).data.reason).toBe("challenge-quota");
    expect(await readChallenges(owner, last)).toHaveLength(48);

    // The first Winnie is full, and that is what its refusal says, Quota used up or not
    const full = await postChallenge(owner, first, { game: "On a full Winnie" });
    expect(full.status).toBe(429);
    const fullBody = await full.json();
    expect(fullBody).toMatchObject({
      statusMessage: FULL_WINNIE_MESSAGE,
      data: { message: FULL_WINNIE_MESSAGE, reason: "winnie-full", limit: 50 },
    });
    expect(fullBody.data.retryAt).toBeUndefined();
    const fullDuplicate = await duplicateChallenge(owner, challenges[0]!.id);
    expect(fullDuplicate.status).toBe(429);
    expect((await fullDuplicate.json()).data.reason).toBe("winnie-full");

    // Deleting a whole Winnie gives nothing back either
    expect((await deleteWinnie(owner, winnieIds[1]!)).status).toBe(200);
    expect((await postChallenge(owner, last, { game: "Still one too many" })).status).toBe(429);

    // The oldest creation turns 24 hours old: one is free, and only one
    await ageCreations(owner, "challenge", 24, 1);
    const added = await postChallenge(owner, last, { game: "A day later" });
    expect(added.status).toBe(200);
    const refusedAgain = await postChallenge(owner, last, { game: "One too many again" });
    expect(refusedAgain.status).toBe(429);
    expect((await refusedAgain.json()).data.retryAt).toBe(dayAfter(challenges[1]!.createdAt));

    // The Challenge Quota is no Winnie Quota: the Owner made four Winnies and can make a fifth
    expect((await postWinnie(owner, { name: "Fifth" })).status).toBe(200);
  }, 180_000);

  it("an add's refusal says when the oldest counted Challenge turns 24 hours old, and that moment comes nearer as it ages", async () => {
    const owner = await signInAsOwner();
    const { winnieIds, challenges } = await createTwoHundred(owner);
    const last = winnieIds[3]!;
    const oldest = Date.parse(challenges[0]!.createdAt);
    // Room on the last Winnie, so the Quota is what refuses
    expect((await deleteChallenge(owner, challenges[199]!.id)).status).toBe(200);

    const refused = await postChallenge(owner, last, { game: "One too many" });
    expect(refused.status).toBe(429);
    expect((await refused.json()).data).toMatchObject({
      reason: "challenge-quota",
      retryAt: dayAfter(challenges[0]!.createdAt),
    });

    // Twenty hours later the add row's wait is about four hours, not a day
    await ageCreations(owner, "challenge", 20, 1);
    const later = await postChallenge(owner, last, { game: "One too many" });
    expect(later.status).toBe(429);
    expect((await later.json()).data.retryAt).toBe(new Date(oldest + DAY_MS - 20 * 3_600_000).toISOString());
  }, 180_000);
});
