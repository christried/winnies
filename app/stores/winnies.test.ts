import type { ChallengeRow, WinnieRow, WinnieWithChallenges } from "./winnies";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, watch } from "vue";
import { deferred } from "../../tests/support/deferred";
import { apiError, fakeFetchError } from "../../tests/support/fetch-error";
import { useToast } from "../composables/use-toast";
import { useWinnieStore } from "./winnies";

// The Winnies store's optimistic writes (spec #517), through the actions the Workspace calls: Won and un-win (#521), Pin,
// Reset timer and Remove counter (#522), the rename (#523) and Delete Challenge (#524). The store is the app's own; the
// test swaps what reaches outside it: the requests, the selection cookie and the clock.

const NOW = Date.parse("2026-10-03T18:10:00.000Z");
const TEN_SECONDS_AGO = "2026-10-03T18:09:50.000Z";
const MADE = "2026-10-03T18:00:00.000Z";
const NOW_ISO = "2026-10-03T18:10:00.000Z";

const { api, reload } = vi.hoisted(() => ({
  api: vi.fn(),
  reload: vi.fn(),
}));
vi.mock("#build/fetch", () => ({ $fetch: api }));
vi.mock("#app/composables/cookie", async () => {
  const { ref } = await import("vue");
  return {
    useCookie: () => ref(null),
  };
});
vi.mock("#app/composables/ssr", () => ({
  useRequestFetch: () => reload,
}));
vi.mock("~/composables/use-translate", async () => {
  const { translatorFor } = await import("../../tests/support/translator");
  return {
    useTranslate: () => translatorFor("en"),
  };
});
vi.mock("~/composables/use-server-clock", () => ({
  useServerClock: () => ({
    now: () => NOW,
    sync: () => {},
  }),
}));

function challenge(id: string, fields: Partial<ChallengeRow> = {}): ChallengeRow {
  return {
    id,
    winnieId: "w",
    game: `Game ${id}`,
    gameId: `game-${id}`,
    spec: "",
    winConditionId: `win-condition-${id}`,
    note: null,
    status: "todo",
    pinned: false,
    allPlayers: false,
    position: 0,
    target: 0,
    count: 0,
    losses: 0,
    runLosses: 0,
    runStartSeconds: 0,
    accumulatedSeconds: 0,
    runningSince: null,
    resumeOnStart: false,
    createdAt: MADE,
    updatedAt: MADE,
    ...fields,
  };
}

function winnie(challenges: ChallengeRow[], fields: Partial<WinnieWithChallenges> = {}): WinnieWithChallenges {
  return {
    id: "w",
    name: "Souls run",
    ownerId: "owner",
    shareCode: "x7k2qp",
    shareSlug: "slug",
    playersOn: false,
    severalAtOnce: false,
    trackLosses: false,
    briefing: null,
    gameMode: "standard",
    lives: 1,
    livesPerChallenge: false,
    inOrder: false,
    runNumber: 1,
    runStartSeconds: 0,
    runPlayed: false,
    celebratedRun: null,
    totalAccumulatedSeconds: 100,
    totalRunningSince: null,
    firstCompletedAt: null,
    lastPlayedAt: null,
    givenUpAt: null,
    totalAloneSince: null,
    keepRunningUntil: null,
    createdAt: MADE,
    updatedAt: MADE,
    challenges,
    players: [],
    assignments: [],
    winners: [],
    ...fields,
  };
}

/**
 * The store showing a Winnie, as after `init`.
 * @param shown the Winnie with its Challenges
 * @returns the store
 */
function storeShowing(shown: WinnieWithChallenges) {
  const store = useWinnieStore();
  const { challenges: _challenges, ...row } = shown;
  store.winnies = [row];
  store.currentWinnie = shown;
  store.currentWinnieId = shown.id;
  store.loadState = "loaded";
  return store;
}

const toastMessages = () => useToast().toasts.value.map(toast => [toast.kind, toast.message]);
function refused() {
  return apiError("challenge-not-updated");
}

beforeEach(() => {
  setActivePinia(createPinia());
  api.mockReset();
  reload.mockReset();
});

afterEach(() => {
  const { toasts, dismiss } = useToast();
  for (const { id } of [...toasts.value])
    dismiss(id);
});

describe("a Won", () => {
  it("shows before the request resolves, and the server's answer replaces the row", async () => {
    const store = storeShowing(winnie([
      challenge("a", { status: "active", accumulatedSeconds: 5, runningSince: TEN_SECONDS_AGO }),
      challenge("b", { position: 1 }),
    ]));
    const answer = deferred<ChallengeRow>();
    api.mockReturnValue(answer.promise);

    const pressed = store.toggleWin("a");

    expect(api).toHaveBeenCalledExactlyOnceWith("/api/challenges/a", {
      method: "PATCH",
      body: { status: "won" },
    });
    expect(store.challenges.map(c => [c.id, c.status])).toEqual([
      ["b", "todo"],
      ["a", "won"],
    ]);
    expect(store.challenges[1]).toMatchObject({ accumulatedSeconds: 15, runningSince: null });
    expect(store.wonCount).toBe(1);

    answer.resolve({
      ...challenge("a", { status: "won", accumulatedSeconds: 16 }),
      firstCompletedAt: null,
      firstCompletedNow: false,
    } as ChallengeRow);
    await pressed;

    expect(store.challenges[1]).toMatchObject({ id: "a", status: "won", accumulatedSeconds: 16 });
    expect(toastMessages()).toEqual([]);
  });

  it("goes back to what the row showed when the request fails, with one toast", async () => {
    const before = winnie([
      challenge("a", {
        status: "active",
        accumulatedSeconds: 5,
        runningSince: TEN_SECONDS_AGO,
        resumeOnStart: true,
        target: 3,
        count: 1,
      }),
      challenge("b", { position: 1 }),
    ], { totalRunningSince: TEN_SECONDS_AGO });
    const store = storeShowing(structuredClone(before));
    api.mockRejectedValue(refused());

    await store.toggleWin("a");

    expect(store.currentWinnie).toEqual(before);
    expect(store.challenges.map(c => c.id)).toEqual(["a", "b"]);
    expect(toastMessages()).toEqual([
      ["error", "The Challenge could not be updated."],
    ]);
  });

  it("ignores a second press while the first is in flight, and plays the moment once", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ]));
    const answer = deferred<ChallengeRow>();
    api.mockReturnValue(answer.promise);
    const moment = vi.fn();

    const first = store.toggleWin("a", moment);
    await store.toggleWin("a", moment);

    expect(api).toHaveBeenCalledTimes(1);
    expect(moment).toHaveBeenCalledTimes(1);
    expect(store.challenges.find(c => c.id === "a")?.status).toBe("won");

    answer.resolve(challenge("a", { status: "won" }));
    await first;
    api.mockResolvedValue(challenge("a"));
    await store.toggleWin("a");

    expect(api).toHaveBeenCalledTimes(2);
  });

  it("plays its moment before the row changes", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
    ]));
    api.mockResolvedValue(challenge("a", { status: "won" }));
    const seen: string[] = [];

    await store.toggleWin("a", () => seen.push(store.challenges[0]!.status));

    expect(seen).toEqual(["todo"]);
  });

  it("that completes the Winnie stops every timer at once, and is celebrated only on the server's answer", async () => {
    const store = storeShowing(winnie([
      challenge("a", { status: "won" }),
      challenge("b", { status: "active", runningSince: TEN_SECONDS_AGO, position: 1 }),
    ], { totalRunningSince: TEN_SECONDS_AGO }));
    const answer = deferred<ChallengeRow>();
    api.mockReturnValue(answer.promise);
    const confirmed = winnie([
      challenge("a", { status: "won" }),
      challenge("b", { status: "won", accumulatedSeconds: 11, position: 1 }),
    ], { totalAccumulatedSeconds: 111, firstCompletedAt: MADE });
    reload.mockResolvedValue(confirmed);

    const pressed = store.toggleWin("b");

    expect(store.isComplete).toBe(true);
    expect(store.runningCount).toBe(0);
    expect(store.currentWinnie).toMatchObject({ totalAccumulatedSeconds: 110, totalRunningSince: null, firstCompletedAt: null });
    expect(store.firstCompletions).toBe(0);
    expect(reload).not.toHaveBeenCalled();

    answer.resolve({
      ...challenge("b", { status: "won", accumulatedSeconds: 11, position: 1 }),
      firstCompletedAt: MADE,
      firstCompletedNow: true,
    } as ChallengeRow);
    await pressed;

    expect(store.firstCompletions).toBe(1);
    // The server's timers replace the predicted ones.
    expect(reload).toHaveBeenCalledExactlyOnceWith("/api/winnies/w");
    await vi.waitFor(() => expect(store.currentWinnie).toEqual(confirmed));
  });

  it("that would have completed the Winnie restores the timers and celebrates nothing when it fails", async () => {
    const before = winnie([
      challenge("a", { status: "won" }),
      challenge("b", { status: "active", runningSince: TEN_SECONDS_AGO, position: 1 }),
    ], { totalRunningSince: TEN_SECONDS_AGO });
    const store = storeShowing(structuredClone(before));
    api.mockRejectedValue(refused());

    await store.toggleWin("b");

    expect(store.currentWinnie).toEqual(before);
    expect(store.isComplete).toBe(false);
    expect(store.firstCompletions).toBe(0);
    expect(reload).not.toHaveBeenCalled();
    expect(toastMessages()).toHaveLength(1);
  });
});

describe("an un-win", () => {
  it("shows at once, a Counter at its Target one below, and goes back with a toast when it fails", async () => {
    const before = winnie([
      challenge("a", {
        status: "won",
        target: 3,
        count: 3,
        accumulatedSeconds: 20,
      }),
      challenge("b", { position: 1 }),
    ]);
    const store = storeShowing(structuredClone(before));
    const answer = deferred<ChallengeRow>();
    api.mockReturnValue(answer.promise);

    const pressed = store.toggleWin("a");

    expect(api).toHaveBeenCalledExactlyOnceWith("/api/challenges/a", {
      method: "PATCH",
      body: { status: "active" },
    });
    expect(store.challenges[0]).toMatchObject({
      id: "a",
      status: "active",
      count: 2,
      target: 3,
    });

    answer.reject(refused());
    await pressed;

    expect(store.currentWinnie).toEqual(before);
    expect(store.challenges.map(c => c.id)).toEqual(["b", "a"]);
    expect(toastMessages()).toHaveLength(1);
  });
});

describe("a pin", () => {
  it("moves the row to the Pinned Group before the request resolves, and the server's answer replaces it", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ]));
    const answer = deferred<ChallengeRow>();
    api.mockReturnValue(answer.promise);

    const pinned = store.pinChallenge("b", true);

    expect(api).toHaveBeenCalledExactlyOnceWith("/api/challenges/b", {
      method: "PATCH",
      body: { pinned: true },
    });
    expect(store.challenges.map(c => [c.id, c.pinned])).toEqual([
      ["b", true],
      ["a", false],
    ]);

    answer.resolve(challenge("b", { position: 1, pinned: true, game: "Renamed by the server" }));
    await pinned;

    expect(store.challenges[0]).toMatchObject({ id: "b", pinned: true, game: "Renamed by the server" });
    expect(toastMessages()).toEqual([]);
  });

  it("an unpin that fails moves the row back to the Pinned Group, with one toast", async () => {
    const before = winnie([
      challenge("a"),
      challenge("b", { position: 1, pinned: true }),
    ]);
    const store = storeShowing(structuredClone(before));
    const answer = deferred<ChallengeRow>();
    api.mockReturnValue(answer.promise);

    const unpinned = store.pinChallenge("b", false);

    expect(api).toHaveBeenCalledExactlyOnceWith("/api/challenges/b", {
      method: "PATCH",
      body: { pinned: false },
    });
    expect(store.challenges.map(c => c.id)).toEqual(["a", "b"]);

    answer.reject(refused());
    await unpinned;

    expect(store.currentWinnie).toEqual(before);
    expect(store.challenges.map(c => c.id)).toEqual(["b", "a"]);
    expect(toastMessages()).toEqual([
      ["error", "The Challenge could not be updated."],
    ]);
  });
});

describe("a Reset timer", () => {
  it("shows 0:00 and its toast before the request resolves", async () => {
    const store = storeShowing(winnie([
      challenge("a", { status: "active", accumulatedSeconds: 5, runningSince: TEN_SECONDS_AGO }),
    ], { totalRunningSince: TEN_SECONDS_AGO }));
    const answer = deferred<{ changed: boolean; serverNow: string }>();
    api.mockReturnValue(answer.promise);

    const reset = store.resetChallengeTimer("a");

    expect(api).toHaveBeenCalledExactlyOnceWith("/api/challenges/a/timer", {
      method: "POST",
      body: { action: "reset" },
    });
    expect(store.challenges[0]).toMatchObject({ accumulatedSeconds: 0, runningSince: null, status: "active" });
    expect(store.currentWinnie?.totalRunningSince).toBe(TEN_SECONDS_AGO);
    expect(toastMessages()).toEqual([
      ["success", "Timer reset"],
    ]);

    answer.resolve({ changed: true, serverNow: "2026-10-03T18:10:01.000Z" });

    expect(await reset).toBe(true);
    expect(store.challenges[0]).toMatchObject({ accumulatedSeconds: 0, runningSince: null });
    expect(toastMessages()).toEqual([
      ["success", "Timer reset"],
    ]);
  });

  it("that fails brings back the time and the running timer, and leaves only the error toast", async () => {
    const before = winnie([
      challenge("a", { status: "active", accumulatedSeconds: 5, runningSince: TEN_SECONDS_AGO }),
    ], { totalRunningSince: TEN_SECONDS_AGO });
    const store = storeShowing(structuredClone(before));
    const answer = deferred<{ changed: boolean; serverNow: string }>();
    api.mockReturnValue(answer.promise);

    const reset = store.resetChallengeTimer("a");
    answer.reject(refused());

    expect(await reset).toBe(false);
    expect(store.currentWinnie).toEqual(before);
    expect(toastMessages()).toEqual([
      ["error", "The Challenge could not be updated."],
    ]);
  });
});

describe("a Remove counter", () => {
  it("takes the Counter away before the request resolves, and the server's answer replaces the row", async () => {
    const store = storeShowing(winnie([
      challenge("a", {
        status: "active",
        target: 5,
        count: 2,
        accumulatedSeconds: 30,
      }),
    ]));
    const answer = deferred<ChallengeRow>();
    api.mockReturnValue(answer.promise);

    const removed = store.removeCounter("a");

    expect(api).toHaveBeenCalledExactlyOnceWith("/api/challenges/a/counter", {
      method: "PATCH",
      body: { op: "target", target: null },
    });
    expect(store.challenges[0]).toMatchObject({ target: 0, status: "active" });

    answer.resolve(challenge("a", {
      status: "active",
      target: 0,
      count: 2,
      accumulatedSeconds: 31,
    }));

    expect(await removed).toBe(true);
    expect(store.challenges[0]).toMatchObject({ target: 0, accumulatedSeconds: 31 });
    expect(toastMessages()).toEqual([]);
  });

  it("of a Won Challenge makes it Open at once, as the server does", () => {
    const store = storeShowing(winnie([
      challenge("a", {
        status: "won",
        target: 3,
        count: 3,
        accumulatedSeconds: 30,
      }),
      challenge("b", { position: 1 }),
    ]));
    api.mockReturnValue(deferred<ChallengeRow>().promise);

    void store.removeCounter("a");

    expect(store.challenges.map(c => [c.id, c.status, c.target])).toEqual([
      ["a", "todo", 0],
      ["b", "todo", 0],
    ]);
  });

  it("that fails brings the Counter back with its count and Target, with one toast", async () => {
    const before = winnie([
      challenge("a", { status: "won", target: 3, count: 3 }),
    ]);
    const store = storeShowing(structuredClone(before));
    api.mockRejectedValue(refused());

    expect(await store.removeCounter("a")).toBe(false);

    expect(store.currentWinnie).toEqual(before);
    expect(toastMessages()).toEqual([
      ["error", "The Challenge could not be updated."],
    ]);
  });
});

describe("a rename", () => {
  it("shows the new name in the Winnie and the list before the request resolves, and closes the rename", async () => {
    const store = storeShowing(winnie([]));
    store.startRename();
    const answer = deferred<ReturnType<typeof winnie>>();
    api.mockReturnValue(answer.promise);

    const saved = store.rename("Cozy Sunday");

    expect(api).toHaveBeenCalledExactlyOnceWith("/api/winnies/w", {
      method: "PATCH",
      body: { name: "Cozy Sunday" },
    });
    expect(store.currentWinnie?.name).toBe("Cozy Sunday");
    expect(store.winnies[0]?.name).toBe("Cozy Sunday");
    expect(store.renaming).toBe(false);

    const { challenges: _challenges, ...kept } = winnie([], { name: "Cozy Sunday", updatedAt: NOW_ISO });
    answer.resolve({ ...kept, challenges: [] });
    await saved;

    expect(store.currentWinnie?.updatedAt).toBe(NOW_ISO);
    expect(store.winnies[0]?.updatedAt).toBe(NOW_ISO);
    expect(store.renaming).toBe(false);
    expect(toastMessages()).toEqual([]);
  });

  it("refuses a name past the limit in the open rename, and never shows or sends it", async () => {
    const store = storeShowing(winnie([]));
    store.startRename();

    await store.rename("x".repeat(31));

    expect(api).not.toHaveBeenCalled();
    expect(store.currentWinnie?.name).toBe("Souls run");
    expect(store.renaming).toBe(true);
    expect(store.renameError).toBe("Keep it to 30 characters. This one has 31.");
  });

  it("closes silently on an unchanged name, and sends nothing", async () => {
    const store = storeShowing(winnie([]));
    store.startRename();

    await store.rename("Souls run");

    expect(api).not.toHaveBeenCalled();
    expect(store.renaming).toBe(false);
  });

  it("that fails restores the old name and reopens the rename with the typed text and the message, with no toast", async () => {
    const store = storeShowing(winnie([]));
    store.startRename();
    const answer = deferred<never>();
    api.mockReturnValue(answer.promise);

    const saved = store.rename("Cozy Sunday");
    answer.reject(fakeFetchError({
      response: { status: 500 },
      data: { statusCode: 500, message: "Server Error" },
    }));
    await saved;

    expect(store.currentWinnie?.name).toBe("Souls run");
    expect(store.winnies[0]?.name).toBe("Souls run");
    expect(store.renaming).toBe(true);
    expect(store.renameDraft).toBe("Cozy Sunday");
    expect(store.renameError).toBe("Something went wrong. Please try again.");
    expect(toastMessages()).toEqual([]);

    // Closed, the rename forgets the failed text and its message.
    store.stopRename();
    await nextTick();
    expect(store.renameDraft).toBeUndefined();
    expect(store.renameError).toBeUndefined();
  });

  it("that the API refused reopens the rename with the refusal's code worded", async () => {
    const store = storeShowing(winnie([]));
    store.startRename();
    api.mockRejectedValue(apiError("winnie-not-found"));

    await store.rename("Cozy Sunday");

    expect(store.renaming).toBe(true);
    expect(store.renameDraft).toBe("Cozy Sunday");
    expect(store.renameError).toBe("That Winnie no longer exists.");
    expect(toastMessages()).toEqual([]);
  });

  it("that fails after the Owner switched Winnie restores the list's name and says so in the toast", async () => {
    const store = storeShowing(winnie([]));
    const other = winnie([], { id: "other", name: "Other run" });
    const { challenges: _challenges, ...otherRow } = other;
    store.winnies.push(otherRow);
    const answer = deferred<never>();
    api.mockReturnValue(answer.promise);

    const saved = store.rename("Cozy Sunday");
    store.currentWinnie = other;
    answer.reject(refused());
    await saved;

    expect(store.winnies[0]?.name).toBe("Souls run");
    expect(store.renaming).toBe(false);
    expect(toastMessages()).toHaveLength(1);
  });
});

describe("a Winnie settings change", () => {
  it("shows at once in the Winnie and the list, sends only what changed, and says the server took it", async () => {
    const store = storeShowing(winnie([]));
    const answer = deferred<ReturnType<typeof winnie>>();
    api.mockReturnValue(answer.promise);

    const saved = store.saveWinnieSettings({ trackLosses: true });

    expect(api).toHaveBeenCalledExactlyOnceWith("/api/winnies/w", {
      method: "PATCH",
      body: { trackLosses: true },
    });
    expect(store.currentWinnie?.trackLosses).toBe(true);
    expect(store.winnies[0]?.trackLosses).toBe(true);

    answer.resolve(winnie([], { trackLosses: true, updatedAt: NOW_ISO }));

    expect(await saved).toBe(true);
    expect(store.currentWinnie?.trackLosses).toBe(true);
    expect(store.currentWinnie?.updatedAt).toBe(NOW_ISO);
    expect(toastMessages()).toEqual([]);
  });

  it("that fails switches back, in the Winnie and the list, with one toast", async () => {
    const store = storeShowing(winnie([], { trackLosses: true }));
    api.mockRejectedValue(fakeFetchError({
      response: { status: 500 },
      data: { statusCode: 500, message: "Server Error" },
    }));

    expect(await store.saveWinnieSettings({ trackLosses: false })).toBe(false);

    expect(store.currentWinnie?.trackLosses).toBe(true);
    expect(store.winnies[0]?.trackLosses).toBe(true);
    expect(toastMessages()).toEqual([
      ["error", "Something went wrong. Please try again."],
    ]);
  });

  it("that fails says so where its caller asks, with no toast", async () => {
    const store = storeShowing(winnie([]));
    api.mockRejectedValue(refused());
    const failed = vi.fn();

    expect(await store.saveWinnieSettings({ trackLosses: true }, failed)).toBe(false);

    expect(store.currentWinnie?.trackLosses).toBe(false);
    expect(failed).toHaveBeenCalledOnce();
    expect(toastMessages()).toEqual([]);
  });

  it("that switches to Gauntlet shows Run 1 at once, every Challenge with no Loss in it, and keeps the rest", async () => {
    const store = storeShowing(winnie([
      challenge("a", { losses: 3, status: "won" }),
      challenge("b", { losses: 1, position: 1 }),
    ], { trackLosses: true }));
    api.mockReturnValue(new Promise(() => {}));

    void store.saveWinnieSettings({ gameMode: "gauntlet", lives: 3 });

    expect(store.currentWinnie).toMatchObject({
      gameMode: "gauntlet",
      lives: 3,
      runNumber: 1,
      trackLosses: true,
    });
    expect(store.currentWinnie?.challenges.map(c => [c.status, c.losses, c.runLosses])).toEqual([
      ["won", 3, 0],
      ["todo", 1, 0],
    ]);
  });

  it("that switches to Standard puts the Gauntlet's settings and its Run back to their start at once", async () => {
    const store = storeShowing(winnie([
      challenge("a", { losses: 3, runLosses: 2 }),
    ], {
      gameMode: "gauntlet",
      lives: 5,
      livesPerChallenge: true,
      runNumber: 3,
      runStartSeconds: 40,
    }));
    api.mockReturnValue(new Promise(() => {}));

    void store.saveWinnieSettings({ gameMode: "standard" });

    expect(store.currentWinnie).toMatchObject({
      gameMode: "standard",
      lives: 1,
      livesPerChallenge: false,
      runNumber: 1,
      runStartSeconds: 0,
    });
    expect(store.currentWinnie?.challenges[0]).toMatchObject({ losses: 3, runLosses: 0 });
  });

  it("that switches In order on unpins every Challenge at once, and a failure pins them again (#739)", async () => {
    const store = storeShowing(winnie([
      challenge("a", { pinned: true }),
      challenge("b", { pinned: true, status: "won", position: 1 }),
    ], { gameMode: "gauntlet" }));
    const answer = deferred<unknown>();
    api.mockReturnValue(answer.promise);

    const saving = store.saveWinnieSettings({ inOrder: true }, vi.fn());

    expect(store.currentWinnie?.inOrder).toBe(true);
    expect(store.currentWinnie?.challenges.map(c => c.pinned)).toEqual([false, false]);
    answer.reject(refused());
    expect(await saving).toBe(false);
    expect(store.currentWinnie?.inOrder).toBe(false);
    expect(store.currentWinnie?.challenges.map(c => c.pinned)).toEqual([true, true]);
  });

  it("that switches a Gauntlet In order to Standard switches In order off at once (#739)", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
    ], { gameMode: "gauntlet", inOrder: true }));
    api.mockReturnValue(new Promise(() => {}));

    void store.saveWinnieSettings({ gameMode: "standard" });

    expect(store.currentWinnie).toMatchObject({ gameMode: "standard", inOrder: false });
  });

  it("that fails to switch brings the Gauntlet and its Run back", async () => {
    const store = storeShowing(winnie([
      challenge("a", { losses: 3, runLosses: 2 }),
    ], { gameMode: "gauntlet", lives: 5, runNumber: 3 }));
    api.mockRejectedValue(refused());

    expect(await store.saveWinnieSettings({ gameMode: "standard" }, vi.fn())).toBe(false);

    expect(store.currentWinnie).toMatchObject({ gameMode: "gauntlet", lives: 5, runNumber: 3 });
    expect(store.currentWinnie?.challenges[0]?.runLosses).toBe(2);
  });
});

describe("a Delete Challenge", () => {
  it("takes the row out before the request resolves, and the server's answer is taken without a toast", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
      challenge("c", { position: 2 }),
    ]));
    const answer = deferred<unknown>();
    api.mockReturnValue(answer.promise);

    const deleting = store.deleteChallenge("b");

    expect(api).toHaveBeenCalledExactlyOnceWith("/api/challenges/b", { method: "DELETE" });
    expect(store.challenges.map(c => c.id)).toEqual(["a", "c"]);

    answer.resolve({ id: "b", firstCompletedAt: null, firstCompletedNow: false });

    expect(await deleting).toBe(true);
    expect(store.challenges.map(c => c.id)).toEqual(["a", "c"]);
    expect(store.firstCompletions).toBe(0);
    expect(toastMessages()).toEqual([]);
  });

  it("puts the row back at its place with its timer, Counter and state when the delete fails, with one toast", async () => {
    const before = winnie([
      challenge("a"),
      challenge("b", {
        status: "active",
        position: 1,
        target: 5,
        count: 2,
        accumulatedSeconds: 30,
        runningSince: TEN_SECONDS_AGO,
        resumeOnStart: true,
      }),
      challenge("c", { position: 2 }),
    ], { totalRunningSince: TEN_SECONDS_AGO });
    const store = storeShowing(structuredClone(before));
    const answer = deferred<unknown>();
    api.mockReturnValue(answer.promise);

    const deleting = store.deleteChallenge("b");
    answer.reject(refused());

    expect(await deleting).toBe(false);
    expect(store.currentWinnie).toEqual(before);
    expect(store.challenges.map(c => c.id)).toEqual(["a", "b", "c"]);
    expect(toastMessages()).toEqual([
      ["error", "The Challenge could not be updated."],
    ]);
  });

  it("that completes the Winnie stops every timer at once, and is celebrated only on the server's answer", async () => {
    const store = storeShowing(winnie([
      challenge("a", { status: "won", accumulatedSeconds: 40 }),
      challenge("b", { status: "active", runningSince: TEN_SECONDS_AGO, position: 1 }),
    ], { totalRunningSince: TEN_SECONDS_AGO }));
    const answer = deferred<unknown>();
    api.mockReturnValue(answer.promise);
    const confirmed = winnie([
      challenge("a", { status: "won", accumulatedSeconds: 40 }),
    ], { totalAccumulatedSeconds: 111, firstCompletedAt: MADE });
    reload.mockResolvedValue(confirmed);

    const deleting = store.deleteChallenge("b");

    expect(store.challenges.map(c => c.id)).toEqual(["a"]);
    expect(store.isComplete).toBe(true);
    expect(store.currentWinnie).toMatchObject({ totalAccumulatedSeconds: 110, totalRunningSince: null, firstCompletedAt: null });
    expect(store.firstCompletions).toBe(0);
    expect(reload).not.toHaveBeenCalled();

    answer.resolve({ id: "b", firstCompletedAt: MADE, firstCompletedNow: true });
    await deleting;

    expect(store.firstCompletions).toBe(1);
    expect(store.winnies[0]?.firstCompletedAt).toBe(MADE);
    // The server's timers replace the predicted ones.
    expect(reload).toHaveBeenCalledExactlyOnceWith("/api/winnies/w");
    await vi.waitFor(() => expect(store.currentWinnie).toEqual(confirmed));
  });

  it("that would have completed the Winnie restores the row and the timers and celebrates nothing when it fails", async () => {
    const before = winnie([
      challenge("a", { status: "won" }),
      challenge("b", { status: "active", runningSince: TEN_SECONDS_AGO, position: 1 }),
    ], { totalRunningSince: TEN_SECONDS_AGO });
    const store = storeShowing(structuredClone(before));
    api.mockRejectedValue(refused());

    await store.deleteChallenge("b");

    expect(store.currentWinnie).toEqual(before);
    expect(store.isComplete).toBe(false);
    expect(store.firstCompletions).toBe(0);
    expect(reload).not.toHaveBeenCalled();
    expect(toastMessages()).toHaveLength(1);
  });
});

describe("a change the server refused", () => {
  it("is counted as taken back when a refused un-win makes the row Won again, and a Won the server took is not", async () => {
    const store = storeShowing(winnie([
      challenge("a", { status: "won" }),
      challenge("b", { position: 1 }),
      challenge("c", { position: 2 }),
    ]));
    api.mockRejectedValueOnce(refused());

    await store.toggleWin("a");

    expect(store.wonCount).toBe(1);
    expect(store.takenBack).toBe(1);

    api.mockResolvedValueOnce(challenge("b", { status: "won", position: 1 }));
    await store.toggleWin("b");

    expect(store.wonCount).toBe(2);
    expect(store.takenBack).toBe(1);
  });

  it("is counted as taken back when a refused Won makes the row Open again", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ]));
    api.mockRejectedValue(refused());

    await store.toggleWin("a");

    expect(store.wonCount).toBe(0);
    expect(store.takenBack).toBe(1);
  });
});

describe("two writes in flight", () => {
  it("a rename that fails after a later one was taken leaves the later name, in the Winnie and the list", async () => {
    const store = storeShowing(winnie([]));
    const first = deferred<never>();
    const second = deferred<unknown>();
    api.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    reload.mockResolvedValue(winnie([], { name: "Second" }));

    const a = store.rename("First");
    const b = store.rename("Second");
    const { challenges: _challenges, ...row } = winnie([], { name: "Second" });
    second.resolve(row);
    await b;
    first.reject(refused());
    await a;

    expect(store.currentWinnie?.name).toBe("Second");
    expect(store.winnies[0]?.name).toBe("Second");
  });

  it("a completing Won that fails takes back only its own change: the Reset timer made meanwhile stays", async () => {
    const store = storeShowing(winnie([
      challenge("a", { status: "won" }),
      challenge("b", {
        status: "active",
        accumulatedSeconds: 5,
        runningSince: TEN_SECONDS_AGO,
        position: 1,
      }),
    ], { totalRunningSince: TEN_SECONDS_AGO }));
    const won = deferred<never>();
    const reset = deferred<{ changed: boolean; serverNow: string }>();
    api.mockReturnValueOnce(won.promise).mockReturnValueOnce(reset.promise);
    const held = winnie([
      challenge("a", { status: "won" }),
      challenge("b", { status: "active", position: 1 }),
    ], { totalRunningSince: TEN_SECONDS_AGO });
    reload.mockResolvedValue(held);

    const pressed = store.toggleWin("b");
    const resetting = store.resetChallengeTimer("b");
    won.reject(refused());
    await pressed;

    expect(store.challenges.find(c => c.id === "b")).toMatchObject({ status: "active", accumulatedSeconds: 0, runningSince: null });
    expect(store.currentWinnie).toMatchObject({ totalAccumulatedSeconds: 100, totalRunningSince: TEN_SECONDS_AGO });
    expect(reload).not.toHaveBeenCalled();

    reset.resolve({ changed: true, serverNow: NOW_ISO });
    await resetting;

    // Once every write has answered, the page takes what the server holds.
    expect(reload).toHaveBeenCalledExactlyOnceWith("/api/winnies/w");
    await vi.waitFor(() => expect(store.currentWinnie).toEqual(held));
  });

  it("a Loss's Undo shows at once, and goes to the server only once the Loss it takes back was answered", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
    ], { trackLosses: true }));
    const recorded = deferred<ChallengeRow>();
    api.mockReturnValueOnce(recorded.promise).mockResolvedValueOnce(challenge("a"));
    // Once both have answered, the page takes what the server holds.
    reload.mockResolvedValue(winnie([
      challenge("a"),
    ], { trackLosses: true }));

    const recording = store.recordLoss("a");
    const undoing = store.undoLoss("a");

    expect(store.challenges[0]?.losses).toBe(0);
    await Promise.resolve();
    expect(api).toHaveBeenCalledTimes(1);
    expect(api).toHaveBeenLastCalledWith("/api/challenges/a/loss", { method: "POST" });

    recorded.resolve(challenge("a", { losses: 1 }));
    expect(await recording).toBe(true);
    expect(await undoing).toBe(true);
    expect(api).toHaveBeenCalledTimes(2);
    expect(api).toHaveBeenLastCalledWith("/api/challenges/a/loss", { method: "DELETE" });
    await vi.waitFor(() => expect(store.challenges[0]?.losses).toBe(0));
  });

  it("a Won's answer does not take away the pin made meanwhile", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ]));
    const won = deferred<ChallengeRow>();
    const pinned = deferred<ChallengeRow>();
    api.mockReturnValueOnce(won.promise).mockReturnValueOnce(pinned.promise);
    reload.mockReturnValue(deferred<never>().promise);

    const pressed = store.toggleWin("a");
    const pinning = store.pinChallenge("a", true);
    // The server answered the Won before it took the pin.
    won.resolve(challenge("a", { status: "won", accumulatedSeconds: 1 }));
    await pressed;

    expect(store.challenges.find(c => c.id === "a")).toMatchObject({ status: "won", pinned: true, accumulatedSeconds: 1 });

    pinned.reject(refused());
    await pinning;

    expect(store.challenges.find(c => c.id === "a")).toMatchObject({ status: "won", pinned: false, accumulatedSeconds: 1 });
  });
});

describe("a reload of the shown Winnie", () => {
  it("asked for while a Won is in flight waits for its answer, so the row never shows the server's old one", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ]));
    const answer = deferred<ChallengeRow>();
    api.mockReturnValue(answer.promise);
    const after = winnie([
      challenge("a", { status: "won", game: "Renamed elsewhere" }),
      challenge("b", { position: 1 }),
    ]);
    reload.mockResolvedValue(after);

    const pressed = store.toggleWin("a");
    await store.refreshCurrentWinnie();

    expect(reload).not.toHaveBeenCalled();
    expect(store.wonCount).toBe(1);

    answer.resolve(challenge("a", { status: "won" }));
    await pressed;

    expect(reload).toHaveBeenCalledExactlyOnceWith("/api/winnies/w");
    await vi.waitFor(() => expect(store.currentWinnie).toEqual(after));
  });

  it("brings the Winnie's own fields into the list of Winnies, as a Last played the server set (#569)", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
    ], { totalRunningSince: MADE, lastPlayedAt: MADE }));
    reload.mockResolvedValue(winnie([
      challenge("a", { status: "won" }),
    ], { lastPlayedAt: NOW_ISO }));

    await store.refreshCurrentWinnie();

    expect(store.winnies[0]).toMatchObject({ lastPlayedAt: NOW_ISO, totalRunningSince: null });
    expect(store.winnies[0]).not.toHaveProperty("challenges");
  });

  it("begun before a Won never lands over it: it is asked again once the Won was answered", async () => {
    const before = winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ]);
    const store = storeShowing(structuredClone(before));
    const stale = deferred<WinnieWithChallenges>();
    const after = winnie([
      challenge("a", { status: "won" }),
      challenge("b", { position: 1 }),
    ]);
    reload.mockReturnValueOnce(stale.promise).mockResolvedValueOnce(after);
    const answer = deferred<ChallengeRow>();
    api.mockReturnValue(answer.promise);

    const reloading = store.refreshCurrentWinnie();
    const pressed = store.toggleWin("a");
    stale.resolve(before);
    await reloading;

    expect(store.wonCount).toBe(1);

    answer.resolve(challenge("a", { status: "won" }));
    await pressed;

    expect(reload).toHaveBeenCalledTimes(2);
    await vi.waitFor(() => expect(store.currentWinnie).toEqual(after));
    expect(store.wonCount).toBe(1);
  });

  it("begun before a Won and answered after it is not shown either", async () => {
    const before = winnie([
      challenge("a"),
    ]);
    const store = storeShowing(structuredClone(before));
    const stale = deferred<WinnieWithChallenges>();
    const after = winnie([
      challenge("a", { status: "won" }),
    ]);
    reload.mockReturnValueOnce(stale.promise).mockResolvedValueOnce(after);
    api.mockResolvedValue(challenge("a", { status: "won" }));

    const reloading = store.refreshCurrentWinnie();
    await store.toggleWin("a");
    stale.resolve(before);
    await reloading;

    expect(reload).toHaveBeenCalledTimes(2);
    expect(store.currentWinnie).toEqual(after);
  });

  it("by a timer's answer keeps the Won that is in flight", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ]));
    const won = deferred<ChallengeRow>();
    api.mockReturnValueOnce(won.promise).mockResolvedValueOnce({
      // The server started the Winnie before it took the Won.
      winnie: winnie([
        challenge("a"),
        challenge("b", { position: 1 }),
      ], { totalRunningSince: NOW_ISO }),
      serverNow: NOW_ISO,
    });

    void store.toggleWin("a");
    await store.toggleTotalTimer();

    expect(store.currentWinnie?.totalRunningSince).toBe(NOW_ISO);
    expect(store.challenges.find(c => c.id === "a")?.status).toBe("won");
  });
});

describe("a write and the Winnie it was made on", () => {
  it("a Delete Challenge is sent at the confirm, and the row leaves when its moment is over", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ]));
    const leave = deferred<void>();
    api.mockResolvedValue({ id: "b", firstCompletedAt: null, firstCompletedNow: false });

    const deleting = store.deleteChallenge("b", () => leave.promise);

    expect(api).toHaveBeenCalledExactlyOnceWith("/api/challenges/b", { method: "DELETE" });
    expect(store.challenges.map(c => c.id)).toEqual(["a", "b"]);

    leave.resolve();

    expect(await deleting).toBe(true);
    expect(store.challenges.map(c => c.id)).toEqual(["a"]);
    expect(api).toHaveBeenCalledTimes(1);
  });

  it("a Delete Challenge the server refused during its moment still leaves, then comes back with one toast", async () => {
    const before = winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ]);
    const store = storeShowing(structuredClone(before));
    const leave = deferred<void>();
    api.mockRejectedValue(refused());

    // What the list draws: a watcher sees only what a render would.
    const drawn: string[][] = [];
    watch(() => store.challenges.map(c => c.id), ids => drawn.push(ids));

    const deleting = store.deleteChallenge("b", () => leave.promise);
    await Promise.resolve();
    leave.resolve();

    expect(await deleting).toBe(false);
    await nextTick();
    expect(drawn).toEqual([
      ["a"],
      ["a", "b"],
    ]);
    expect(store.currentWinnie).toEqual(before);
    expect(toastMessages()).toHaveLength(1);
  });

  it("a Delete Challenge that completes its Winnie writes nothing onto the Winnie the Owner switched to in its moment", async () => {
    const store = storeShowing(winnie([
      challenge("a", { status: "won" }),
      challenge("b", { position: 1 }),
    ]));
    const other = winnie([
      challenge("c", { winnieId: "other" }),
    ], { id: "other", name: "Other run" });
    const { challenges: _challenges, ...otherRow } = other;
    store.winnies.push(otherRow);
    const leave = deferred<void>();
    api.mockResolvedValue({ id: "b", firstCompletedAt: MADE, firstCompletedNow: true });

    const deleting = store.deleteChallenge("b", () => leave.promise);
    store.currentWinnie = structuredClone(other);
    store.currentWinnieId = "other";
    leave.resolve();

    expect(await deleting).toBe(true);
    expect(store.currentWinnie).toEqual(other);
    expect(store.winnies.find(w => w.id === "other")?.firstCompletedAt).toBeNull();
    expect(store.firstCompletions).toBe(0);
    expect(reload).not.toHaveBeenCalled();
  });

  it("a menu's change of a Challenge that is not in the shown Winnie sends nothing", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
    ]));

    expect(await store.pinChallenge("gone", true)).toBe(false);
    expect(await store.removeCounter("gone")).toBe(false);
    expect(await store.resetChallengeTimer("gone")).toBe(false);
    expect(await store.deleteChallenge("gone")).toBe(false);

    expect(api).not.toHaveBeenCalled();
    expect(toastMessages()).toEqual([]);
  });
});

// Still running? (#622): the alone-since moment follows every change the Workspace predicts, and the question's two
// answers show at once.
describe("the alone-since moment", () => {
  const AN_HOUR_AGO = "2026-10-03T17:10:00.000Z";
  const HALF_AN_HOUR_ON = "2026-10-03T18:40:00.000Z";

  it("is the press of a Won that stops the last running Challenge Timer, and goes with a Won that fails", async () => {
    const store = storeShowing(winnie([
      challenge("a", { status: "active", runningSince: TEN_SECONDS_AGO }),
      challenge("b", { position: 1 }),
    ], { totalRunningSince: TEN_SECONDS_AGO }));
    const answer = deferred<ChallengeRow>();
    api.mockReturnValue(answer.promise);

    const pressed = store.toggleWin("a");

    expect(store.currentWinnie?.totalAloneSince).toBe(NOW_ISO);
    expect(store.winnies[0]?.totalAloneSince).toBe(NOW_ISO);

    answer.reject(refused());
    await pressed;

    expect(store.currentWinnie?.totalAloneSince).toBeNull();
    expect(store.winnies[0]?.totalAloneSince).toBeNull();
  });

  it("is the press of a Reset timer or a Delete Challenge that stops the last running Challenge Timer", async () => {
    for (const end of ["resetChallengeTimer", "deleteChallenge"] as const) {
      const store = storeShowing(winnie([
        challenge("a", { status: "active", runningSince: TEN_SECONDS_AGO }),
        challenge("b", { position: 1 }),
      ], { totalRunningSince: TEN_SECONDS_AGO }));
      api.mockReturnValue(deferred().promise);

      void store[end]("a");
      await nextTick();

      expect(store.currentWinnie?.totalAloneSince).toBe(NOW_ISO);
    }
  });

  it("stays none while another Challenge Timer runs, and stays the moment it was through a change that stops no timer", async () => {
    const busy = storeShowing(winnie([
      challenge("a", { status: "active", runningSince: TEN_SECONDS_AGO }),
      challenge("b", { status: "active", runningSince: TEN_SECONDS_AGO, position: 1 }),
    ], { totalRunningSince: TEN_SECONDS_AGO }));
    api.mockReturnValue(deferred().promise);

    void busy.toggleWin("a");

    expect(busy.currentWinnie?.totalAloneSince).toBeNull();

    setActivePinia(createPinia());
    const alone = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ], { totalRunningSince: AN_HOUR_AGO, totalAloneSince: AN_HOUR_AGO }));

    void alone.pinChallenge("a", true);

    expect(alone.currentWinnie?.totalAloneSince).toBe(AN_HOUR_AGO);
  });

  it("is cleared at once by starting a Challenge Timer, and set at once by stopping the last one", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
    ], { totalRunningSince: AN_HOUR_AGO, totalAloneSince: AN_HOUR_AGO }));
    const started = deferred();
    api.mockReturnValueOnce(started.promise);

    const start = store.toggleChallengeTimer("a");

    expect(store.currentWinnie?.totalAloneSince).toBeNull();

    started.reject(refused());
    await start;
    expect(store.currentWinnie?.totalAloneSince).toBe(AN_HOUR_AGO);

    setActivePinia(createPinia());
    const running = storeShowing(winnie([
      challenge("a", { status: "active", runningSince: TEN_SECONDS_AGO }),
    ], { totalRunningSince: AN_HOUR_AGO }));
    api.mockReturnValueOnce(deferred().promise);

    void running.toggleChallengeTimer("a");

    expect(running.currentWinnie?.totalAloneSince).toBe(NOW_ISO);
  });

  it("is the start of a Winnie started with no Challenge Timer running, and none once the Winnie is paused", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
    ]));
    api.mockReturnValueOnce(deferred().promise);

    void store.toggleTotalTimer();

    expect(store.currentWinnie).toMatchObject({ totalRunningSince: NOW_ISO, totalAloneSince: NOW_ISO });

    setActivePinia(createPinia());
    const alone = storeShowing(winnie([
      challenge("a"),
    ], { totalRunningSince: AN_HOUR_AGO, totalAloneSince: AN_HOUR_AGO }));
    const paused = deferred();
    api.mockReturnValueOnce(paused.promise);

    const pause = alone.toggleTotalTimer();

    expect(alone.currentWinnie).toMatchObject({ totalRunningSince: null, totalAloneSince: null });

    paused.reject(refused());
    await pause;
    expect(alone.currentWinnie).toMatchObject({ totalRunningSince: AN_HOUR_AGO, totalAloneSince: AN_HOUR_AGO });
  });

  describe("pause from Still running?", () => {
    const TWENTY_MINUTES_IN = "2026-10-03T17:30:00.000Z";

    it("shows the Winnie paused as of the alone-since moment at once, and takes the server's Winnie", async () => {
      const store = storeShowing(winnie([
        challenge("a", { status: "active", accumulatedSeconds: 1200 }),
      ], { totalAccumulatedSeconds: 100, totalRunningSince: AN_HOUR_AGO, totalAloneSince: TWENTY_MINUTES_IN }));
      const answer = deferred();
      api.mockReturnValue(answer.promise);

      const pause = store.pauseStillRunning();

      expect(api).toHaveBeenCalledExactlyOnceWith("/api/winnies/w/timer", {
        method: "POST",
        body: { action: "stop", aloneSince: TWENTY_MINUTES_IN },
      });
      // 100 banked and the 20 minutes until the moment; the 40 minutes it ran alone are taken back
      expect(store.currentWinnie).toMatchObject({
        totalAccumulatedSeconds: 1300,
        totalRunningSince: null,
        totalAloneSince: null,
        lastPlayedAt: TWENTY_MINUTES_IN,
      });
      expect(store.winnies[0]).toMatchObject({ totalRunningSince: null, lastPlayedAt: TWENTY_MINUTES_IN });

      const served = winnie([
        challenge("a", { status: "active", accumulatedSeconds: 1200 }),
      ], { totalAccumulatedSeconds: 1301, lastPlayedAt: TWENTY_MINUTES_IN });
      answer.resolve({ changed: true, winnie: served, serverNow: NOW_ISO });

      expect(await pause).toBe(true);
      expect(store.currentWinnie).toEqual(served);
      expect(toastMessages()).toEqual([]);
    });

    it("that the server refuses lets the Total Timer run on, says why and loads the Winnie again", async () => {
      const before = winnie([
        challenge("a"),
      ], { totalRunningSince: AN_HOUR_AGO, totalAloneSince: TWENTY_MINUTES_IN });
      const store = storeShowing(structuredClone(before));
      store.currentWinnieId = "w";
      api.mockRejectedValue(apiError("not-alone-since"));
      const moved = winnie([
        challenge("a", { status: "active", runningSince: TEN_SECONDS_AGO }),
      ], { totalRunningSince: AN_HOUR_AGO });
      reload.mockResolvedValue(moved);

      expect(await store.pauseStillRunning()).toBe(false);
      await vi.waitFor(() => expect(store.currentWinnie).toEqual(moved));

      expect(reload).toHaveBeenCalledExactlyOnceWith("/api/winnies/w");
      expect(toastMessages()).toEqual([
        ["error", "Your timers have changed in the meantime, so nothing was paused."],
      ]);
    });

    it("asks nothing of a Winnie whose Total Timer does not run alone", async () => {
      const store = storeShowing(winnie([
        challenge("a", { status: "active", runningSince: TEN_SECONDS_AGO }),
      ], { totalRunningSince: AN_HOUR_AGO }));

      expect(await store.pauseStillRunning()).toBe(false);
      expect(api).not.toHaveBeenCalled();
    });
  });

  describe("keep running", () => {
    it("holds the question for 30 minutes at once, and takes the server's hold", async () => {
      const store = storeShowing(winnie([
        challenge("a"),
      ], { totalRunningSince: AN_HOUR_AGO, totalAloneSince: AN_HOUR_AGO }));
      const answer = deferred();
      api.mockReturnValue(answer.promise);

      const kept = store.keepRunning();

      expect(api).toHaveBeenCalledExactlyOnceWith("/api/winnies/w/keep-running", { method: "POST" });
      expect(store.currentWinnie).toMatchObject({ keepRunningUntil: HALF_AN_HOUR_ON, totalRunningSince: AN_HOUR_AGO });

      const served = winnie([
        challenge("a"),
      ], { totalRunningSince: AN_HOUR_AGO, totalAloneSince: AN_HOUR_AGO, keepRunningUntil: "2026-10-03T18:40:01.000Z" });
      answer.resolve({ changed: true, winnie: served, serverNow: NOW_ISO });
      await kept;

      expect(store.currentWinnie).toEqual(served);
      expect(toastMessages()).toEqual([]);
    });

    it("that could not be saved still holds in this tab, without a toast", async () => {
      const store = storeShowing(winnie([
        challenge("a"),
      ], { totalRunningSince: AN_HOUR_AGO, totalAloneSince: AN_HOUR_AGO }));
      api.mockRejectedValue(fakeFetchError({
        cause: new TypeError("Failed to fetch"),
      }));

      await store.keepRunning();

      expect(store.currentWinnie?.keepRunningUntil).toBe(HALF_AN_HOUR_ON);
      expect(toastMessages()).toEqual([]);
    });
  });
});

// THE LIVE WORKSPACE (#669, spec #165): every poll asks for the Owner's Winnies and the open Winnie, and the store shows
// what they answered, but for what this device is doing itself.

/**
 * A Winnie's entry in the Owner's list, as `GET /api/winnies` answers it.
 * @param shown the Winnie with its Challenges
 * @returns its own fields
 */
function listed(shown: WinnieWithChallenges): WinnieRow {
  const { challenges: _challenges, ...row } = shown;
  return row;
}

/**
 * What the server answers the poll's two requests: the Owner's Winnies, and each of them with its Challenges.
 * @param winnies every Winnie of the Owner, with its Challenges
 */
function serverHolds(...winnies: WinnieWithChallenges[]) {
  reload.mockImplementation(async (path: string) => {
    if (path === "/api/winnies")
      return winnies.map(listed);
    const found = winnies.find(w => path === `/api/winnies/${w.id}`);
    if (!found)
      throw apiError("not-your-winnie");
    return found;
  });
}

describe("a poll of the live Workspace", () => {
  it("shows what another device changed, in the open Winnie and in the list of Winnies", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ]));
    const changed = winnie([
      challenge("a", { status: "won" }),
      challenge("b", { position: 1, count: 2, target: 5 }),
      challenge("c", { position: 2 }),
    ], { name: "Renamed elsewhere", trackLosses: true });
    const madeElsewhere = winnie([], { id: "v", name: "Made elsewhere" });
    serverHolds(madeElsewhere, changed);

    await store.poll();

    expect(store.currentWinnie).toEqual(changed);
    expect(store.winnies).toEqual([
      listed(madeElsewhere),
      listed(changed),
    ]);
    expect(store.currentWinnieId).toBe("w");
    expect(toastMessages()).toEqual([]);
  });

  it("drops an answer to a poll asked before this device's latest write was answered, and shows the next one", async () => {
    const shown = winnie([
      challenge("a", { status: "won" }),
    ]);
    const store = storeShowing(structuredClone(shown));
    // The server read the Winnie before it took this device's Won.
    const before = winnie([
      challenge("a"),
    ]);
    const list = deferred<WinnieRow[]>();
    reload.mockReturnValueOnce(list.promise).mockResolvedValueOnce(before);

    const asked = store.poll();
    // The connection reports this device's write and its answer.
    const answered = store.writeSent();
    answered();
    list.resolve([
      listed(before),
    ]);
    await asked;

    expect(store.currentWinnie).toEqual(shown);

    serverHolds(shown);
    await store.poll();

    expect(store.currentWinnie).toEqual(shown);
    expect(reload).toHaveBeenLastCalledWith("/api/winnies/w", expect.anything());
  });

  it("drops an answer while a write of this device is on its way", async () => {
    const shown = winnie([
      challenge("a", { status: "won" }),
    ]);
    const store = storeShowing(structuredClone(shown));
    serverHolds(winnie([
      challenge("a"),
    ], { name: "Renamed elsewhere" }));

    const answered = store.writeSent();
    await store.poll();

    expect(store.currentWinnie).toEqual(shown);
    expect(store.winnies).toEqual([
      listed(shown),
    ]);

    answered();
    await store.poll();

    expect(store.currentWinnie?.name).toBe("Renamed elsewhere");
  });

  it("keeps the open edit card and the open rename with what they hold, when the answer changes their Challenge and Winnie", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ]));
    store.startEdit("a", "note");
    store.startRename();
    store.renameDraft = "Souls run, but faster";
    store.renameError = "Keep it under 80 characters.";
    serverHolds(winnie([
      challenge("a", { game: "Renamed elsewhere", status: "won" }),
      challenge("b", { position: 1 }),
    ], { name: "Renamed elsewhere" }));

    await store.poll();

    expect(store.currentWinnie?.name).toBe("Renamed elsewhere");
    expect(store.editingChallengeId).toBe("a");
    expect(store.editingFocus).toBe("note");
    expect(store.renaming).toBe(true);
    expect(store.renameDraft).toBe("Souls run, but faster");
    expect(store.renameError).toBe("Keep it under 80 characters.");
  });

  it("closes the open edit card of a Challenge deleted on another device, with the toast", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ]));
    store.startEdit("a");
    serverHolds(winnie([
      challenge("b", { position: 1 }),
    ]));

    await store.poll();

    expect(store.challenges.map(c => c.id)).toEqual(["b"]);
    expect(store.editingChallengeId).toBeNull();
    expect(toastMessages()).toEqual([
      ["info", "This Challenge was deleted on another device."],
    ]);
  });

  it("says nothing of a Challenge this device deleted itself", async () => {
    const store = storeShowing(winnie([
      challenge("b", { position: 1 }),
    ]));
    // The card of a Challenge this device has deleted meanwhile: it is no longer shown.
    store.startEdit("a");
    serverHolds(winnie([
      challenge("b", { position: 1 }),
    ]));

    await store.poll();

    expect(toastMessages()).toEqual([]);
  });

  it("says so when the Challenge of the open menu was deleted on another device, and not once the menu has closed", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
      challenge("c", { position: 2 }),
    ]));
    store.menuToggled("b", true);
    store.menuToggled("b", false);
    store.menuToggled("a", true);
    serverHolds(winnie([
      challenge("c", { position: 2 }),
    ]));

    await store.poll();

    expect(toastMessages()).toEqual([
      ["info", "This Challenge was deleted on another device."],
    ]);
  });

  it("moves on to the first other Winnie when the open one was deleted on another device, closing what was open for it", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
    ]));
    const other = winnie([
      challenge("x", { winnieId: "v" }),
    ], { id: "v", name: "Other run" });
    store.winnies = [
      listed(store.currentWinnie!),
      listed(other),
    ];
    store.startEdit("a");
    store.startRename();
    serverHolds(other);

    await store.poll();

    expect(store.currentWinnie).toEqual(other);
    expect(store.currentWinnieId).toBe("v");
    expect(store.winnies).toEqual([
      listed(other),
    ]);
    expect(store.editingChallengeId).toBeNull();
    expect(store.renaming).toBe(false);
    expect(toastMessages()).toEqual([
      ["info", "This Winnie was deleted on another device."],
    ]);
  });

  it("shows the welcome when the Owner's last Winnie was deleted on another device", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
    ]));
    serverHolds();

    await store.poll();

    expect(store.currentWinnie).toBeNull();
    expect(store.currentWinnieId).toBeNull();
    expect(store.winnies).toEqual([]);
    expect(toastMessages()).toEqual([
      ["info", "This Winnie was deleted on another device."],
    ]);
  });

  it("opens a Winnie made on another device while the welcome shows", async () => {
    const store = useWinnieStore();
    store.loadState = "loaded";
    const madeElsewhere = winnie([
      challenge("a", { winnieId: "v" }),
    ], { id: "v", name: "Made elsewhere" });
    serverHolds(madeElsewhere);

    await store.poll();

    expect(store.currentWinnie).toEqual(madeElsewhere);
    expect(store.currentWinnieId).toBe("v");
    expect(store.winnies).toEqual([
      listed(madeElsewhere),
    ]);
    expect(toastMessages()).toEqual([]);
  });

  it("keeps the welcome while a name is typed in it, and opens the Winnie made elsewhere once its field is empty", async () => {
    const store = useWinnieStore();
    store.loadState = "loaded";
    const madeElsewhere = winnie([], { id: "v", name: "Made elsewhere" });
    serverHolds(madeElsewhere);

    store.welcomeTyped(true);
    await store.poll();

    expect(store.currentWinnie).toBeNull();
    expect(store.winnies).toEqual([]);

    store.welcomeTyped(false);
    await store.poll();

    expect(store.currentWinnie).toEqual(madeElsewhere);
  });

  it("asks for the list alone while the welcome shows and the Owner still has no Winnie", async () => {
    const store = useWinnieStore();
    store.loadState = "loaded";
    serverHolds();

    await store.poll();

    expect(store.currentWinnie).toBeNull();
    expect(store.winnies).toEqual([]);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledWith("/api/winnies", expect.anything());
  });

  it("drops an answer about the Winnie the Owner has switched away from meanwhile", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
    ]));
    const other = winnie([
      challenge("x", { winnieId: "v" }),
    ], { id: "v", name: "Other run" });
    store.winnies = [
      listed(store.currentWinnie!),
      listed(other),
    ];
    const list = deferred<WinnieRow[]>();
    const wonElsewhere = winnie([
      challenge("a", { status: "won" }),
    ]);
    reload.mockImplementation(async (path: string) => {
      if (path === "/api/winnies")
        return list.promise;
      return path === "/api/winnies/v"
        ? other
        : wonElsewhere;
    });

    const asked = store.poll();
    await store.selectWinnie("v");
    list.resolve([...store.winnies]);
    await asked;

    expect(store.currentWinnie).toEqual(other);
    expect(store.currentWinnieId).toBe("v");
  });
});

// THE CHANGE HIGHLIGHT IN THE WORKSPACE (#671, spec #165 stories 59–67): what a poll brings from another device is held
// against what the Workspace shows, so this device's own changes, already shown, are no change.

// The give-up moment (spec #763, C06): a give up of the shown Winnie that this page sees happen, the Owner's own or
// another device's, is news its moment plays on; a load of a Winnie that is Given up already is none.
describe("a give up's news", () => {
  it("is the Owner's own give up, at once, before the server has answered", () => {
    const store = storeShowing(winnie([
      challenge("a", { runningSince: TEN_SECONDS_AGO }),
    ], { totalRunningSince: TEN_SECONDS_AGO }));
    const answer = deferred<unknown>();
    api.mockReturnValueOnce(answer.promise);

    void store.giveUp();

    expect(store.giveUps).toEqual({ count: 1, elsewhere: false });
    expect(store.currentWinnie!.givenUpAt).toBe(NOW_ISO);
  });

  it("is a give up from another device, told as one from elsewhere", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
    ]));
    serverHolds(winnie([
      challenge("a"),
    ], { givenUpAt: NOW_ISO }));

    await store.poll();

    expect(store.giveUps).toEqual({ count: 1, elsewhere: true });
  });

  it("is none for a pick up from another device, nor for a poll that finds the Winnie Given up as it was", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
    ], { givenUpAt: MADE }));
    serverHolds(winnie([
      challenge("a"),
    ], { givenUpAt: MADE }));
    await store.poll();
    serverHolds(winnie([
      challenge("a"),
    ]));
    await store.poll();

    expect(store.giveUps.count).toBe(0);
  });
});

describe("a change from another device", () => {
  it("is told before the answer shows, so the Won row's moment starts where the row still is", async () => {
    const store = storeShowing(winnie([
      challenge("a", { game: "Speedrun" }),
      challenge("b", { position: 1, target: 5, count: 1 }),
    ]));
    serverHolds(winnie([
      challenge("a", { game: "Speedrun", status: "won" }),
      challenge("b", { position: 1, target: 5, count: 2 }),
    ]));
    const statusWhenTold: string[] = [];
    watch(() => store.changedElsewhere, () => statusWhenTold.push(store.currentWinnie!.challenges[0]!.status), { flush: "sync" });

    await store.poll();

    expect(statusWhenTold).toEqual(["todo"]);
    expect(store.changedElsewhere).toMatchObject({
      // In Workspace order: the Won row is in the Won Group, below.
      rows: [
        {
          id: "b",
          chip: { kind: "count", from: 1, to: 2 },
        },
        {
          id: "a",
          chip: { kind: "won" },
        },
      ],
      wons: ["a"],
      summary: true,
    });
    expect(store.currentWinnie!.challenges[0]!.status).toBe("won");
  });

  it("is none when the answer holds only what this device did itself", async () => {
    const store = storeShowing(winnie([
      challenge("a", { status: "won" }),
    ]));
    serverHolds(JSON.parse(JSON.stringify(store.currentWinnie)) as WinnieWithChallenges);

    await store.poll();

    expect(store.changedElsewhere).toBeNull();
  });

  it("each one is a new one, so the same chip on the next change plays again", async () => {
    const store = storeShowing(winnie([
      challenge("a", { target: 5, count: 1 }),
    ]));
    serverHolds(winnie([
      challenge("a", { target: 5, count: 2 }),
    ]));
    await store.poll();
    const first = store.changedElsewhere!.key;
    serverHolds(winnie([
      challenge("a", { target: 5, count: 3 }),
    ]));

    await store.poll();

    expect(store.changedElsewhere!.key).not.toBe(first);
  });

  it("celebrates a Winnie made Complete elsewhere once, and not again after an un-win and a second Complete", async () => {
    const at = "2026-10-03T18:09:00.000Z";
    const store = storeShowing(winnie([
      challenge("a"),
    ]));
    serverHolds(winnie([
      challenge("a", { status: "won" }),
    ], { firstCompletedAt: at }));
    await store.poll();
    expect(store.firstCompletions).toBe(1);

    serverHolds(winnie([
      challenge("a"),
    ], { firstCompletedAt: at }));
    await store.poll();
    serverHolds(winnie([
      challenge("a", { status: "won" }),
    ], { firstCompletedAt: at }));
    await store.poll();

    expect(store.firstCompletions).toBe(1);
  });

  it("is forgotten on a switch of Winnie", async () => {
    const store = storeShowing(winnie([
      challenge("a", { target: 5, count: 1 }),
    ]));
    const other = winnie([], { id: "v", name: "Other run" });
    serverHolds(other, winnie([
      challenge("a", { target: 5, count: 2 }),
    ]));
    await store.poll();
    expect(store.changedElsewhere).not.toBeNull();

    await store.selectWinnie("v");

    expect(store.changedElsewhere).toBeNull();
  });
});

// Who plays what (#683, spec #481): putting a Player on a Challenge or back on the Bench shows at once and goes back
// when the server refuses it; a Won sends its Players back to the Bench; a change of Players another device made shows
// without a highlight.
describe("putting a Player on a Challenge", () => {
  const LARS = {
    id: "lars",
    name: "Lars",
    colour: 1,
    initials: "L",
    createdAt: MADE,
  };
  const CHRIS = {
    id: "chris",
    name: "Chris",
    colour: 0,
    initials: "C",
    createdAt: MADE,
  };

  it("shows at once, and the server's answer replaces who plays what", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ], {
      playersOn: true,
      players: [CHRIS, LARS],
      assignments: [
        { challengeId: "a", playerId: "chris" },
      ],
    }));
    const answer = deferred<{ assignments: { challengeId: string; playerId: string }[]; all: string[] }>();
    api.mockReturnValue(answer.promise);

    const put = store.assignPlayer("chris", { target: "b", mode: "add" });

    expect(api).toHaveBeenCalledExactlyOnceWith("/api/winnies/w/assign", {
      method: "POST",
      body: { player: "chris", target: "b", mode: "add" },
    });
    expect(store.currentWinnie!.assignments).toEqual([
      { challengeId: "b", playerId: "chris" },
    ]);

    answer.resolve({
      assignments: [
        { challengeId: "b", playerId: "chris" },
        { challengeId: "b", playerId: "lars" },
      ],
      all: [],
    });
    expect(await put).toBe(true);

    expect(store.currentWinnie!.assignments).toEqual([
      { challengeId: "b", playerId: "chris" },
      { challengeId: "b", playerId: "lars" },
    ]);
  });

  it("goes back to where the Player stood when the server refuses it, with the toast", async () => {
    const before = winnie([
      challenge("a"),
      challenge("b", { position: 1, status: "won" }),
    ], {
      playersOn: true,
      players: [CHRIS],
      assignments: [
        { challengeId: "a", playerId: "chris" },
      ],
    });
    const store = storeShowing(structuredClone(before));
    api.mockRejectedValue(apiError("challenge-won"));

    expect(await store.assignPlayer("chris", { target: "b", mode: "add" })).toBe(false);

    expect(store.currentWinnie).toEqual(before);
    expect(toastMessages()).toEqual([
      ["error", "That Challenge is Won: only Open Challenges take Players."],
    ]);
  });

  it("all shows at once and the server's answer says which Challenges have it (#684)", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ], {
      playersOn: true,
      players: [CHRIS, LARS],
      assignments: [
        { challengeId: "a", playerId: "chris" },
      ],
    }));
    const answer = deferred<{ assignments: { challengeId: string; playerId: string }[]; all: string[] }>();
    api.mockReturnValue(answer.promise);

    const put = store.assignPlayer("all", { target: "a", mode: "add" });

    expect(api).toHaveBeenCalledExactlyOnceWith("/api/winnies/w/assign", {
      method: "POST",
      body: { player: "all", target: "a", mode: "add" },
    });
    expect(store.currentWinnie!.assignments).toEqual([]);
    expect(store.challenges.map(c => c.allPlayers)).toEqual([true, false]);

    // Another device put All on b meanwhile
    answer.resolve({
      assignments: [],
      all: ["a", "b"],
    });
    expect(await put).toBe(true);

    expect(store.challenges.map(c => c.allPlayers)).toEqual([true, true]);
  });

  it("all goes back when the server refuses it", async () => {
    const before = winnie([
      challenge("a"),
    ], {
      playersOn: true,
      players: [CHRIS, LARS],
      assignments: [
        { challengeId: "a", playerId: "chris" },
      ],
    });
    const store = storeShowing(structuredClone(before));
    api.mockRejectedValue(apiError("winnie-given-up"));

    expect(await store.assignPlayer("all", { target: "a", mode: "add" })).toBe(false);

    expect(store.currentWinnie).toEqual(before);
  });

  it("a Won ends All on the Challenge at once (#684)", async () => {
    const store = storeShowing(winnie([
      challenge("a", { allPlayers: true }),
      challenge("b", { position: 1, allPlayers: true }),
    ], {
      playersOn: true,
      players: [CHRIS, LARS],
    }));
    api.mockReturnValue(new Promise(() => {}));

    void store.toggleWin("a");

    expect(store.challenges.find(c => c.id === "a")?.allPlayers).toBe(false);
    expect(store.challenges.find(c => c.id === "b")?.allPlayers).toBe(true);
  });

  it("a Won sends the Challenge's Players back to the Bench at once, and nobody else moves", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ], {
      playersOn: true,
      players: [CHRIS, LARS],
      assignments: [
        { challengeId: "a", playerId: "chris" },
        { challengeId: "b", playerId: "lars" },
      ],
    }));
    api.mockReturnValue(new Promise(() => {}));

    void store.toggleWin("a");

    expect(store.currentWinnie!.assignments).toEqual([
      { challengeId: "b", playerId: "lars" },
    ]);
  });

  it("a Won keeps the Challenge's Players on it as its Winners at once, and the server's answer leaves them (#799)", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
      challenge("b", { position: 1 }),
    ], {
      playersOn: true,
      players: [CHRIS, LARS],
      assignments: [
        { challengeId: "a", playerId: "lars" },
        { challengeId: "a", playerId: "chris" },
      ],
    }));
    const answer = deferred<ChallengeRow>();
    api.mockReturnValue(answer.promise);

    const pressed = store.toggleWin("a");

    const winners = [
      {
        challengeId: "a",
        playerId: "lars",
        name: "Lars",
        initials: "L",
        all: false,
      },
      {
        challengeId: "a",
        playerId: "chris",
        name: "Chris",
        initials: "C",
        all: false,
      },
    ];
    expect(store.currentWinnie!.winners).toEqual(winners);
    expect(store.currentWinnie!.assignments).toEqual([]);

    answer.resolve(challenge("a", { status: "won" }));
    await pressed;

    expect(store.currentWinnie!.winners).toEqual(winners);
  });

  it("a Won the server refuses takes its Winners back with its Players (#799)", async () => {
    const before = winnie([
      challenge("a"),
    ], {
      playersOn: true,
      players: [CHRIS, LARS],
      assignments: [
        { challengeId: "a", playerId: "chris" },
      ],
    });
    const store = storeShowing(structuredClone(before));
    api.mockRejectedValue(refused());

    await store.toggleWin("a");

    expect(store.currentWinnie!.winners).toEqual([]);
    expect(store.currentWinnie!.assignments).toEqual(before.assignments);
  });

  it("a Won with All keeps the whole team as its Winners, marked All (#799)", async () => {
    const store = storeShowing(winnie([
      challenge("a", { allPlayers: true }),
    ], {
      playersOn: true,
      players: [CHRIS, LARS],
    }));
    api.mockReturnValue(new Promise(() => {}));

    void store.toggleWin("a");

    expect(store.currentWinnie!.winners).toEqual([
      {
        challengeId: "a",
        playerId: "chris",
        name: "Chris",
        initials: "C",
        all: true,
      },
      {
        challengeId: "a",
        playerId: "lars",
        name: "Lars",
        initials: "L",
        all: true,
      },
    ]);
  });

  it("an un-win forgets the Challenge's Winners at once, by the Win toggle and by the Counter (#799)", async () => {
    const won = (challengeId: string) => ({
      challengeId,
      playerId: "chris",
      name: "Chris",
      initials: "C",
      all: false,
    });
    const store = storeShowing(winnie([
      challenge("a", { status: "won" }),
      challenge("b", {
        position: 1,
        status: "won",
        target: 3,
        count: 3,
      }),
      challenge("c", { position: 2, status: "won" }),
    ], {
      playersOn: true,
      players: [CHRIS],
      winners: [
        won("a"),
        won("b"),
        won("c"),
      ],
    }));
    api.mockReturnValue(new Promise(() => {}));

    void store.toggleWin("a");
    store.replaceChallenge(challenge("b", {
      position: 1,
      status: "active",
      target: 3,
      count: 2,
    }));

    expect(store.currentWinnie!.winners).toEqual([
      won("c"),
    ]);
    // Chris went back on the first, and so stays off the second under the one-Challenge rule (#856)
    expect(store.currentWinnie!.assignments).toEqual([
      { challengeId: "a", playerId: "chris" },
    ]);
  });

  it("an un-win puts its Winners back at once, a Winning All on the row the Counter shows (#856)", async () => {
    const byAll = (playerId: string, name: string) => ({
      challengeId: "b",
      playerId,
      name,
      initials: name[0]!,
      all: true,
    });
    const store = storeShowing(winnie([
      challenge("a", { status: "won" }),
      challenge("b", {
        position: 1,
        status: "won",
        target: 3,
        count: 3,
      }),
      challenge("c", { position: 2 }),
    ], {
      playersOn: true,
      severalAtOnce: true,
      players: [CHRIS, LARS],
      assignments: [
        { challengeId: "c", playerId: "lars" },
      ],
      winners: [
        {
          challengeId: "a",
          playerId: "lars",
          name: "Lars",
          initials: "L",
          all: false,
        },
        byAll("chris", "Chris"),
        byAll("lars", "Lars"),
      ],
    }));
    api.mockReturnValue(new Promise(() => {}));

    void store.toggleWin("a");
    store.replaceChallenge(challenge("b", {
      position: 1,
      status: "active",
      target: 3,
      count: 2,
    }));

    expect(store.currentWinnie!.assignments).toEqual([
      { challengeId: "c", playerId: "lars" },
      { challengeId: "a", playerId: "lars" },
    ]);
    expect(store.currentWinnie!.challenges.find(c => c.id === "b")!.allPlayers).toBe(true);
    expect(store.currentWinnie!.winners).toEqual([]);
  });

  it("an un-win the server refuses takes its Players back off and its Winners back (#856)", async () => {
    const before = winnie([
      challenge("a", { status: "won" }),
    ], {
      playersOn: true,
      players: [CHRIS, LARS],
      winners: [
        {
          challengeId: "a",
          playerId: "chris",
          name: "Chris",
          initials: "C",
          all: false,
        },
      ],
    });
    const store = storeShowing(structuredClone(before));
    api.mockRejectedValue(refused());

    await store.toggleWin("a");

    expect(store.currentWinnie!.assignments).toEqual([]);
    expect(store.currentWinnie!.winners).toEqual(before.winners);
  });

  it("a Target the edit card saves that wins a Challenge played by All shows the whole team as its Winners at once", () => {
    const store = storeShowing(winnie([
      challenge("a", {
        allPlayers: true,
        status: "active",
        target: 3,
        count: 2,
      }),
    ], {
      playersOn: true,
      players: [CHRIS, LARS],
    }));

    // The server ended All on the Challenge before it answered
    store.replaceChallenge(challenge("a", {
      allPlayers: false,
      status: "won",
      target: 2,
      count: 2,
    }));

    expect(store.currentWinnie!.winners).toEqual([
      {
        challengeId: "a",
        playerId: "chris",
        name: "Chris",
        initials: "C",
        all: true,
      },
      {
        challengeId: "a",
        playerId: "lars",
        name: "Lars",
        initials: "L",
        all: true,
      },
    ]);
    expect(store.challenges.find(c => c.id === "a")?.allPlayers).toBe(false);
  });

  it("switching Players on loads the Winnie again, whose read carries its Winners once more (#799)", async () => {
    const store = storeShowing(winnie([
      challenge("a", { status: "won" }),
    ], {
      players: [CHRIS],
    }));
    api.mockResolvedValue(winnie([], { playersOn: true }));
    const winners = [
      {
        challengeId: "a",
        playerId: "chris",
        name: "Chris",
        initials: "C",
        all: false,
      },
    ];
    reload.mockResolvedValue(winnie([
      challenge("a", { status: "won" }),
    ], {
      playersOn: true,
      players: [CHRIS],
      winners,
    }));

    expect(await store.saveWinnieSettings({ playersOn: true })).toBe(true);

    await vi.waitFor(() => expect(store.currentWinnie!.winners).toEqual(winners));
    expect(reload).toHaveBeenCalledExactlyOnceWith("/api/winnies/w");
  });

  it("a removed Player leaves the Challenge they were on at once", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
    ], {
      playersOn: true,
      players: [CHRIS, LARS],
      assignments: [
        { challengeId: "a", playerId: "chris" },
      ],
    }));
    api.mockReturnValue(new Promise(() => {}));

    void store.removePlayer("chris");

    expect(store.currentWinnie!.assignments).toEqual([]);
  });

  it("a change of Players another device made shows without a highlight", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
    ], {
      playersOn: true,
      players: [CHRIS],
    }));
    const elsewhere = winnie([
      challenge("a"),
    ], {
      playersOn: true,
      players: [CHRIS, LARS],
      assignments: [
        { challengeId: "a", playerId: "lars" },
      ],
    });
    serverHolds(elsewhere);

    await store.poll();

    expect(store.currentWinnie).toEqual(elsewhere);
    expect(store.changedElsewhere).toBeNull();
  });
});

// The Reset (#735, spec #698): the confirmed Loss that takes a Gauntlet's last Life shows at once as the next Run, and
// the store keeps the Reset for the note under the card until it is dismissed; another device's Reset comes with a poll.
describe("a Reset", () => {
  /**
   * A Gauntlet in Run 4 on its last Life: Celeste lost three, Cuphead is Won.
   * @param fields what differs
   * @returns the Gauntlet
   */
  function lastLife(fields: Partial<WinnieWithChallenges> = {}) {
    return winnie([
      challenge("celeste", {
        game: "Celeste",
        status: "active",
        accumulatedSeconds: 50,
        runLosses: 3,
        losses: 5,
      }),
      challenge("cuphead", {
        game: "Cuphead",
        position: 1,
        status: "won",
        accumulatedSeconds: 30,
      }),
    ], {
      gameMode: "gauntlet",
      lives: 4,
      runNumber: 4,
      runPlayed: true,
      totalRunningSince: TEN_SECONDS_AGO,
      ...fields,
    });
  }

  /**
   * The Gauntlet as the server holds it after the Reset of Run 4.
   * @returns the Gauntlet in Run 5
   */
  function afterReset() {
    return winnie([
      challenge("celeste", {
        game: "Celeste",
        status: "active",
        accumulatedSeconds: 50,
        runStartSeconds: 50,
        losses: 6,
      }),
      challenge("cuphead", {
        game: "Cuphead",
        position: 1,
        status: "active",
        accumulatedSeconds: 30,
        runStartSeconds: 30,
      }),
    ], {
      gameMode: "gauntlet",
      lives: 4,
      runNumber: 5,
      runStartSeconds: 110,
      totalRunningSince: TEN_SECONDS_AGO,
    });
  }

  it("shows the next Run before the server answers, sends the confirmation and keeps the Reset for its note", async () => {
    const store = storeShowing(lastLife());
    const answer = deferred<unknown>();
    api.mockReturnValue(answer.promise);
    reload.mockReturnValue(deferred<never>().promise);

    const confirming = store.confirmReset("celeste");

    expect(store.currentWinnie).toMatchObject({ runNumber: 5, runPlayed: false });
    expect(store.currentWinnie?.challenges.map(c => [c.status, c.runLosses, c.losses])).toEqual([
      ["active", 0, 6],
      ["active", 0, 0],
    ]);
    expect(store.lastReset).toMatchObject({ winnieId: "w", endedRun: 4, game: "Celeste" });
    await Promise.resolve();
    expect(api).toHaveBeenCalledExactlyOnceWith("/api/challenges/celeste/loss", {
      method: "POST",
      body: { confirmReset: true },
    });

    answer.resolve({
      ...afterReset().challenges[0],
      endedRun: 4,
      winnie: afterReset(),
      serverNow: NOW_ISO,
    });

    expect(await confirming).toBe(true);
    expect(store.currentWinnie).toMatchObject({ runNumber: 5, runStartSeconds: 110 });
    expect(store.lastReset).not.toBeNull();
  });

  it("that the server refuses goes back, and its note with it", async () => {
    const before = lastLife();
    const store = storeShowing(structuredClone(before));
    api.mockRejectedValue(apiError("reset-not-due"));
    reload.mockReturnValue(deferred<never>().promise);

    expect(await store.confirmReset("celeste")).toBe(false);

    expect(store.currentWinnie).toEqual(before);
    expect(store.lastReset).toBeNull();
    expect(toastMessages()).toEqual([
      ["error", "This Loss doesn’t end the Run any more, so nothing was counted. Try it again."],
    ]);
  });

  it("keeps its note until it is dismissed, or another Winnie is shown", async () => {
    const store = storeShowing(lastLife());
    api.mockResolvedValue({
      ...afterReset().challenges[0],
      endedRun: 4,
      winnie: afterReset(),
      serverNow: NOW_ISO,
    });
    reload.mockReturnValue(deferred<never>().promise);
    await store.confirmReset("celeste");

    store.dismissReset();
    expect(store.lastReset).toBeNull();

    api.mockResolvedValue({
      ...afterReset().challenges[0],
      endedRun: 4,
      winnie: afterReset(),
      serverNow: NOW_ISO,
    });
    store.currentWinnie = lastLife();
    await store.confirmReset("celeste");
    serverHolds(winnie([], { id: "v", name: "Other run" }), afterReset());
    await store.selectWinnie("v");
    expect(store.lastReset).toBeNull();
  });

  it("left before a load brings its note back while the next Run is unplayed (#736)", () => {
    const lastReset = { endedRun: 4, game: "Celeste" };
    const store = storeShowing({
      ...afterReset(),
      lastReset,
    });
    expect(store.lastReset).toMatchObject({
      winnieId: "w",
      endedRun: 4,
      game: "Celeste",
      restored: true,
    });
  });

  it("left before a load stays gone once the next Run is played", () => {
    const store = storeShowing({
      ...afterReset(),
      runPlayed: true,
      lastReset: { endedRun: 4, game: "Celeste" },
    });
    expect(store.lastReset).toBeNull();
  });

  it("made on another device comes with a poll: its note names the Challenge that took the last Life, and no row gets a chip", async () => {
    const store = storeShowing(lastLife());
    serverHolds(afterReset());

    await store.poll();

    expect(store.currentWinnie?.runNumber).toBe(5);
    expect(store.lastReset).toMatchObject({ winnieId: "w", endedRun: 4, game: "Celeste" });
    expect(store.changedElsewhere?.rows ?? []).toEqual([]);
  });

  it("celebrates a Gauntlet made Complete elsewhere once in each Run", async () => {
    const at = "2026-10-03T18:09:00.000Z";
    const store = storeShowing(winnie([
      challenge("a"),
    ], {
      gameMode: "gauntlet",
      runNumber: 2,
      celebratedRun: 1,
      firstCompletedAt: at,
    }));
    serverHolds(winnie([
      challenge("a", { status: "won" }),
    ], {
      gameMode: "gauntlet",
      runNumber: 2,
      celebratedRun: 2,
      firstCompletedAt: at,
    }));

    await store.poll();

    expect(store.firstCompletions).toBe(1);
  });
});

describe("a Gauntlet's Run played (#739)", () => {
  it("is marked at once by a Won, a Loss and a Challenge Timer start, and never in a Standard Winnie", async () => {
    for (const play of [
      (store: ReturnType<typeof useWinnieStore>) => store.toggleWin("a"),
      (store: ReturnType<typeof useWinnieStore>) => store.recordLoss("a"),
      (store: ReturnType<typeof useWinnieStore>) => store.toggleChallengeTimer("a"),
    ]) {
      setActivePinia(createPinia());
      api.mockReturnValue(new Promise(() => {}));
      const gauntlet = storeShowing(winnie([
        challenge("a"),
      ], { gameMode: "gauntlet", lives: 3 }));
      void play(gauntlet);
      expect(gauntlet.currentWinnie?.runPlayed).toBe(true);

      setActivePinia(createPinia());
      const standard = storeShowing(winnie([
        challenge("a"),
      ], { trackLosses: true }));
      void play(standard);
      expect(standard.currentWinnie?.runPlayed).toBe(false);
    }
  });

  it("is marked by an answer that wins a Challenge, as a Target saved in the edit card, and never in a Standard Winnie", () => {
    for (const gameMode of ["gauntlet", "standard"] as const) {
      setActivePinia(createPinia());
      const store = storeShowing(winnie([
        challenge("a", { count: 3, target: 5 }),
      ], { gameMode }));

      store.replaceChallenge(challenge("a", { count: 3, target: 3, status: "won" }));

      expect(store.currentWinnie?.runPlayed).toBe(gameMode === "gauntlet");
    }
  });

  it("is not marked by an answer that leaves a Won Challenge Won, as a Pin's", () => {
    const store = storeShowing(winnie([
      challenge("a", { status: "won" }),
    ], { gameMode: "gauntlet" }));

    store.replaceChallenge(challenge("a", { status: "won", pinned: true }));

    expect(store.currentWinnie?.runPlayed).toBe(false);
  });

  it("goes back with a refused Won", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
    ], { gameMode: "gauntlet", inOrder: true }));
    api.mockRejectedValue(apiError("out-of-order"));

    await store.toggleWin("a");

    expect(store.currentWinnie?.runPlayed).toBe(false);
    expect(store.currentWinnie?.challenges[0]?.status).toBe("todo");
  });
});

describe("the Owner's read of a Standard Winnie (spec #698)", () => {
  it("carries only its Game Mode, and the Workspace shows it with the Gauntlet's settings and Run at their start", async () => {
    const { lives: _lives, livesPerChallenge: _perChallenge, inOrder: _inOrder, runNumber: _run, runStartSeconds: _start, runPlayed: _played, celebratedRun: _celebrated, challenges, ...read } = winnie([
      challenge("a", { accumulatedSeconds: 90 }),
    ]);
    reload.mockResolvedValue({
      ...read,
      challenges: challenges.map(({ runLosses: _losses, runStartSeconds: _runStart, ...row }) => row),
    });
    const store = useWinnieStore();

    await store.selectWinnie("w");

    expect(store.currentWinnie).toMatchObject({
      gameMode: "standard",
      lives: 1,
      livesPerChallenge: false,
      inOrder: false,
      runNumber: 1,
      runStartSeconds: 0,
      runPlayed: false,
      celebratedRun: null,
    });
    expect(store.currentWinnie?.challenges[0]).toMatchObject({ accumulatedSeconds: 90, runLosses: 0, runStartSeconds: 0 });
  });
});
