import type { SignedInOwner } from "../support/owner";
import type { WinnieRow } from "../support/rows";
import { describe, expect, it } from "vitest";
import { ageCreations, holdCreations } from "../support/creations";
import { signInAsOwner } from "../support/owner";
import { copyApiPath, NO_SHARE_CODE, shareApiPath, unusedShareCode } from "../support/share-address";
import { api } from "./api";
import { challengeTimerOk, createChallenge, createWinnie, deleteChallenge, expectError, listWinnies, NOT_SIGNED_IN, patchChallenge, readWinnie, winnieWith } from "./helpers";

// Play this myself! (#489): a Copy made from the Winnie behind a Share Link, by whoever is signed in.

function copyByShareLink(viewer: SignedInOwner | undefined, winnie: { shareCode: string }, body: unknown): Promise<Response> {
  return api(copyApiPath(winnie), { as: viewer, method: "POST", json: body });
}

async function copied(viewer: SignedInOwner, winnie: { shareCode: string }, name: string): Promise<WinnieRow> {
  const response = await copyByShareLink(viewer, winnie, { name });
  expect(response.status).toBe(200);
  return response.json();
}

// A Challenge of a fresh Copy: the definition of the original, nothing of its play.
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

describe("copying a Winnie by its Share Link", () => {
  it("gives the Viewer a fresh Copy of the Challenges in order, under the name they chose, and leaves the original as it was", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const { winnie, challenges: [won, pinned, counter, running] } = await winnieWith(owner, [
      { game: "Won one", spec: "any%" },
      { game: "Pinned one" },
      { game: "Counter one", spec: "collect stars", target: 5 },
      { game: "Running one" },
    ], "Kitty vs. the world");
    expect((await patchChallenge(owner, won.id, { status: "won" })).status).toBe(200);
    expect((await patchChallenge(owner, pinned.id, { pinned: true })).status).toBe(200);
    expect((await api(`/api/challenges/${counter.id}/counter`, {
      as: owner,
      method: "PATCH",
      json: { op: "set", count: 2 },
    })).status).toBe(200);
    // Notes, one with a line break and one on a Challenge that is Won
    expect((await patchChallenge(owner, won.id, { note: "Any% counts.\nNo glitches." })).status).toBe(200);
    expect((await patchChallenge(owner, counter.id, { note: "Stars only" })).status).toBe(200);
    await challengeTimerOk(owner, running.id, "start");
    const before = await readWinnie(owner, winnie.id);

    const copy = await copied(viewer, winnie, "  My rematch  ");

    expect(copy.id).not.toBe(winnie.id);
    expect(copy.shareSlug).not.toBe(winnie.shareSlug);
    expect(copy.shareCode).not.toBe(winnie.shareCode);
    expect(copy).toMatchObject({
      name: "My rematch",
      ownerId: viewer.user.id,
      totalAccumulatedSeconds: 0,
      totalRunningSince: null,
      firstCompletedAt: null,
    });
    expect(copy.challenges).toMatchObject(before.challenges.map(freshCopyOf));
    // It is the Viewer's: in their list, and what they read is what the answer said
    expect(await listWinnies(viewer)).toMatchObject([
      { id: copy.id, name: "My rematch" },
    ]);
    expect(await readWinnie(viewer, copy.id)).toEqual(copy);

    expect(await readWinnie(owner, winnie.id)).toEqual(before);
    expect(await listWinnies(owner)).toHaveLength(1);
  });

  it("carries every note, and leaves a Challenge without one without", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const { winnie, challenges: [first, , third] } = await winnieWith(owner, [
      { game: "First" },
      { game: "Second" },
      { game: "Third" },
    ]);
    expect((await patchChallenge(owner, first.id, { note: "Line one\nLine two" })).status).toBe(200);
    expect((await patchChallenge(owner, third.id, { note: "Last one" })).status).toBe(200);

    const copy = await copied(viewer, winnie, "My rematch");

    expect(copy.challenges.map(c => [c.game, c.note])).toEqual([
      ["First", "Line one\nLine two"],
      ["Second", null],
      ["Third", "Last one"],
    ]);
    expect(await readWinnie(viewer, copy.id)).toEqual(copy);
    // Editing the Viewer's note leaves the original's
    expect((await patchChallenge(viewer, copy.challenges[0]!.id, { note: "mine" })).status).toBe(200);
    expect((await readWinnie(owner, winnie.id)).challenges.map(c => c.note)).toEqual(["Line one\nLine two", null, "Last one"]);
  });

  it("lets the Owner copy their own Winnie, under the name they chose", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Only one" },
    ], "Mine");

    const copy = await copied(owner, winnie, "Mine");

    expect(copy).toMatchObject({
      name: "Mine",
      challenges: [
        { game: "Only one" },
      ],
    });
    expect(await listWinnies(owner)).toHaveLength(2);
  });

  it("carries nothing of the source Owner, and the Shared View's answer stays as it was", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);
    const shared = await (await api(shareApiPath(winnie))).json();

    const response = await copyByShareLink(viewer, winnie, { name: "Copy" });

    const text = await response.text();
    expect(text).not.toContain(owner.user.id);
    expect(text).not.toContain(owner.user.email);
    expect(text).not.toContain(winnie.id);
    expect(text).not.toContain(winnie.shareSlug);
    expect(text).not.toContain(winnie.shareCode);
    const after = await (await api(shareApiPath(winnie))).json();
    expect(after.winnie).toEqual(shared.winnie);
  });
});

describe("what a Copy by Share Link refuses", () => {
  it("a visitor who is not signed in gets a 401", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);

    const refused = await copyByShareLink(undefined, winnie, { name: "Copy" });

    expect(refused.status).toBe(401);
    expect(await refused.text()).toContain(NOT_SIGNED_IN);
    expect(await listWinnies(owner)).toHaveLength(1);
  });

  it.each([
    ["an empty name", ""],
    ["a name of spaces", "   "],
    [
      "a name over 30 characters",
      "x".repeat(31),
    ],
  ])("%s gets a 400 and nothing is copied", async (_, name) => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);

    const refused = await copyByShareLink(viewer, winnie, { name });

    expect(refused.status).toBe(400);
    expect((await refused.json()).data.fieldErrors.name).toHaveLength(1);
    expect(await listWinnies(viewer)).toEqual([]);
  });

  it("a Share Link that is not one gets a 400", async () => {
    const viewer = await signInAsOwner();

    const refused = await copyByShareLink(viewer, { shareCode: NO_SHARE_CODE }, { name: "Copy" });

    expect(refused.status).toBe(400);
    expect(await listWinnies(viewer)).toEqual([]);
  });

  it("a Share Link with no Winnie behind it gets a 404 (Gone)", async () => {
    const viewer = await signInAsOwner();

    const refused = await copyByShareLink(viewer, {
      shareCode: unusedShareCode(),
    }, { name: "Copy" });

    await expectError(refused, 404, "winnie-not-found");
    expect(await listWinnies(viewer)).toEqual([]);
  });

  it("a Winnie with no Challenges gets a 409 with its reason, and takes nothing from the Quota", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const empty = await createWinnie(owner, "Empty");
    for (let i = 1; i <= 9; i++)
      await createWinnie(viewer, `Winnie ${i}`);

    const refused = await copyByShareLink(viewer, empty, { name: "Copy" });

    const body = await expectError(refused, 409, "no-challenges");
    expect(body.data).toMatchObject({ code: "no-challenges" });
    expect(await listWinnies(viewer)).toHaveLength(9);
    // The tenth of the day is still there
    await createWinnie(viewer, "Winnie 10");
  });
});

// Story 37: the Copy is made from the Winnie as it is at the moment of copying, not as it was when the request came in.
describe("a Winnie that changes while its Copy waits for the Viewer's other creation", () => {
  it("a Challenge added meanwhile comes along", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "There from the start" },
    ]);
    const held = await holdCreations(viewer);

    const pending = copyByShareLink(viewer, winnie, { name: "Copy" });
    await held.waiting();
    await createChallenge(owner, winnie.id, { game: "Added meanwhile" });
    await held.release();

    const response = await pending;
    expect(response.status).toBe(200);
    expect((await response.json() as WinnieRow).challenges.map(c => c.game)).toEqual(["There from the start", "Added meanwhile"]);
  });

  it("a Winnie deleted meanwhile gets a 404 (Gone), and nothing is copied", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);
    const held = await holdCreations(viewer);

    const pending = copyByShareLink(viewer, winnie, { name: "Copy" });
    await held.waiting();
    expect((await api(`/api/winnies/${winnie.id}`, { as: owner, method: "DELETE" })).ok).toBe(true);
    await held.release();

    await expectError(await pending, 404, "winnie-not-found");
    expect(await listWinnies(viewer)).toEqual([]);
  });

  it("a Winnie emptied meanwhile gets the 409, and takes nothing from the Quota", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const { winnie, challenges: [only] } = await winnieWith(owner, [
      { game: "One" },
    ]);
    for (let i = 1; i <= 9; i++)
      await createWinnie(viewer, `Winnie ${i}`);
    const held = await holdCreations(viewer);

    const pending = copyByShareLink(viewer, winnie, { name: "Copy" });
    await held.waiting();
    expect((await deleteChallenge(owner, only.id)).ok).toBe(true);
    await held.release();

    const body = await expectError(await pending, 409, "no-challenges");
    expect(body.data).toMatchObject({ code: "no-challenges" });
    expect(await listWinnies(viewer)).toHaveLength(9);
    // The tenth of the day is still there
    await createWinnie(viewer, "Winnie 10");
  });
});

describe("a Copy by Share Link and the Quotas", () => {
  it("counts as a created Winnie: the tenth of the day is a Copy, and the eleventh is refused", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);
    for (let i = 1; i <= 9; i++)
      await createWinnie(viewer, `Winnie ${i}`);

    await copied(viewer, winnie, "The tenth");

    const refusedCreate = await api("/api/winnies", {
      as: viewer,
      method: "POST",
      json: { name: "Eleventh" },
    });
    expect(refusedCreate.status).toBe(429);
    const refusedCopy = await copyByShareLink(viewer, winnie, { name: "Eleventh" });
    expect(refusedCopy.status).toBe(429);
    expect(await refusedCopy.json()).toMatchObject({
      data: { code: "winnie-quota", limit: 10, left: 0 },
    });
    expect(await listWinnies(viewer)).toHaveLength(10);
  });

  it("at the Challenge Quota, nothing is copied and the refusal says how many are left and how many the Copy asked for", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const fifty = await createWinnie(owner, "Fifty");
    const full = fifty.id;
    for (let c = 0; c < 50; c++)
      await createChallenge(owner, full, { game: `Game ${c}` });
    // Four Copies of 50: the Viewer's 200 Challenges of the day
    const copies = [];
    for (let i = 1; i <= 4; i++)
      copies.push(await copied(viewer, fifty, `Copy ${i}`));
    // Twenty of the first Copy's Challenges are five hours older; the Copy needs all 50 of it to age out
    await ageCreations(viewer, "challenge", 5, 20);

    const refused = await copyByShareLink(viewer, fifty, { name: "Copy 5" });

    expect(refused.status).toBe(429);
    expect(await refused.json()).toMatchObject({
      data: {
        code: "challenge-quota",
        limit: 200,
        left: 0,
        asked: 50,
        retryAt: new Date(Date.parse(copies[0]!.createdAt) + 24 * 3_600_000).toISOString(),
      },
    });
    expect(await listWinnies(viewer)).toHaveLength(4);
  }, 120_000);
});
