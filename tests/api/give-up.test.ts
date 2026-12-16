import type { SignedInOwner } from "../support/owner";
import type { TimerResponse, WinnieRow } from "../support/rows";
import { setTimeout as sleep } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import { MAX_WINNIES_PER_DAY } from "../../shared/constants";
import { winnieState } from "../../shared/utils/winnie-state";
import { standInWebhook } from "../support/discord-stand-in";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { copyApiPath, shareApiPath } from "../support/share-address";
import { api } from "./api";
import {
  challengeTimerOk,
  deleteChallenge,
  duplicateChallenge,
  expectError,
  findChallenge,
  giveUp,
  ISO,
  listAdminWinnies,
  listWinnies,
  MIN_RUN_MS,
  NOT_SIGNED_IN,
  patchChallenge,
  pickUp,
  postChallenge,
  postWinnie,
  readWinnie,
  recordLoss,
  setCount,
  setTrackLosses,
  undoLoss,
  winnieTimer,
  winnieWith,
} from "./helpers";

// Given up (spec #165, #722): the Owner gives up a Running or Paused Winnie, which stops every timer, sets Last played
// and stores the moment, and picks it up again, which leaves it Paused. While it is Given up its run stands still: the
// server refuses every write to it, and its name, its settings, a Copy and deleting it still work.

async function answered(response: Promise<Response>): Promise<TimerResponse> {
  const settled = await response;
  expect(settled.status).toBe(200);
  return settled.json();
}

async function ok(response: Promise<Response>): Promise<void> {
  expect((await response).status).toBe(200);
}

/** A Winnie of two Challenges whose first Challenge Timer runs, and with it the Total Timer. */
async function runningWinnie(owner: SignedInOwner) {
  const made = await winnieWith(owner, [
    { game: "Elden Ring" },
    { game: "Celeste" },
  ]);
  await challengeTimerOk(owner, made.challenges[0].id, "start");
  return made;
}

/**
 * A Winnie whose Total Timer ran long enough to bank whole seconds, and is Paused now: one paused in its first second
 * banks nothing and reads Not started.
 */
async function pausedWinnie(owner: SignedInOwner) {
  const made = await runningWinnie(owner);
  await sleep(MIN_RUN_MS);
  const paused = await answered(winnieTimer(owner, made.winnie.id, "stop"));
  expect(paused.winnie.totalAccumulatedSeconds).toBeGreaterThan(0);
  return { ...made, winnie: paused.winnie };
}

/** A Winnie that was Running and is Given up now, as the give up answered it. */
async function givenUpWinnie(owner: SignedInOwner) {
  const made = await runningWinnie(owner);
  const { winnie } = await answered(giveUp(owner, made.winnie.id));
  return { ...made, winnie };
}

/** Every timer of a Winnie, read: none may run. */
function expectStopped(winnie: WinnieRow) {
  expect(winnie.totalRunningSince).toBeNull();
  expect(winnie.totalAloneSince).toBeNull();
  for (const challenge of winnie.challenges)
    expect(challenge.runningSince).toBeNull();
}

describe("giving up", () => {
  it("gives up a Running Winnie: every timer stops, Last played and the moment are set", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await runningWinnie(owner);

    const answer = await answered(giveUp(owner, winnie.id));

    expect(answer.changed).toBe(true);
    expect(answer.winnie.givenUpAt).toMatch(ISO);
    expect(answer.winnie.lastPlayedAt).toBe(answer.winnie.givenUpAt);
    expectStopped(answer.winnie);
    expect(await readWinnie(owner, winnie.id)).toEqual(answer.winnie);
  });

  it("gives up a Paused Winnie and sets Last played anew", async () => {
    const owner = await signInAsOwner();
    const { winnie: paused } = await pausedWinnie(owner);

    const answer = await answered(giveUp(owner, paused.id));

    expect(answer.winnie.givenUpAt).toMatch(ISO);
    expect(Date.parse(answer.winnie.lastPlayedAt!)).toBeGreaterThan(Date.parse(paused.lastPlayedAt!));
    expect(answer.winnie.totalAccumulatedSeconds).toBe(paused.totalAccumulatedSeconds);
    expectStopped(answer.winnie);
  });

  it("forgets which Challenge Timers ran: starting the Winnie after picking it up again starts only the Total Timer", async () => {
    const owner = await signInAsOwner();
    // Pausing first remembers the running one, as a pause does
    const { winnie, challenges: [running] } = await pausedWinnie(owner);

    await ok(giveUp(owner, winnie.id));
    await ok(pickUp(owner, winnie.id));
    const started = await answered(winnieTimer(owner, winnie.id, "start"));

    expect(started.winnie.totalRunningSince).toMatch(ISO);
    expect(findChallenge(started.winnie, running.id).runningSince).toBeNull();
  });

  it("is refused from Not started, and nothing changes", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Elden Ring" },
    ]);
    const before = await readWinnie(owner, winnie.id);

    await expectError(await giveUp(owner, winnie.id), 409, "cannot-give-up");

    expect(await readWinnie(owner, winnie.id)).toEqual(before);
  });

  it("is refused from Complete, and nothing changes", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [only] } = await runningWinnie(owner);
    await ok(patchChallenge(owner, only.id, { status: "won" }));
    await ok(patchChallenge(owner, (await readWinnie(owner, winnie.id)).challenges[1]!.id, { status: "won" }));
    const before = await readWinnie(owner, winnie.id);
    expect(before.firstCompletedAt).toMatch(ISO);

    await expectError(await giveUp(owner, winnie.id), 409, "cannot-give-up");

    expect(await readWinnie(owner, winnie.id)).toEqual(before);
  });

  it("is refused from Given up, and the moment stays the first one", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await givenUpWinnie(owner);

    await expectError(await giveUp(owner, winnie.id), 409, "cannot-give-up");

    expect(await readWinnie(owner, winnie.id)).toEqual(winnie);
  });

  it("is refused for anyone but the Owner", async () => {
    const owner = await signInAsOwner();
    const stranger = await signInAsOwner("Stranger");
    const { winnie } = await runningWinnie(owner);
    const before = await readWinnie(owner, winnie.id);

    await expectError(await giveUp(stranger, winnie.id), 403, "not-your-winnie");
    await expectError(await giveUp(undefined, winnie.id), 401, NOT_SIGNED_IN);

    expect(await readWinnie(owner, winnie.id)).toEqual(before);
  });
});

describe("picking up again", () => {
  it("leaves a Given up Winnie Paused, with Last played and every timer as they were", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await givenUpWinnie(owner);

    const answer = await answered(pickUp(owner, winnie.id));

    expect(answer.changed).toBe(true);
    expect(answer.winnie.givenUpAt).toBeNull();
    expect(answer.winnie.lastPlayedAt).toBe(winnie.lastPlayedAt);
    expect(answer.winnie.totalAccumulatedSeconds).toBe(winnie.totalAccumulatedSeconds);
    expect(answer.winnie.challenges).toEqual(winnie.challenges);
    expectStopped(answer.winnie);
    expect(await readWinnie(owner, winnie.id)).toEqual(answer.winnie);
  });

  it("leaves a Winnie given up right after its start Paused, not Not started", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await runningWinnie(owner);
    // At once: its Total Timer has run for less than half a second, which banks no whole second
    await ok(giveUp(owner, winnie.id));

    const answer = await answered(pickUp(owner, winnie.id));

    expect(winnieState(answer.winnie)).toBe("paused");
  });

  it.each([
    [
      "Not started",
      async (owner: SignedInOwner) => (await winnieWith(owner, [
        { game: "Elden Ring" },
      ])).winnie.id,
    ],
    [
      "Running",
      async (owner: SignedInOwner) => (await runningWinnie(owner)).winnie.id,
    ],
    [
      "Paused",
      async (owner: SignedInOwner) => (await pausedWinnie(owner)).winnie.id,
    ],
  ])("is refused from %s, and nothing changes", async (_, made) => {
    const owner = await signInAsOwner();
    const winnieId = await made(owner);
    const before = await readWinnie(owner, winnieId);

    await expectError(await pickUp(owner, winnieId), 409, "not-given-up");

    expect(await readWinnie(owner, winnieId)).toEqual(before);
  });

  it("is refused for anyone but the Owner", async () => {
    const owner = await signInAsOwner();
    const stranger = await signInAsOwner("Stranger");
    const { winnie } = await givenUpWinnie(owner);

    await expectError(await pickUp(stranger, winnie.id), 403, "not-your-winnie");
    await expectError(await pickUp(undefined, winnie.id), 401, NOT_SIGNED_IN);

    expect(await readWinnie(owner, winnie.id)).toEqual(winnie);
  });
});

describe("a Given up Winnie stands still", () => {
  /** A Given up Winnie that tracks Losses, with a Won Challenge, a Counter with a Loss, and a plain one. */
  async function stillWinnie(owner: SignedInOwner) {
    const { winnie, challenges: [won, counter, plain] } = await winnieWith(owner, [
      { game: "Hollow Knight" },
      { game: "Super Mario 64", target: 120 },
      { game: "Celeste" },
    ]);
    await ok(setTrackLosses(owner, winnie.id, true));
    await challengeTimerOk(owner, plain.id, "start");
    await ok(patchChallenge(owner, won.id, { status: "won" }));
    await ok(setCount(owner, counter.id, 87));
    await ok(recordLoss(owner, counter.id));
    await ok(giveUp(owner, winnie.id));
    return {
      winnie: await readWinnie(owner, winnie.id),
      won,
      counter,
      plain,
    };
  }

  type Still = Awaited<ReturnType<typeof stillWinnie>>;

  it.each<[string, (owner: SignedInOwner, still: Still) => Promise<Response>]>([
    [
      "starting the Winnie",
      (owner, { winnie }) => winnieTimer(owner, winnie.id, "start"),
    ],
    [
      "pausing the Winnie",
      (owner, { winnie }) => winnieTimer(owner, winnie.id, "stop"),
    ],
    [
      "starting a Challenge Timer",
      (owner, { plain }) => api(`/api/challenges/${plain.id}/timer`, {
        as: owner,
        method: "POST",
        json: { action: "start" },
      }),
    ],
    [
      "stopping a Challenge Timer",
      (owner, { plain }) => api(`/api/challenges/${plain.id}/timer`, {
        as: owner,
        method: "POST",
        json: { action: "stop" },
      }),
    ],
    [
      "resetting a Challenge Timer",
      (owner, { plain }) => api(`/api/challenges/${plain.id}/timer`, {
        as: owner,
        method: "POST",
        json: { action: "reset" },
      }),
    ],
    [
      "winning a Challenge",
      (owner, { plain }) => patchChallenge(owner, plain.id, { status: "won" }),
    ],
    [
      "un-winning a Challenge",
      (owner, { won }) => patchChallenge(owner, won.id, { status: "todo" }),
    ],
    [
      "stepping a Counter",
      (owner, { counter }) => api(`/api/challenges/${counter.id}/counter`, {
        as: owner,
        method: "PATCH",
        json: { op: "step", delta: 1 },
      }),
    ],
    [
      "setting a Counter",
      (owner, { counter }) => setCount(owner, counter.id, 90),
    ],
    [
      "changing a Target",
      (owner, { counter }) => api(`/api/challenges/${counter.id}/counter`, {
        as: owner,
        method: "PATCH",
        json: { op: "target", target: 100 },
      }),
    ],
    [
      "recording a Loss",
      (owner, { counter }) => recordLoss(owner, counter.id),
    ],
    [
      "taking a Loss back",
      (owner, { counter }) => undoLoss(owner, counter.id),
    ],
    [
      "writing a Note",
      (owner, { plain }) => patchChallenge(owner, plain.id, { note: "Golden strawberries" }),
    ],
    [
      "editing a Challenge",
      (owner, { plain }) => patchChallenge(owner, plain.id, { game: "Celeste B-sides" }),
    ],
    [
      "pinning a Challenge",
      (owner, { plain }) => patchChallenge(owner, plain.id, { pinned: true }),
    ],
    [
      "adding a Challenge",
      (owner, { winnie }) => postChallenge(owner, winnie.id, { game: "Cuphead" }),
    ],
    [
      "duplicating a Challenge",
      (owner, { plain }) => duplicateChallenge(owner, plain.id),
    ],
    [
      "moving a Challenge",
      (owner, { winnie }) => api(`/api/winnies/${winnie.id}/reorder`, {
        as: owner,
        method: "POST",
        json: {
          ids: winnie.challenges.map(challenge => challenge.id).reverse(),
        },
      }),
    ],
    [
      "deleting a Challenge",
      (owner, { plain }) => deleteChallenge(owner, plain.id),
    ],
  ])("refuses %s with the conflict error, and nothing changes", async (_, write) => {
    const owner = await signInAsOwner();
    const still = await stillWinnie(owner);

    await expectError(await write(owner, still), 409, "winnie-given-up");

    expect(await readWinnie(owner, still.winnie.id)).toEqual(still.winnie);
  });

  it("lets no write cross the give up: once Given up, no timer runs", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [, celeste] } = await runningWinnie(owner);
    const start = () => api(`/api/challenges/${celeste.id}/timer`, {
      as: owner,
      method: "POST",
      json: { action: "start" },
    });

    // Starts sent before, with and after the give up: each one comes first and is banked, or comes after and is refused
    const writes = [
      start(),
    ];
    const givingUp = giveUp(owner, winnie.id);
    for (let sent = 0; sent < 30; sent++) {
      writes.push(start());
      await sleep(3);
    }

    await ok(givingUp);
    for (const write of await Promise.all(writes))
      expect([200, 409]).toContain(write.status);
    expectStopped(await readWinnie(owner, winnie.id));
  });

  it("still takes a rename, its Winnie settings and its Discord settings", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await givenUpWinnie(owner);

    await ok(api(`/api/winnies/${winnie.id}`, {
      as: owner,
      method: "PATCH",
      json: { name: "Given up for good" },
    }));
    await ok(setTrackLosses(owner, winnie.id, true));
    await ok(api(`/api/winnies/${winnie.id}/discord`, {
      as: owner,
      method: "PUT",
      json: { webhook: standInWebhook().url },
    }));
    await ok(api(`/api/winnies/${winnie.id}/discord`, {
      as: owner,
      method: "PATCH",
      json: { notifyWon: true },
    }));

    const read = await readWinnie(owner, winnie.id);
    expect(read).toMatchObject({ name: "Given up for good", trackLosses: true, givenUpAt: winnie.givenUpAt });
    expect(read.discord?.notifyWon).toBe(true);
  });

  it("is duplicated into a fresh Copy that is not Given up, and stays Given up itself", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await givenUpWinnie(owner);

    const response = await api(`/api/winnies/${winnie.id}/duplicate`, { as: owner, method: "POST" });

    expect(response.status).toBe(200);
    const copy: WinnieRow = await response.json();
    expect(copy).toMatchObject({
      givenUpAt: null,
      lastPlayedAt: null,
      totalAccumulatedSeconds: 0,
      totalRunningSince: null,
    });
    expect(copy.challenges.map(challenge => challenge.game)).toEqual(["Elden Ring", "Celeste"]);
    expect((await readWinnie(owner, winnie.id)).givenUpAt).toBe(winnie.givenUpAt);
  });

  it("is copied through its Share Link into a fresh Copy that is not Given up", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner("Viewer");
    const { winnie } = await givenUpWinnie(owner);

    const response = await api(copyApiPath(winnie), {
      as: viewer,
      method: "POST",
      json: { name: "My try" },
    });

    expect(response.status).toBe(200);
    const copy: WinnieRow = await response.json();
    expect(copy).toMatchObject({ givenUpAt: null, lastPlayedAt: null, totalAccumulatedSeconds: 0 });
  });

  it("is deleted", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await givenUpWinnie(owner);

    await ok(api(`/api/winnies/${winnie.id}`, { as: owner, method: "DELETE" }));

    expect((await listWinnies(owner)).map(listed => listed.id)).not.toContain(winnie.id);
  });
});

describe("given up beyond the Workspace", () => {
  it("is in the Shared View's snapshot and the Owner's list, and gone from them once picked up again", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await givenUpWinnie(owner);
    const listed = async () => ((await (await api("/api/winnies", { as: owner })).json()) as WinnieRow[])
      .find(row => row.id === winnie.id)!;
    const shared = async () => (await (await api(shareApiPath(winnie))).json()).winnie;

    expect((await shared()).givenUpAt).toBe(winnie.givenUpAt);
    expect((await listed()).givenUpAt).toBe(winnie.givenUpAt);

    await ok(pickUp(owner, winnie.id));

    expect((await shared()).givenUpAt).toBeNull();
    expect((await listed()).givenUpAt).toBeNull();
  });

  it("is the Winnie state the admin panel lists", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie } = await givenUpWinnie(owner);

    const listed = (await listAdminWinnies(admin, [winnie.id])).find(row => row.id === winnie.id);

    expect(listed?.state).toBe("given-up");
  });
});

describe("the Winnie Quota", () => {
  it("is neither counted nor given back by giving up and picking up again", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await pausedWinnie(owner);

    await ok(giveUp(owner, winnie.id));
    await ok(pickUp(owner, winnie.id));
    await ok(giveUp(owner, winnie.id));

    // The one Winnie so far counts once: the rest of the day's Winnies are still there, and not one more
    for (let made = 1; made < MAX_WINNIES_PER_DAY; made++)
      expect((await postWinnie(owner, { name: `Winnie ${made}` })).status).toBe(200);
    expect((await postWinnie(owner, { name: "One too many" })).status).toBe(429);
  });
});
