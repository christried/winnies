import type { SignedInOwner } from "../support/owner";
import type { ChallengeRow, CompletionResult, WinnieRow } from "../support/rows";
import { setTimeout as sleep } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { shareApiPath } from "../support/share-address";
import { api } from "./api";
import { challengeTimerOk, findChallenge, ISO, MIN_RUN_MS, readWinnie, winnieWith } from "./helpers";

// PATCH with a status: "won" wins, anything else un-wins. Returns the Challenge row.
async function setStatus(owner: SignedInOwner, challengeId: string, status: string): Promise<ChallengeRow & Partial<CompletionResult>> {
  const response = await api(`/api/challenges/${challengeId}`, {
    as: owner,
    method: "PATCH",
    json: { status },
  });
  expect(response.status).toBe(200);
  return response.json();
}

// The API stores no Complete flag: a Winnie is Complete when it has Challenges and all are Won.
function isComplete(winnie: WinnieRow): boolean {
  return winnie.challenges.length > 0 && winnie.challenges.every(challenge => challenge.status === "won");
}

describe("winning a Challenge", () => {
  it("winning the only Challenge of a never started Winnie makes it Complete", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);

    const won = await setStatus(owner, c1.id, "won");

    expect(won).toMatchObject({ id: c1.id, status: "won" });
    const seen = await readWinnie(owner, winnie.id);
    expect(isComplete(seen)).toBe(true);
    expect(seen.totalRunningSince).toBeNull();
    expect(seen.totalAccumulatedSeconds).toBe(0);
  });

  it("winning the last Challenge through its Counter completes the Winnie", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One", target: 2 },
    ]);
    const step = () => api(`/api/challenges/${c1.id}/counter`, {
      as: owner,
      method: "PATCH",
      json: { op: "step", delta: 1 },
    });

    const first = await step();
    expect(first.status).toBe(200);
    expect(isComplete(await readWinnie(owner, winnie.id))).toBe(false);
    const second = await step();

    expect(second.status).toBe(200);
    expect((await second.json()).status).toBe("won");
    const seen = await readWinnie(owner, winnie.id);
    expect(isComplete(seen)).toBe(true);
    expect(seen.totalRunningSince).toBeNull();
  });
});

describe("un-winning a Challenge", () => {
  it("un-winning a Challenge of a Complete Winnie makes it not Complete and starts nothing", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);
    await setStatus(owner, c1.id, "won");
    expect(isComplete(await readWinnie(owner, winnie.id))).toBe(true);

    const reopened = await setStatus(owner, c1.id, "todo");

    expect(reopened.status).toBe("todo");
    const seen = await readWinnie(owner, winnie.id);
    expect(isComplete(seen)).toBe(false);
    expect(seen.totalRunningSince).toBeNull();
    expect(findChallenge(seen, c1.id).runningSince).toBeNull();

    // Winning it again completes the Winnie again, with the Total Timer still stopped.
    await setStatus(owner, c1.id, "won");
    const again = await readWinnie(owner, winnie.id);
    expect(isComplete(again)).toBe(true);
    expect(again.totalRunningSince).toBeNull();
  });
});

describe("deleting a Challenge", () => {
  it("deleting the last open Challenge makes the Winnie Complete", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
    ]);
    await setStatus(owner, c1.id, "won");
    await challengeTimerOk(owner, c2.id, "start");

    const deleted = await api(`/api/challenges/${c2.id}`, { as: owner, method: "DELETE" });

    expect(deleted.status).toBe(200);
    expect(await deleted.json()).toMatchObject({ id: c2.id, complete: true });
    const seen = await readWinnie(owner, winnie.id);
    expect(seen.challenges.map(challenge => challenge.id)).toEqual([c1.id]);
    expect(isComplete(seen)).toBe(true);
    // Deleting the last open Challenge stops the Total Timer, as winning it does.
    expect(seen.totalRunningSince).toBeNull();
  });
});

describe("first completed at", () => {
  it("winning the last Open Challenge sets it, and un-winning and winning again leaves it unchanged", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
    ]);
    expect((await readWinnie(owner, winnie.id)).firstCompletedAt).toBeNull();

    // Not the last Open Challenge: nothing is set.
    const wonFirst = await setStatus(owner, c1.id, "won");
    expect(wonFirst).toMatchObject({ firstCompletedAt: null, firstCompletedNow: false });
    expect((await readWinnie(owner, winnie.id)).firstCompletedAt).toBeNull();

    const wonLast = await setStatus(owner, c2.id, "won");
    expect(wonLast).toMatchObject({ status: "won", firstCompletedNow: true });
    expect(wonLast.firstCompletedAt).toMatch(ISO);
    const first = (await readWinnie(owner, winnie.id)).firstCompletedAt;
    expect(first).toBe(wonLast.firstCompletedAt);

    // Un-winning clears nothing.
    await setStatus(owner, c2.id, "todo");
    expect((await readWinnie(owner, winnie.id)).firstCompletedAt).toBe(first);

    const wonAgain = await setStatus(owner, c2.id, "won");
    expect(wonAgain).toMatchObject({ firstCompletedAt: first, firstCompletedNow: false });
    expect((await readWinnie(owner, winnie.id)).firstCompletedAt).toBe(first);
    // The Owner's list of Winnies carries it too.
    const list: { id: string; firstCompletedAt: string | null }[] = await (await api("/api/winnies", { as: owner })).json();
    expect(list.find(row => row.id === winnie.id)?.firstCompletedAt).toBe(first);
  });

  it("a Counter reaching its Target on the last Open Challenge sets it", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One", target: 2 },
    ]);
    const counter = async (json: unknown): Promise<ChallengeRow & Partial<CompletionResult>> => {
      const response = await api(`/api/challenges/${c1.id}/counter`, { as: owner, method: "PATCH", json });
      expect(response.status).toBe(200);
      return response.json();
    };

    const below = await counter({ op: "step", delta: 1 });
    expect(below.status).toBe("todo");
    expect((await readWinnie(owner, winnie.id)).firstCompletedAt).toBeNull();

    const reached = await counter({ op: "step", delta: 1 });
    expect(reached).toMatchObject({ status: "won", firstCompletedNow: true });
    expect(reached.firstCompletedAt).toMatch(ISO);
    expect((await readWinnie(owner, winnie.id)).firstCompletedAt).toBe(reached.firstCompletedAt);

    // Stepping back un-wins it, and setting the count to the Target wins it again: not a first time.
    await counter({ op: "step", delta: -1 });
    const again = await counter({ op: "set", count: 2 });
    expect(again).toMatchObject({ status: "won", firstCompletedAt: reached.firstCompletedAt, firstCompletedNow: false });
  });

  it("deleting the last Open Challenge of a Winnie with a Won one completes it, stops every timer and sets it", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2, c3] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
      { game: "Three" },
    ]);
    await setStatus(owner, c1.id, "won");
    await challengeTimerOk(owner, c2.id, "start");
    await challengeTimerOk(owner, c3.id, "start");

    // An Open Challenge remains: not Complete, nothing set, the timers run on.
    const notLast = await api(`/api/challenges/${c2.id}`, { as: owner, method: "DELETE" });
    expect(notLast.status).toBe(200);
    expect(await notLast.json()).toEqual({
      id: c2.id,
      complete: false,
      firstCompletedAt: null,
      firstCompletedNow: false,
    });
    const midway = await readWinnie(owner, winnie.id);
    expect(midway.firstCompletedAt).toBeNull();
    expect(midway.totalRunningSince).not.toBeNull();
    expect(findChallenge(midway, c3.id).runningSince).not.toBeNull();

    const last = await api(`/api/challenges/${c3.id}`, { as: owner, method: "DELETE" });
    expect(last.status).toBe(200);
    const body = await last.json();
    expect(body).toMatchObject({ id: c3.id, complete: true, firstCompletedNow: true });
    expect(body.firstCompletedAt).toMatch(ISO);
    const seen = await readWinnie(owner, winnie.id);
    expect(seen.firstCompletedAt).toBe(body.firstCompletedAt);
    expect(seen.totalRunningSince).toBeNull();
    for (const challenge of seen.challenges)
      expect(challenge.runningSince).toBeNull();
  });

  it("deleting a Winnie's only Challenge leaves it empty, not Complete, and sets nothing", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);

    const deleted = await api(`/api/challenges/${c1.id}`, { as: owner, method: "DELETE" });

    expect(deleted.status).toBe(200);
    expect(await deleted.json()).toEqual({
      id: c1.id,
      complete: false,
      firstCompletedAt: null,
      firstCompletedNow: false,
    });
    const seen = await readWinnie(owner, winnie.id);
    expect(seen.challenges).toEqual([]);
    expect(seen.firstCompletedAt).toBeNull();
  });
});

// Each case has its own Owner, so these are independent and run side by side: one 2.5 s wait each.
describe.concurrent("completing a Winnie with running timers", () => {
  it("winning the last open Challenge completes the Winnie and stops all timers", { timeout: 30_000 }, async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
    ]);
    const first = await challengeTimerOk(owner, c1.id, "start");
    await challengeTimerOk(owner, c2.id, "start");
    const totalStart = first.winnie.totalRunningSince!;

    await sleep(MIN_RUN_MS);

    // Not the last open Challenge: its timer stops, the others and the Total Timer keep running.
    const wonFirst = await setStatus(owner, c1.id, "won");
    expect(wonFirst).toMatchObject({ status: "won", runningSince: null });
    expect(wonFirst.accumulatedSeconds).toBeGreaterThanOrEqual(2);
    const midway = await readWinnie(owner, winnie.id);
    expect(isComplete(midway)).toBe(false);
    expect(findChallenge(midway, c2.id)).toMatchObject({ status: "active" });
    expect(findChallenge(midway, c2.id).runningSince).not.toBeNull();
    expect(midway.totalRunningSince).toBe(totalStart);

    // The last one: everything stops.
    await setStatus(owner, c2.id, "won");
    const seen = await readWinnie(owner, winnie.id);
    expect(isComplete(seen)).toBe(true);
    for (const challenge of seen.challenges)
      expect(challenge.runningSince).toBeNull();
    expect(findChallenge(seen, c2.id).accumulatedSeconds).toBeGreaterThanOrEqual(2);
    expect(seen.totalRunningSince).toBeNull();
    // The Owner's read has no serverNow; the share endpoint's, taken after the stop, bounds the stamp.
    const { serverNow } = await (await api(shareApiPath(winnie))).json();
    expect(seen.totalAccumulatedSeconds).toBeGreaterThanOrEqual(Math.floor(MIN_RUN_MS / 1000));
    expect(seen.totalAccumulatedSeconds).toBeLessThanOrEqual(Math.ceil((Date.parse(serverNow) - Date.parse(totalStart)) / 1000) + 1);
  });

  it("un-winning a Challenge that has time puts it back to active", { timeout: 30_000 }, async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ]);
    await challengeTimerOk(owner, c1.id, "start");
    await sleep(MIN_RUN_MS);
    const won = await setStatus(owner, c1.id, "won");
    expect(won.accumulatedSeconds).toBeGreaterThanOrEqual(2);
    expect(isComplete(await readWinnie(owner, winnie.id))).toBe(true);

    // The requested value is ignored: a Challenge with time goes back to active, not to todo.
    const reopened = await setStatus(owner, c1.id, "todo");

    expect(reopened.status).toBe("active");
    expect(reopened.runningSince).toBeNull();
    const seen = await readWinnie(owner, winnie.id);
    expect(isComplete(seen)).toBe(false);
    expect(seen.totalRunningSince).toBeNull();
    expect(findChallenge(seen, c1.id).runningSince).toBeNull();
  });
});
