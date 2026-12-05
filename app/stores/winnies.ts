import type { Serialize, Simplify } from "nitropack/types";
import type { CompletionResult } from "~~/server/db/queries/completion";
import type { SelectChallenge, SelectWinnie } from "~~/server/db/schema";
import type { EditFocus } from "~/utils/edit-challenge-form";
import type { OptimisticWrite } from "~/utils/optimistic-write";
import { optimisticWrite } from "~/utils/optimistic-write";
import { predictDelete, predictWin } from "~/utils/win-prediction";
import { renameOutcome } from "~/utils/winnie-name";

/** A Winnie as it arrives as JSON, so its timestamps are ISO strings. */
export type WinnieRow = Simplify<Serialize<SelectWinnie>>;
/** A Challenge as it arrives as JSON, so its timestamps are ISO strings. */
export type ChallengeRow = Simplify<Serialize<SelectChallenge>>;

/** What a write that can complete a Winnie says about its first completed at, as it arrives as JSON. */
export type CompletionAnswer = Simplify<Serialize<CompletionResult>>;

/** Where the load of the Owner's Winnies stands: not yet tried, arrived, or failed (#402). */
export type WinniesLoadState = "unloaded" | "loaded" | "failed";

export interface WinnieWithChallenges extends WinnieRow {
  challenges: ChallengeRow[];
}

/**
 * One optimistic write on the Winnie that is shown (spec #517), as the store's `optimistic` takes it: `apply` makes the
 * change in place, `request` sends it, `commit` takes the server's answer. `failed` replaces the API error toast for a
 * caller that says it its own way.
 */
export type WinnieWrite<Answer> = Omit<OptimisticWrite<WinnieWithChallenges, Answer>, "failed">
  & Partial<Pick<OptimisticWrite<WinnieWithChallenges, Answer>, "failed">>;

export const useWinnieStore = defineStore("winnies", () => {
  const winnies = ref<WinnieRow[]>([]);
  const currentWinnie = ref<WinnieWithChallenges | null>(null);
  // A selection cookie nobody can read counts as none: Nuxt's own decode would throw and fail every page (#402).
  const currentWinnieId = useCookie<string | null>("winnies:current-id", {
    default: () => null,
    decode: currentWinnieIdOf,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });

  const pending = ref(false);
  /** A Winnie switch runs, its exit included: from the pick until the picked Winnie is shown or the load failed. */
  const switching = ref(false);

  /**
   * Where the load of the Owner's Winnies stands (#402): `unloaded` before `init`, `loaded` once the list (and the
   * selected Winnie) arrived, `failed` when it did not. Only `loaded` with an empty list means "no Winnies".
   */
  const loadState = ref<WinniesLoadState>("unloaded");

  // Whether the summary's rename is open: the name's click and the menu's Rename both open it.
  const renaming = ref(false);
  /** The rename's message: a refused name or a failed save. */
  const renameError = ref<string>();
  /** The text a failed rename reopens with, so the Owner can fix it or try again (#523). */
  const renameDraft = ref<string>();

  // A rename that closes, by a save, Esc or a blur, forgets the last one's text and message.
  watch(renaming, (open) => {
    if (open)
      return;
    renameError.value = undefined;
    renameDraft.value = undefined;
  });

  const challenges = computed(() => sortChallenges(currentWinnie.value?.challenges ?? []));

  // The one open edit card (#419): which Challenge, and which field took the focus on opening (Add counter's is Target).
  // Opening another closes this one, and its unsaved draft goes with it, as Cancel does.
  const editingChallengeId = ref<string | null>(null);
  const editingFocus = ref<EditFocus>("game");

  const totalCount = computed(() => challenges.value.length);
  const wonCount = computed(() => challenges.value.filter(c => c.status === "won").length);
  const runningCount = computed(() => challenges.value.filter(c => c.runningSince !== null).length);

  const isComplete = computed(() => isWinnieComplete(challenges.value));

  /** How often a response to this Owner's own action set a Winnie's first completed at: each one is celebrated. */
  const firstCompletions = ref(0);

  const request = useRequestFetch();

  // WINNIE LEVEL ACTIONS

  /**
   * Fills the store for the signed-in user.
   * Selects the Winnie the address names if it is one of the Owner's (#490), else the last used (cookie) Winnie if
   * available, otherwise the first in the list, otherwise null so the picker button does not render. A failed first load
   * sets `loadState` to `failed` and changes nothing else; a failed reload after a load changes nothing at all.
   * @param wanted the Winnie the Workspace's address names: an unknown or another Owner's id selects as without it
   */
  async function init(wanted?: string) {
    try {
      const loaded = await request<WinnieRow[]>("/api/winnies");
      const pick = [wanted, currentWinnieId.value].find(id => id && loaded.some(w => w.id === id)) ?? loaded[0]?.id;

      if (pick)
        currentWinnie.value = await request<WinnieWithChallenges>(`/api/winnies/${pick}`);
      else
        currentWinnie.value = null;

      winnies.value = loaded;
      currentWinnieId.value = pick ?? null;
      loadState.value = "loaded";
    }
    catch {
      // Not "no Winnies" (#185): the selection cookie stays, so Try again lands on the same Winnie. A reload of a
      // Workspace that is showing (back online, #401) keeps it: the offline banner already says why it is stale.
      if (loadState.value !== "loaded")
        loadState.value = "failed";
    }
  }

  /**
   * Adds a Winnie the server has just created and makes it the active one.
   * @param created The row returned by POST /api/winnies, not the values that were typed.
   */
  function addWinnie(created: WinnieRow) {
    winnies.value.unshift(created);
    currentWinnie.value = { ...created, challenges: [] };
    currentWinnieId.value = created.id;
  }

  /**
   * Adds the copy Duplicate Winnie made (#413) and makes it the active one, with its Challenges as the server sent them.
   * @param copy The answer of POST /api/winnies/:id/duplicate.
   */
  function addDuplicate(copy: WinnieWithChallenges) {
    const { challenges: _challenges, ...row } = copy;
    winnies.value.unshift(row);
    currentWinnie.value = copy;
    currentWinnieId.value = copy.id;
  }

  /**
   * Loads one Winnie with its challenges and makes it the active one.
   * @param id The Winnie to load.
   * @param options How the load shows.
   * @param options.silent If not silent (default), sets `pending`, which shows the skeleton once it lasts 200 ms (#428).
   * @param options.moment What plays before the content may change (R26's exit): the swap waits for it and the server.
   */
  async function selectWinnie(id: string, { silent = false, moment }: { silent?: boolean; moment?: () => Promise<unknown> } = { }) {
    const loading = request<WinnieWithChallenges>(`/api/winnies/${id}`);
    // Awaited below, after the moment: a failure meanwhile is not an unhandled one.
    loading.catch(() => {});
    if (!silent)
      switching.value = true;

    try {
      // The 200 ms of the skeleton count from the end of the exit, as in the handoff's prototype (WW 819-821).
      await moment?.();

      if (!silent) {
        pending.value = true;
      }

      currentWinnie.value = await loading;
      currentWinnieId.value = id;
    }
    finally {
      if (!silent) {
        pending.value = false;
        switching.value = false;
      }
    }
  }

  /**
   * Removes a Winnie the server has deleted and falls back to whatever remains.
   * @param deletedWinnieId The Winnie that no longer exists.
   */
  async function removeWinnie(deletedWinnieId: string) {
    winnies.value = winnies.value.filter(winnie => winnie.id !== deletedWinnieId);

    if (currentWinnie.value?.id !== deletedWinnieId)
      return;

    currentWinnie.value = null;
    currentWinnieId.value = null;

    if (winnies.value.length)
      await selectWinnie(winnies.value[0]!.id);
  }

  /** Replaces one Winnie with the server's version of it. */
  function replaceWinnie(updatedWinnie: WinnieRow) {
    const index = winnies.value.findIndex(w => w.id === updatedWinnie.id);

    if (index !== -1)
      winnies.value[index] = updatedWinnie;

    if (currentWinnie.value?.id === updatedWinnie.id)
      Object.assign(currentWinnie.value, updatedWinnie);
  }

  /** Opens the summary's rename. */
  function startRename() {
    renaming.value = true;
  }

  /** Closes the summary's rename. */
  function stopRename() {
    renaming.value = false;
  }

  /**
   * Takes the rename's text (#523): an empty or unchanged name closes it silently, one past the limit is refused in
   * place and never shown, and a new one shows at once in the Winnie, the picker and the tab title, with the rename
   * closed. If the server refuses it or cannot be reached, the old name returns and the rename opens again with the
   * typed text and the message; a Winnie the Owner has left meanwhile gets the toast instead.
   * @param draft what the rename asked to save
   */
  async function rename(draft: string) {
    const winnie = currentWinnie.value;
    if (!winnie)
      return;
    const outcome = renameOutcome(draft, winnie.name);
    if (outcome.action === "cancel") {
      renaming.value = false;
      return;
    }
    if (outcome.action === "refuse") {
      renameError.value = outcome.message;
      return;
    }

    const id = winnie.id;
    renaming.value = false;
    await optimistic({
      apply: (shown) => {
        shown.name = outcome.name;
      },
      // The answer's type is spelled out: inferred through `optimistic`, the route's type is too deep for the compiler.
      request: () => $fetch<WinnieRow>(`/api/winnies/${id}`, {
        method: "PATCH",
        body: { name: outcome.name },
      }),
      commit: replaceWinnie,
      failed: (error) => {
        if (currentWinnie.value?.id !== id) {
          toastApiError(error);
          return;
        }
        renaming.value = true;
        renameDraft.value = draft;
        renameError.value = apiErrorMessage(error);
      },
    });
  }

  /**
   * Opens a Challenge's edit card, closing any other one without saving it.
   * @param challengeId the Challenge to edit
   * @param focus the field that takes the focus: Game, or Target for Add counter
   */
  function startEdit(challengeId: string, focus: EditFocus = "game") {
    editingChallengeId.value = challengeId;
    editingFocus.value = focus;
  }

  /** Closes the open edit card; what it held and did not save is gone. */
  function stopEdit() {
    editingChallengeId.value = null;
  }

  // WINNIE TIMER ACTIONS

  let currentRefreshCall: Promise<void> | null = null;
  /** Reloads the active Winnie, integrating successive calls into one request. */
  function refreshCurrentWinnie() {
    if (!currentWinnieId.value)
      return Promise.resolve();

    // Nullish Coalescing Assignment (cool)
    currentRefreshCall ??= selectWinnie(currentWinnieId.value, { silent: true })
      .finally(() => (currentRefreshCall = null));

    return currentRefreshCall;
  }

  const timerInFlight = ref(false);

  /** Starts or stops the total timer optimistically, then syncs after server feedback. */
  async function toggleTotalTimer() {
    const winnie = currentWinnie.value;

    if (!winnie || timerInFlight.value)
      return;

    const clock = useServerClock();
    const fallbackSnapshot = {
      totalRunningSince: winnie.totalRunningSince,
      challenges: winnie.challenges.map(c => ({ ...c })),
    };

    const startingTimer = winnie.totalRunningSince === null;

    if (startingTimer) {
      winnie.totalRunningSince = new Date(clock.now()).toISOString();
    }
    // stopping the Timer
    else {
      const now = clock.now();

      winnie.totalAccumulatedSeconds = elapsedSeconds(
        { accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince },
        now,
      );
      winnie.totalRunningSince = null;

      // stop all Challenge timers as well
      for (const challenge of winnie.challenges) {
        challenge.accumulatedSeconds = elapsedSeconds(challenge, now);
        challenge.runningSince = null;
      }
    }

    timerInFlight.value = true;

    try {
      const updatedWinnieData = await $fetch(`/api/winnies/${winnie.id}/timer`, {
        method: "POST",
        body: {
          action: startingTimer ? "start" : "stop",
        },
      });

      if (updatedWinnieData.winnie)
        resyncWinnie(updatedWinnieData.winnie);

      clock.sync(new Date(updatedWinnieData.serverNow).getTime());
    }
    catch (error) {
      Object.assign(winnie, fallbackSnapshot);
      toastApiError(error);
    }
    finally {
      timerInFlight.value = false;
    }
  }

  /**
   * Takes the server Winnie after changes on several rows.
   * @param updated The Winnie with its challenges, as the timer routes return it.
   */
  function resyncWinnie(updated: WinnieWithChallenges) {
    const { challenges, ...row } = updated;

    currentWinnie.value = updated;
    replaceWinnie(row);
  }

  // CHALLENGE LEVEL ACTIONS

  /**
   * Adds a challenge the server has just created to the current Winnie.
   * @param created The row returned by POST /api/winnies/:id/challenges.
   */
  function addChallenge(created: ChallengeRow) {
    currentWinnie.value?.challenges.push(created);
  }

  /**
   * Takes what a completing write answered about the current Winnie's first completed at.
   * @param answer The answer of a win, a Counter change or a delete.
   */
  function applyCompletion(answer: CompletionAnswer) {
    const winnie = currentWinnie.value;

    // The current Winnie and its entry in the list are two objects
    for (const row of [
      winnie,
      winnies.value.find(w => w.id === winnie?.id),
    ]) {
      if (row)
        row.firstCompletedAt = answer.firstCompletedAt;
    }

    if (answer.firstCompletedNow)
      firstCompletions.value += 1;
  }

  /**
   * Replaces one challenge with the server version of it.
   * @param updatedChallenge The row a write returned; a write that won it also says what that did to the Winnie.
   */
  function replaceChallenge(updatedChallenge: ChallengeRow & Partial<CompletionAnswer>) {
    const { firstCompletedAt, firstCompletedNow, ...row } = updatedChallenge;
    const challengeList = currentWinnie.value?.challenges;
    const index = challengeList?.findIndex(challenge => challenge.id === row.id) ?? -1;

    if (challengeList && index !== -1)
      challengeList[index] = row;

    if (firstCompletedAt !== undefined && firstCompletedNow !== undefined)
      applyCompletion({ firstCompletedAt, firstCompletedNow });
  }

  /** Inserts a server-duplicated challenge */
  function insertDuplicateChallenge(created: ChallengeRow) {
    const challengeList = currentWinnie.value?.challenges;

    if (!challengeList)
      return;

    // Drop in same slot as done on server
    for (const challenge of challengeList) {
      if (challenge.position >= created.position)
        challenge.position += 1;
    }

    challengeList.push(created);
  }

  /** Applies a reordering to the store. */
  function applyChallengeOrder(ids: string[]) {
    const challengeList = currentWinnie.value?.challenges;

    if (!challengeList)
      return;

    const indexById = new Map(ids.map((id, index) => [id, index]));

    for (const challenge of challengeList) {
      const nextPosition = indexById.get(challenge.id);

      if (nextPosition !== undefined)
        challenge.position = nextPosition;
    }
  }

  // OPTIMISTIC WRITES (spec #517)

  const writesInFlight = ref(0);
  /** An optimistic write waits for its answer: what the Winnie shows is a prediction until then. */
  const writing = computed(() => writesInFlight.value > 0);

  /**
   * The one way to write optimistically (spec #517). The change shows at once: `apply` makes it on the current Winnie, in
   * place, and a change of the Winnie's own fields (its name, its Total Timer) shows in the list of Winnies too. Then the
   * request goes out. The server's answer goes to `commit`. If the server refuses or cannot be reached, exactly what
   * `apply` touched goes back to what it showed (changed fields, and a removed Challenge at its place) and the API error
   * toast shows, or `failed` runs in its place. Nothing is queued and nothing is retried.
   *
   * A write that makes the Winnie Complete predicts the stopped timers; once the server took it, the Winnie is reloaded
   * for the server's own. The first completion is never predicted: it comes from the answer (`applyCompletion`).
   * @param write the change, its request, and what follows the answer
   * @returns whether the server took the change
   */
  async function optimistic<Answer>(write: WinnieWrite<Answer>): Promise<boolean> {
    const id = currentWinnie.value?.id;
    const listed = winnies.value.find(w => w.id === id);
    const listedBefore = listed && { ...listed };
    const wasComplete = isComplete.value;

    /** The current Winnie's own fields are the list's entry too: the two are two objects. */
    const showInList = () => {
      const winnie = currentWinnie.value;
      if (!listed || !winnie || winnie.id !== id)
        return;
      const { challenges: _challenges, ...row } = winnie;
      Object.assign(listed, row);
    };

    writesInFlight.value += 1;
    let taken = false;
    try {
      taken = await optimisticWrite(() => currentWinnie.value, {
        ...write,
        apply: (winnie) => {
          write.apply(winnie);
          showInList();
        },
        failed: (error) => {
          // A Winnie the Owner has left meanwhile is not restored; its entry in the list is.
          if (listed && listedBefore && currentWinnie.value?.id !== id)
            Object.assign(listed, listedBefore);
          showInList();
          (write.failed ?? toastApiError)(error);
        },
      });
    }
    finally {
      writesInFlight.value -= 1;
    }

    // Completing stops every timer on the server: its times replace the predicted ones.
    if (taken && !wasComplete && isComplete.value && currentWinnie.value?.id === id)
      void refreshCurrentWinnie().catch(() => {});

    return taken;
  }

  /** Ids of Challenges whose Won or un-win request is in flight: a second press does nothing until the first landed. */
  const winRequestsInFlight = new Set<string>();

  /**
   * Wins or un-wins a Challenge. The row changes at once (#521, which reverses #420's wait for the server): a Won stops
   * its timer, a Won that makes the Winnie Complete stops every timer, and an un-win puts a Counter at its Target one
   * below. The server's answer replaces the row, and only it says that the Winnie was completed for the first time.
   * @param challengeId The Challenge to win or un-win.
   * @param moment What a press that counts starts before the row changes (C01 on a Won, and the row's hold in its Group).
   */
  async function toggleWin(challengeId: string, moment?: () => void) {
    const challenge = currentWinnie.value?.challenges.find(c => c.id === challengeId);

    if (!challenge || winRequestsInFlight.has(challengeId))
      return;

    const won = challenge.status !== "won";
    winRequestsInFlight.add(challengeId);

    try {
      moment?.();
      await optimistic({
        apply: winnie => predictWin(winnie, challengeId, won, useServerClock().now()),
        // The answer's type is spelled out: inferred through `optimistic`, the route's type is too deep for the compiler.
        request: () => $fetch<ChallengeRow & Partial<CompletionAnswer>>(`/api/challenges/${challengeId}`, {
          method: "PATCH",
          // The server decides whether an un-won Challenge is active or not started, as `predictWin` did
          body: {
            status: won
              ? "won"
              : "active",
          },
        }),
        commit: replaceChallenge,
      });
    }
    finally {
      winRequestsInFlight.delete(challengeId);
    }
  }

  /**
   * Pins or unpins a Challenge (#522): the row moves to its new Group at once, and the server's answer replaces it.
   * @param challengeId The Challenge to pin or unpin.
   * @param pinned Whether it is to be Pinned.
   * @returns whether the server took the change
   */
  function pinChallenge(challengeId: string, pinned: boolean) {
    return optimistic({
      apply: (winnie) => {
        const challenge = winnie.challenges.find(c => c.id === challengeId);
        if (challenge)
          challenge.pinned = pinned;
      },
      request: () => $fetch<ChallengeRow>(`/api/challenges/${challengeId}`, {
        method: "PATCH",
        body: { pinned },
      }),
      commit: replaceChallenge,
    });
  }

  /**
   * Takes a Challenge's Counter away (#522), at once and as the server does: a Won Challenge is Open again. The server's
   * answer replaces the row.
   * @param challengeId The Challenge whose Counter goes.
   * @returns whether the server took the change
   */
  function removeCounter(challengeId: string) {
    return optimistic({
      apply: (winnie) => {
        const challenge = winnie.challenges.find(c => c.id === challengeId);
        if (challenge)
          Object.assign(challenge, retargetedChallenge(challenge, 0));
      },
      request: () => $fetch<ChallengeRow>(`/api/challenges/${challengeId}/counter`, {
        method: "PATCH",
        body: { op: "target", target: null },
      }),
      commit: replaceChallenge,
    });
  }

  /**
   * Stops a Challenge Timer and sets it to zero (#522): the row shows 0:00 and reads as never started at once, with the
   * "Timer reset" toast. A failure brings the time and the running state back, and the error toast takes that toast's
   * place.
   * @param challengeId The Challenge whose timer is reset.
   * @returns whether the server took the change
   */
  function resetChallengeTimer(challengeId: string) {
    const toast = useToast();
    let shownToast: string | undefined;

    return optimistic({
      apply: (winnie) => {
        const challenge = winnie.challenges.find(c => c.id === challengeId);
        if (!challenge)
          return;
        challenge.accumulatedSeconds = 0;
        challenge.runningSince = null;
        shownToast = toast.success("Timer reset");
      },
      request: () => $fetch<{ changed: boolean; serverNow: string }>(`/api/challenges/${challengeId}/timer`, {
        method: "POST",
        body: { action: "reset" },
      }),
      commit: answer => useServerClock().sync(new Date(answer.serverNow).getTime()),
      failed: (error) => {
        if (shownToast)
          toast.dismiss(shownToast);
        toastApiError(error);
      },
    });
  }

  /**
   * Deletes a Challenge (#524). The row is gone at once, and a delete that leaves every other Challenge Won stops every
   * timer, as the server does. A refused delete puts the Challenge back at its place, as it was, with the toast. Only the
   * server's answer says that the delete completed the Winnie for the first time.
   * @param challengeId The Challenge to delete.
   * @returns whether the server deleted it
   */
  function deleteChallenge(challengeId: string): Promise<boolean> {
    return optimistic({
      apply: winnie => predictDelete(winnie, challengeId, useServerClock().now()),
      // Spelled out, as for a Won: inferred through `optimistic`, the route's type is too deep for the compiler.
      request: () => $fetch<{ id: string } & CompletionAnswer>(`/api/challenges/${challengeId}`, { method: "DELETE" }),
      commit: applyCompletion,
    });
  }

  // CHALLENGE TIMER ACTIONS

  /** Ids of Challenges whose timer start or stop request is in flight, so it cannot be sent twice by accident */
  const timerRequestsInFlight = ref(new Set<string>());

  /** Starts or stops one challenge, starting the total too when needed. */
  async function toggleChallengeTimer(challengeId: string) {
    const winnie = currentWinnie.value;
    const challenge = winnie?.challenges.find(c => c.id === challengeId);

    if (!winnie || !challenge || challenge.status === "won" || isComplete.value
      || timerRequestsInFlight.value.has(challengeId)) {
      return;
    }

    const clock = useServerClock();
    const fallbackSnapshot = {
      challenge: { ...challenge },
      totalRunningSince: winnie.totalRunningSince,
    };

    const starting = challenge.runningSince === null;

    if (starting) {
      const optimisticNow = new Date(clock.now()).toISOString();
      challenge.runningSince = optimisticNow;
      challenge.status = "active";

      winnie.totalRunningSince ??= optimisticNow;
    }
    else {
      challenge.accumulatedSeconds = elapsedSeconds(challenge, clock.now());
      challenge.runningSince = null;
    }

    timerRequestsInFlight.value.add(challengeId);

    try {
      const updatedWinnieData = await $fetch(`/api/challenges/${challengeId}/timer`, {
        method: "POST",
        body: {
          action: starting ? "start" : "stop",
        },
      });

      if ("winnie" in updatedWinnieData && updatedWinnieData.winnie)
        resyncWinnie(updatedWinnieData.winnie);

      clock.sync(new Date(updatedWinnieData.serverNow).getTime());
    }
    catch (error) {
      Object.assign(challenge, fallbackSnapshot.challenge);
      winnie.totalRunningSince = fallbackSnapshot.totalRunningSince;
      toastApiError(error);
    }
    finally {
      timerRequestsInFlight.value.delete(challengeId);
    }
  }

  return {
    // WINNIE Exports
    winnies,
    currentWinnieId,
    currentWinnie,
    pending,
    switching,
    loadState,
    renaming,
    renameError,
    renameDraft,
    init,
    addWinnie,
    addDuplicate,
    selectWinnie,
    removeWinnie,
    replaceWinnie,
    startRename,
    stopRename,
    rename,
    refreshCurrentWinnie,

    // WINNIE Timer Exports
    timerInFlight,
    toggleTotalTimer,

    // CHALLENGE Exports
    challenges,
    totalCount,
    wonCount,
    runningCount,
    isComplete,
    firstCompletions,
    editingChallengeId,
    editingFocus,
    startEdit,
    stopEdit,
    addChallenge,
    replaceChallenge,
    deleteChallenge,
    insertDuplicateChallenge,
    applyChallengeOrder,
    writing,
    optimistic,
    toggleWin,
    pinChallenge,
    resetChallengeTimer,
    removeCounter,

    // CHALLENGE Timer Exports
    timerRequestsInFlight,
    toggleChallengeTimer,
  };
});
