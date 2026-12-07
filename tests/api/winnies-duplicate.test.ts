import type { SignedInOwner } from "../support/owner";
import type { WinnieRow } from "../support/rows";
import { setTimeout as sleep } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import { ageCreations, holdCreations } from "../support/creations";
import { signInAsOwner } from "../support/owner";
import { api } from "./api";
import { challengeTimerOk, createChallenge, createWinnie, expectError, listWinnies, MIN_RUN_MS, NOT_SIGNED_IN, patchChallenge, readWinnie, setCount, winnieTimer, winnieWith } from "./helpers";

const DAY_MS = 24 * 3_600_000;

// Without a body, as before the Duplicate dialog (#508); with one, the name the dialog sends.
function duplicate(owner: SignedInOwner | undefined, winnieId: string, body?: unknown): Promise<Response> {
  return api(`/api/winnies/${winnieId}/duplicate`, {
    as: owner,
    method: "POST",
    ...(body === undefined
      ? {}
      : { json: body }),
  });
}

async function duplicated(owner: SignedInOwner, winnieId: string): Promise<WinnieRow> {
  const response = await duplicate(owner, winnieId);
  expect(response.status).toBe(200);
  return response.json();
}

// A Challenge of a fresh copy: the definition of the original, nothing of its play.
function freshCopyOf(original: WinnieRow["challenges"][number]) {
  return {
    game: original.game,
    spec: original.spec,
    note: original.note,
    target: original.target,
    pinned: original.pinned,
    position: original.position,
    count: 0,
    status: "todo",
    accumulatedSeconds: 0,
    runningSince: null,
    resumeOnStart: false,
  };
}

describe("duplicating a Winnie", () => {
  it("copies a Running Winnie's Challenges in order as Not started, and leaves the original as it was", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [won, pinned, counter, running] } = await winnieWith(owner, [
      { game: "Won one", spec: "any%" },
      { game: "Pinned one" },
      { game: "Counter one", spec: "collect stars", target: 5 },
      { game: "Running one" },
    ], "Speedrun night");

    // Timed and Won, Pinned, a Counter on its way, and a Timer running with the Total
    await challengeTimerOk(owner, won.id, "start");
    await sleep(MIN_RUN_MS);
    expect((await patchChallenge(owner, won.id, { status: "won" })).status).toBe(200);
    expect((await patchChallenge(owner, pinned.id, { pinned: true })).status).toBe(200);
    expect((await setCount(owner, counter.id, 2)).status).toBe(200);
    // Notes, one with a line break and one on a Challenge that is Won
    expect((await patchChallenge(owner, won.id, { note: "Any% counts.\nNo glitches." })).status).toBe(200);
    expect((await patchChallenge(owner, counter.id, { note: "Stars only" })).status).toBe(200);
    await challengeTimerOk(owner, running.id, "start");

    const before = await readWinnie(owner, winnie.id);
    expect(before.totalRunningSince).not.toBeNull();
    expect(before.challenges[0]!.accumulatedSeconds).toBeGreaterThan(0);

    const copy = await duplicated(owner, winnie.id);

    expect(copy.id).not.toBe(winnie.id);
    expect(copy.shareSlug).not.toBe(before.shareSlug);
    expect(copy.shareCode).not.toBe(before.shareCode);
    expect(copy).toMatchObject({
      name: "Speedrun night (copy)",
      totalAccumulatedSeconds: 0,
      totalRunningSince: null,
      firstCompletedAt: null,
    });
    expect(copy.challenges).toMatchObject(before.challenges.map(freshCopyOf));
    expect(copy.challenges.map(c => c.id)).not.toContain(won.id);
    // What the Owner reads afterwards is what the answer said
    expect(await readWinnie(owner, copy.id)).toEqual(copy);

    expect(await readWinnie(owner, winnie.id)).toEqual(before);
  });

  it("carries every note, and leaves a Challenge without one without", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [first, , third] } = await winnieWith(owner, [
      { game: "First" },
      { game: "Second" },
      { game: "Third" },
    ]);
    expect((await patchChallenge(owner, first.id, { note: "Line one\nLine two" })).status).toBe(200);
    expect((await patchChallenge(owner, third.id, { note: "Last one" })).status).toBe(200);

    const copy = await duplicated(owner, winnie.id);

    expect(copy.challenges.map(c => [c.game, c.note])).toEqual([
      ["First", "Line one\nLine two"],
      ["Second", null],
      ["Third", "Last one"],
    ]);
    expect(await readWinnie(owner, copy.id)).toEqual(copy);
    // Editing the copy's note leaves the original's
    const copiedFirst = copy.challenges[0]!;
    expect((await patchChallenge(owner, copiedFirst.id, { note: "" })).status).toBe(200);
    expect((await readWinnie(owner, winnie.id)).challenges.map(c => c.note)).toEqual(["Line one\nLine two", null, "Last one"]);
  });

  it("a Complete Winnie's copy starts with first completed at empty", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [only] } = await winnieWith(owner, [
      { game: "Only one" },
    ]);
    expect((await patchChallenge(owner, only.id, { status: "won" })).status).toBe(200);
    expect((await readWinnie(owner, winnie.id)).firstCompletedAt).not.toBeNull();

    const copy = await duplicated(owner, winnie.id);

    expect(copy.firstCompletedAt).toBeNull();
    expect(copy.challenges).toMatchObject([
      { game: "Only one", status: "todo" },
    ]);
  });

  it("a paused Winnie's copy remembers no Challenge Timer to resume", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "Paused one" },
    ]);
    await challengeTimerOk(owner, c1.id, "start");
    expect((await winnieTimer(owner, winnie.id, "stop")).status).toBe(200);
    expect((await readWinnie(owner, winnie.id)).challenges[0]!.resumeOnStart).toBe(true);

    const copy = await duplicated(owner, winnie.id);

    expect(copy.challenges[0]!.resumeOnStart).toBe(false);
  });

  it("a Winnie with no Challenges gives an empty copy", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Empty");

    const copy = await duplicated(owner, winnie.id);

    expect(copy).toMatchObject({ name: "Empty (copy)", challenges: [] });
  });

  it("cuts the name part of a 30-character name, so the copy's name is 30 characters", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "A name of exactly thirty chars");

    const copy = await duplicated(owner, winnie.id);

    expect(copy.name).toBe("A name of exactly thirt (copy)");
  });
});

describe("duplicating under a name of the Owner's choice (#508)", () => {
  it("names the copy with the name sent, trimmed", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ], "Speedrun night");

    const response = await duplicate(owner, winnie.id, { name: "  Rematch  " });

    expect(response.status).toBe(200);
    const copy: WinnieRow = await response.json();
    expect(copy).toMatchObject({
      name: "Rematch",
      challenges: [
        { game: "One", status: "todo" },
      ],
    });
    expect(await readWinnie(owner, copy.id)).toEqual(copy);
  });

  it("without a name in the body, names the copy as before", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Speedrun night");

    const response = await duplicate(owner, winnie.id, {});

    expect(response.status).toBe(200);
    expect((await response.json()).name).toBe("Speedrun night (copy)");
  });

  it.each([
    ["an empty name", ""],
    ["a name of spaces", "   "],
    [
      "a name over 30 characters",
      "x".repeat(31),
    ],
  ])("%s gets a 400, nothing is copied and the Winnie Quota keeps its spot", async (_, name) => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ], "First");
    // 9 of the day's 10 Winnies: one spot left
    for (let i = 2; i <= 9; i++)
      await createWinnie(owner, `Winnie ${i}`);

    const refused = await duplicate(owner, winnie.id, { name });

    expect(refused.status).toBe(400);
    expect((await refused.json()).data.fieldErrors.name).toHaveLength(1);
    expect(await listWinnies(owner)).toHaveLength(9);
    // The refusal took nothing: the last spot is still there for a valid name
    expect((await duplicate(owner, winnie.id, { name: "Fits" })).status).toBe(200);
  });
});

describe("who can duplicate", () => {
  it("another Owner gets a 403 and nothing is copied", async () => {
    const owner = await signInAsOwner();
    const other = await signInAsOwner();
    const winnie = await createWinnie(owner, "Mine");

    const refused = await duplicate(other, winnie.id);

    const body = await expectError(refused, 403, "not-your-winnie");
    expect(body.data).toEqual({ code: body.statusMessage });
    expect(await listWinnies(other)).toEqual([]);
    expect(await listWinnies(owner)).toHaveLength(1);
  });

  it("a visitor who is not signed in gets a 401", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Mine");

    const refused = await duplicate(undefined, winnie.id);

    expect(refused.status).toBe(401);
    expect(await refused.text()).toContain(NOT_SIGNED_IN);
    expect(await listWinnies(owner)).toHaveLength(1);
  });
});

describe("a Winnie deleted while its Duplicate waits for the Owner's other creation", () => {
  it("gets a 404 and nothing is copied", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ], "Short-lived");
    const held = await holdCreations(owner);

    const pending = duplicate(owner, winnie.id);
    await held.waiting();
    expect((await api(`/api/winnies/${winnie.id}`, { as: owner, method: "DELETE" })).ok).toBe(true);
    await held.release();

    await expectError(await pending, 404, "winnie-not-found");
    expect(await listWinnies(owner)).toEqual([]);
  });
});

describe("the Quotas", () => {
  it("at the Winnie Quota, nothing is copied and the refusal says when to try again", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ], "First");
    for (let i = 2; i <= 10; i++)
      await createWinnie(owner, `Winnie ${i}`);

    const refused = await duplicate(owner, winnie.id);

    expect(refused.status).toBe(429);
    expect(await refused.json()).toMatchObject({
      data: {
        code: "winnie-quota",
        limit: 10,
        left: 0,
        retryAt: new Date(Date.parse((await readWinnie(owner, winnie.id)).createdAt) + DAY_MS).toISOString(),
      },
    });
    expect(await listWinnies(owner)).toHaveLength(10);
  });

  it("a copy the Winnie Quota refuses takes nothing from the Challenge Quota either", async () => {
    const owner = await signInAsOwner();
    const { id: full } = await createWinnie(owner, "Fifty");
    for (let c = 0; c < 50; c++)
      await createChallenge(owner, full, { game: `Game ${c}` });
    // 100 of the 200 Challenges used, and the tenth Winnie of the day
    await duplicated(owner, full);
    for (let i = 3; i <= 10; i++)
      await createWinnie(owner, `Winnie ${i}`);

    const refused = await duplicate(owner, full);
    expect(refused.status).toBe(429);
    expect((await refused.json()).data.code).toBe("winnie-quota");

    // A day later for the Winnies only: the two copies that fit are the 100 Challenges still left
    await ageCreations(owner, "winnie", 24);
    await duplicated(owner, full);
    await duplicated(owner, full);
    const third = await duplicate(owner, full);
    expect(third.status).toBe(429);
    expect(await third.json()).toMatchObject({
      data: { code: "challenge-quota", limit: 200, left: 0 },
    });
    expect(await listWinnies(owner)).toHaveLength(12);
  }, 180_000);

  it("with fewer Challenges left than the Winnie holds, nothing is copied and the refusal says how many are left", async () => {
    const owner = await signInAsOwner();
    const three = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
      { game: "Three" },
    ], "Three of them");
    const two = await winnieWith(owner, [
      { game: "Fits" },
      { game: "Fits too" },
    ], "Two of them");
    // 193 more: 198 of the 200 used, 2 left
    for (let w = 0; w < 4; w++) {
      const { id } = await createWinnie(owner, `Filler ${w}`);
      const added = w === 3
        ? 43
        : 50;
      for (let c = 0; c < added; c++)
        await createChallenge(owner, id, { game: `Game ${w}-${c}` });
    }

    const refused = await duplicate(owner, three.winnie.id);

    expect(refused.status).toBe(429);
    expect(await refused.json()).toMatchObject({
      data: {
        code: "challenge-quota",
        limit: 200,
        left: 2,
        asked: 3,
      },
    });
    expect(await listWinnies(owner)).toHaveLength(6);

    // The refusal took nothing: the 2 Challenges left are enough for the smaller Winnie
    const copy = await duplicated(owner, two.winnie.id);
    expect(copy.challenges.map(c => c.game)).toEqual(["Fits", "Fits too"]);
    expect((await duplicate(owner, two.winnie.id)).status).toBe(429);
  }, 180_000);

  it("the Challenge Quota's refusal says when the whole Copy fits, not when the first Challenge frees up", async () => {
    const owner = await signInAsOwner();
    const { id: fifty } = await createWinnie(owner, "Fifty");
    const originals = [];
    for (let c = 0; c < 50; c++)
      originals.push(await createChallenge(owner, fifty, { game: `Game ${c}` }));
    // Three Copies of 50: the Owner's 200 Challenges of the day
    for (let i = 0; i < 3; i++)
      await duplicated(owner, fifty);
    // The ten oldest are a day old and counted no more, so 10 are left; the next five are 20 hours older, still counted
    await ageCreations(owner, "challenge", 24, 10);
    await ageCreations(owner, "challenge", 20, 15);

    const refused = await duplicate(owner, fifty);

    // 50 asked and 10 left: the 40th oldest counted Challenge, the last of the original's, has to age out
    expect(refused.status).toBe(429);
    expect(await refused.json()).toMatchObject({
      data: {
        code: "challenge-quota",
        limit: 200,
        left: 10,
        asked: 50,
        retryAt: new Date(Date.parse(originals[49]!.createdAt) + DAY_MS).toISOString(),
      },
    });

    // At that moment the whole Copy fits
    await ageCreations(owner, "challenge", 24, 50);
    expect((await duplicate(owner, fifty)).status).toBe(200);
  }, 180_000);
});
