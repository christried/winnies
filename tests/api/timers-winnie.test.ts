import type { SignedInOwner } from "../support/owner";
import type { TimerResponse } from "../support/rows";
import { setTimeout as sleep } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import { signInAgain, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { challengeTimerOk, expectError, expectSettledSeconds, findChallenge, ISO, MIN_RUN_MS, readWinnie, SERVER_NOW, winnieWith } from "./helpers";

function winnieTimer(owner: SignedInOwner | undefined, winnieId: string, action: string): Promise<Response> {
  return api(`/api/winnies/${winnieId}/timer`, {
    as: owner,
    method: "POST",
    json: { action },
  });
}

async function winnieTimerOk(owner: SignedInOwner, winnieId: string, action: "start" | "stop"): Promise<TimerResponse> {
  const response = await winnieTimer(owner, winnieId, action);
  expect(response.status).toBe(200);
  return response.json();
}

describe("starting a Winnie", () => {
  it("starting a Winnie starts the Total Timer and no Challenge Timer", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
    ]);

    const started = await winnieTimerOk(owner, winnie.id, "start");

    expect(started.changed).toBe(true);
    expect(started.winnie.totalRunningSince).toMatch(ISO);
    expect(started.winnie.totalAccumulatedSeconds).toBe(0);
    expect(started.serverNow).toMatch(SERVER_NOW);
    expect(Date.parse(started.serverNow)).toBeGreaterThanOrEqual(Date.parse(started.winnie.totalRunningSince!));
    expect(findChallenge(started.winnie, c1.id)).toMatchObject({ runningSince: null, status: "todo", accumulatedSeconds: 0 });
    expect(findChallenge(started.winnie, c2.id)).toMatchObject({ runningSince: null, status: "todo", accumulatedSeconds: 0 });
  });

  it("starting a running Winnie keeps its start", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);

    const first = await winnieTimerOk(owner, winnie.id, "start");
    const again = await winnieTimerOk(owner, winnie.id, "start");

    // Quirk: a repeated start still reports changed, because the update touches the row (coalesce keeps the stamp).
    expect(again.changed).toBe(true);
    expect(again.winnie.totalRunningSince).toBe(first.winnie.totalRunningSince);
  });

  it("starting a Winnie without Challenges does nothing", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, []);

    const started = await winnieTimerOk(owner, winnie.id, "start");

    expect(started.changed).toBe(false);
    expect(started.winnie.totalRunningSince).toBeNull();
  });

  it("starting a Complete Winnie does nothing", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);
    const won = await api(`/api/challenges/${c1.id}`, {
      as: owner,
      method: "PATCH",
      json: { status: "won" },
    });
    expect(won.status).toBe(200);

    const started = await winnieTimerOk(owner, winnie.id, "start");

    expect(started.changed).toBe(false);
    expect(started.winnie.totalRunningSince).toBeNull();
  });
});

// Pause memory (#180): Pause Winnie remembers which Challenge Timers ran, Start Winnie resumes them.
describe("starting a paused Winnie", () => {
  it("resumes exactly the Challenge Timers that ran when it was paused", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2, c3] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
      { game: "Three" },
    ]);
    await challengeTimerOk(owner, c1.id, "start");
    await challengeTimerOk(owner, c2.id, "start");
    await winnieTimerOk(owner, winnie.id, "stop");

    const resumed = await winnieTimerOk(owner, winnie.id, "start");

    expect(resumed.winnie.totalRunningSince).toMatch(ISO);
    expect(findChallenge(resumed.winnie, c1.id)).toMatchObject({ runningSince: resumed.winnie.totalRunningSince, status: "active" });
    expect(findChallenge(resumed.winnie, c2.id)).toMatchObject({ runningSince: resumed.winnie.totalRunningSince, status: "active" });
    expect(findChallenge(resumed.winnie, c3.id)).toMatchObject({ runningSince: null, status: "todo" });
  });

  it("a second session of the same Owner resumes what the first one paused", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
    ]);
    await challengeTimerOk(owner, c1.id, "start");
    await winnieTimerOk(owner, winnie.id, "stop");

    const secondSession = await signInAgain(owner);
    const resumed = await winnieTimerOk(secondSession, winnie.id, "start");

    expect(findChallenge(resumed.winnie, c1.id).runningSince).toBe(resumed.winnie.totalRunningSince);
    expect(findChallenge(resumed.winnie, c2.id).runningSince).toBeNull();
  });

  it("a Winnie paused with no Challenge Timer running starts only the Total Timer", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);
    await challengeTimerOk(owner, c1.id, "start");
    await challengeTimerOk(owner, c1.id, "stop");
    await winnieTimerOk(owner, winnie.id, "stop");

    const resumed = await winnieTimerOk(owner, winnie.id, "start");

    expect(resumed.winnie.totalRunningSince).toMatch(ISO);
    expect(findChallenge(resumed.winnie, c1.id).runningSince).toBeNull();
  });

  it("a second pause and start remembers nothing from the first", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
    ]);
    await challengeTimerOk(owner, c1.id, "start");
    await winnieTimerOk(owner, winnie.id, "stop");
    await winnieTimerOk(owner, winnie.id, "start");
    await challengeTimerOk(owner, c1.id, "stop");
    await challengeTimerOk(owner, c2.id, "start");
    await winnieTimerOk(owner, winnie.id, "stop");

    const resumed = await winnieTimerOk(owner, winnie.id, "start");

    expect(findChallenge(resumed.winnie, c1.id).runningSince).toBeNull();
    expect(findChallenge(resumed.winnie, c2.id).runningSince).toBe(resumed.winnie.totalRunningSince);
  });

  it("starting another Challenge while Paused starts only that one and drops the memory", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2, c3] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
      { game: "Three" },
    ]);
    await challengeTimerOk(owner, c1.id, "start");
    await challengeTimerOk(owner, c2.id, "start");
    await winnieTimerOk(owner, winnie.id, "stop");

    const third = await challengeTimerOk(owner, c3.id, "start");

    expect(third.winnie.totalRunningSince).toMatch(ISO);
    expect(findChallenge(third.winnie, c1.id).runningSince).toBeNull();
    expect(findChallenge(third.winnie, c2.id).runningSince).toBeNull();
    expect(findChallenge(third.winnie, c3.id).runningSince).toMatch(ISO);

    await winnieTimerOk(owner, winnie.id, "stop");
    const resumed = await winnieTimerOk(owner, winnie.id, "start");

    expect(findChallenge(resumed.winnie, c1.id).runningSince).toBeNull();
    expect(findChallenge(resumed.winnie, c2.id).runningSince).toBeNull();
    expect(findChallenge(resumed.winnie, c3.id).runningSince).toBe(resumed.winnie.totalRunningSince);
  });

  it.each([
    [
      "won by hand",
      {
        path: "",
        method: "PATCH",
        json: { status: "won" },
      },
    ],
    [
      "won by its Counter",
      {
        path: "/counter",
        method: "PATCH",
        json: { op: "step", delta: 1 },
      },
    ],
    [
      "deleted",
      { path: "", method: "DELETE", json: undefined },
    ],
  ] as const)("a remembered Challenge %s while Paused does not resume", async (_case, write) => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2] } = await winnieWith(owner, [
      { game: "One", target: 1 },
      { game: "Two" },
    ]);
    await challengeTimerOk(owner, c1.id, "start");
    await challengeTimerOk(owner, c2.id, "start");
    await winnieTimerOk(owner, winnie.id, "stop");

    const written = await api(`/api/challenges/${c1.id}${write.path}`, { as: owner, method: write.method, json: write.json });
    expect(written.status).toBe(200);
    const resumed = await winnieTimerOk(owner, winnie.id, "start");

    expect(resumed.winnie.challenges.find(c => c.id === c1.id)?.runningSince ?? null).toBeNull();
    expect(findChallenge(resumed.winnie, c2.id).runningSince).toBe(resumed.winnie.totalRunningSince);
  });

  it("a remembered Challenge that is won and un-won while Paused does not resume", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
    ]);
    await challengeTimerOk(owner, c1.id, "start");
    await challengeTimerOk(owner, c2.id, "start");
    await winnieTimerOk(owner, winnie.id, "stop");
    for (const status of ["won", "active"]) {
      const written = await api(`/api/challenges/${c1.id}`, {
        as: owner,
        method: "PATCH",
        json: { status },
      });
      expect(written.status).toBe(200);
    }

    const resumed = await winnieTimerOk(owner, winnie.id, "start");

    expect(findChallenge(resumed.winnie, c1.id).runningSince).toBeNull();
    expect(findChallenge(resumed.winnie, c2.id).runningSince).toBe(resumed.winnie.totalRunningSince);
  });

  it("a remembered Challenge whose timer was reset while Paused resumes from zero", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);
    await challengeTimerOk(owner, c1.id, "start");
    await winnieTimerOk(owner, winnie.id, "stop");
    const reset = await api(`/api/challenges/${c1.id}/timer`, {
      as: owner,
      method: "POST",
      json: { action: "reset" },
    });
    expect(reset.status).toBe(200);

    const resumed = await winnieTimerOk(owner, winnie.id, "start");

    expect(findChallenge(resumed.winnie, c1.id)).toMatchObject({
      runningSince: resumed.winnie.totalRunningSince,
      accumulatedSeconds: 0,
      status: "active",
    });
  });
});

describe("pausing a Winnie", () => {
  it("pausing a Winnie that is not running changes nothing", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);

    const paused = await winnieTimerOk(owner, winnie.id, "stop");

    expect(paused.changed).toBe(false);
    expect(paused.winnie.totalRunningSince).toBeNull();
    expect(paused.winnie.totalAccumulatedSeconds).toBe(0);
    expect(findChallenge(paused.winnie, c1.id)).toMatchObject({ runningSince: null, accumulatedSeconds: 0, status: "todo" });
  });

  it("pausing a Winnie leaves a Challenge Timer paused earlier as it was", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);
    await challengeTimerOk(owner, c1.id, "start");
    const earlier = await challengeTimerOk(owner, c1.id, "stop");
    const noted = findChallenge(earlier.winnie, c1.id).accumulatedSeconds;

    const paused = await winnieTimerOk(owner, winnie.id, "stop");

    expect(paused.changed).toBe(true);
    expect(findChallenge(paused.winnie, c1.id)).toMatchObject({ accumulatedSeconds: noted, runningSince: null });
    expect(findChallenge(await readWinnie(owner, winnie.id), c1.id).accumulatedSeconds).toBe(noted);
  });

  // Quirk, not a feature: the handler sends every action except "start" to pause, and the shared
  // action schema also allows "reset".
  it("a Winnie \"reset\" action behaves as pause", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);
    await challengeTimerOk(owner, c1.id, "start");

    const response = await winnieTimer(owner, winnie.id, "reset");

    expect(response.status).toBe(200);
    const body: TimerResponse = await response.json();
    expect(body.changed).toBe(true);
    expect(body.winnie.totalRunningSince).toBeNull();
    expect(findChallenge(body.winnie, c1.id)).toMatchObject({ runningSince: null, status: "active" });
  });
});

// Each case has its own Owner, so these are independent and run side by side: one 2.5 s wait each.
describe.concurrent("pausing a running Winnie", () => {
  it("pausing a Winnie stops the Total Timer and every running Challenge Timer", { timeout: 30_000 }, async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2, c3] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
      { game: "Three" },
    ]);
    const first = await challengeTimerOk(owner, c1.id, "start");
    const second = await challengeTimerOk(owner, c2.id, "start");

    await sleep(MIN_RUN_MS);
    const paused = await winnieTimerOk(owner, winnie.id, "stop");

    expect(paused.changed).toBe(true);
    expect(paused.winnie.totalRunningSince).toBeNull();
    expectSettledSeconds(paused.winnie.totalAccumulatedSeconds, first.winnie.totalRunningSince!, paused.serverNow);
    for (const [challenge, since] of [
      [c1, findChallenge(first.winnie, c1.id).runningSince],
      [c2, findChallenge(second.winnie, c2.id).runningSince],
    ] as const) {
      const stopped = findChallenge(paused.winnie, challenge.id);
      expect(stopped).toMatchObject({ runningSince: null, status: "active" });
      expectSettledSeconds(stopped.accumulatedSeconds, since!, paused.serverNow);
    }
    expect(findChallenge(paused.winnie, c3.id)).toMatchObject({ accumulatedSeconds: 0, runningSince: null, status: "todo" });
  });
});

describe("refused Winnie timer requests", () => {
  it.each(["start", "stop"])("signed out, a Winnie timer request is rejected (%s)", async (action) => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);

    const rejected = await winnieTimer(undefined, winnie.id, action);

    expect(rejected.status).toBe(401);
    expect(await rejected.text()).toContain("not signed in!");
    const seen = await readWinnie(owner, winnie.id);
    expect(seen.totalRunningSince).toBeNull();
    expect(findChallenge(seen, c1.id)).toMatchObject({ runningSince: null, status: "todo" });
  });

  it("signed out beats a bad id and a bad body", async () => {
    const rejected = await api("/api/winnies/not-a-uuid/timer", { method: "POST", json: {} });

    expect(rejected.status).toBe(401);
  });

  it.each(["start", "stop"])("another Owner cannot start or pause someone else's Winnie (%s)", async (action) => {
    const owner = await signInAsOwner();
    const other = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);
    const started = await challengeTimerOk(owner, c1.id, "start");

    await expectError(await winnieTimer(other, winnie.id, action), 403, "Not your Winnie.");

    // A pause would have stopped both timers.
    const seen = await readWinnie(owner, winnie.id);
    expect(seen.totalRunningSince).toBe(started.winnie.totalRunningSince);
    expect(findChallenge(seen, c1.id).runningSince).toBe(findChallenge(started.winnie, c1.id).runningSince);
  });

  it("a timer request for a deleted Winnie is refused like another Owner's", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);
    const deleted = await api(`/api/winnies/${winnie.id}`, { as: owner, method: "DELETE" });
    expect(deleted.status).toBe(200);

    await expectError(await winnieTimer(owner, winnie.id, "start"), 403, "Not your Winnie.");
  });

  it("a timer request for an unknown Winnie id is refused", async () => {
    const owner = await signInAsOwner();

    await expectError(await winnieTimer(owner, crypto.randomUUID(), "start"), 403, "Not your Winnie.");
  });

  it("an id that is not a uuid is a validation error", async () => {
    const owner = await signInAsOwner();

    await expectError(await winnieTimer(owner, "not-a-uuid", "start"), 400, "Validation Error");
  });

  it("an unknown action or a missing body is a validation error", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);

    const unknown = await winnieTimer(owner, winnie.id, "pause");
    expect(unknown.status).toBe(422);
    expect((await unknown.json()).data.fieldErrors).toHaveProperty("action");

    const missing = await api(`/api/winnies/${winnie.id}/timer`, { as: owner, method: "POST" });
    expect(missing.status).toBe(422);
  });
});
