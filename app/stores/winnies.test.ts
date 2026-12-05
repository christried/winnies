import type { ChallengeRow, WinnieWithChallenges } from "./winnies";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { deferred } from "../../tests/support/deferred";
import { fakeFetchError } from "../../tests/support/fetch-error";
import { useToast } from "../composables/use-toast";
import { useWinnieStore } from "./winnies";

// The Winnies store's optimistic writes (spec #517): Won and un-win (#521) and the one operation they go through. The
// store is the app's own; the test swaps what reaches outside it: the requests, the selection cookie and the clock.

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
    spec: "",
    status: "todo",
    pinned: false,
    position: 0,
    target: 0,
    count: 0,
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
    shareSlug: "slug",
    playersOn: false,
    totalAccumulatedSeconds: 100,
    totalRunningSince: null,
    firstCompletedAt: null,
    createdAt: MADE,
    updatedAt: MADE,
    challenges,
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
  return store;
}

const toastMessages = () => useToast().toasts.value.map(toast => [toast.kind, toast.message]);
function refused() {
  return fakeFetchError({
    response: { status: 500 },
    data: { message: "The challenge could not be updated." },
  });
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
      ["error", "The challenge could not be updated."],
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
    expect(store.writing).toBe(true);
    expect(reload).not.toHaveBeenCalled();

    answer.resolve({
      ...challenge("b", { status: "won", accumulatedSeconds: 11, position: 1 }),
      firstCompletedAt: MADE,
      firstCompletedNow: true,
    } as ChallengeRow);
    await pressed;

    expect(store.firstCompletions).toBe(1);
    expect(store.writing).toBe(false);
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
      ["error", "The challenge could not be updated."],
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
      ["error", "The challenge could not be updated."],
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
      ["error", "The challenge could not be updated."],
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
      data: { message: "Something went wrong. Please try again." },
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

describe("optimistic", () => {
  it("shows a change of the Winnie itself in the list of Winnies too, and takes it back from both", async () => {
    const store = storeShowing(winnie([]));
    const answer = deferred<void>();

    const written = store.optimistic({
      apply: (shown) => {
        shown.name = "Renamed";
      },
      request: () => answer.promise,
    });

    expect(store.currentWinnie?.name).toBe("Renamed");
    expect(store.winnies[0]?.name).toBe("Renamed");

    answer.reject(refused());

    expect(await written).toBe(false);
    expect(store.currentWinnie?.name).toBe("Souls run");
    expect(store.winnies[0]?.name).toBe("Souls run");
    expect(toastMessages()).toHaveLength(1);
  });

  it("leaves the failure to the caller that asks for it, with no toast", async () => {
    const store = storeShowing(winnie([]));
    const failed = vi.fn();
    const error = refused();

    await store.optimistic({
      apply: () => {},
      request: () => Promise.reject(error),
      failed,
    });

    expect(failed).toHaveBeenCalledExactlyOnceWith(error);
    expect(toastMessages()).toEqual([]);
  });

  it("says whether the server took the change, and hands its answer to commit", async () => {
    const store = storeShowing(winnie([
      challenge("a"),
    ]));
    const commit = vi.fn();

    const taken = await store.optimistic({
      apply: (shown) => {
        shown.challenges[0]!.pinned = true;
      },
      request: () => Promise.resolve("answer"),
      commit,
    });

    expect(taken).toBe(true);
    expect(commit).toHaveBeenCalledExactlyOnceWith("answer");
    expect(store.challenges[0]?.pinned).toBe(true);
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
    expect(store.writing).toBe(true);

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
      ["error", "The challenge could not be updated."],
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
