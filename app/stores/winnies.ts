import type { Serialize, Simplify } from "nitropack/types";
import type { CompletionResult } from "~~/server/db/queries/completion";
import type { AssignmentView, PlayerView, WinnerView } from "~~/server/db/queries/players";
import type { SelectChallenge, SelectWinnie } from "~~/server/db/schema";
import type { LossStep } from "#shared/utils/losses";
import type { DiscordSummaryRow } from "~/utils/discord-settings";
import type { EditFocus } from "~/utils/edit-challenge-form";
import type { ElsewhereChange } from "~/utils/elsewhere-change";
import type { OptimisticWrite } from "~/utils/optimistic-write";
import type { PlaceChange } from "~/utils/players";
import type { ResetTold } from "~/utils/reset";
import type { WinnieSettings } from "~/utils/winnie-settings";
import { STILL_RUNNING_MINUTES } from "#shared/constants";
import { CHALLENGE_RUN_AT_START, GAUNTLET_DEFAULTS, playsInOrder, RUN_AT_START, runIsPlayed, switchedGameMode } from "#shared/utils/gauntlet";
import { initials } from "#shared/utils/initials";
import { firstFreeColour } from "#shared/utils/player-colour";
import { CHALLENGE_DELETED_ELSEWHERE, WINNIE_DELETED_ELSEWHERE } from "~/utils/deleted-elsewhere";
import { changeElsewhere } from "~/utils/elsewhere-change";
import { optimisticWrites } from "~/utils/optimistic-write";
import { predictAssign, predictRemovePlayer, predictUnwonPlayers, predictWonPlayers } from "~/utils/players";
import { predictCounterRemoved, predictDelete, predictLoss, predictPin, predictPlayed, predictReset, predictTimerReset, predictWin } from "~/utils/win-prediction";
import { renameOutcome } from "~/utils/winnie-name";
import { writeFence } from "~/utils/write-fence";

/** A Winnie as it arrives as JSON, so its timestamps are ISO strings. */
export type WinnieRow = Simplify<Serialize<SelectWinnie>>;
/** A Challenge as it arrives as JSON, so its timestamps are ISO strings. */
export type ChallengeRow = Simplify<Serialize<SelectChallenge>>;

/** A Player of the Winnie's team (spec #481) as it arrives as JSON: name, colour index (0–11) and initials. */
export type PlayerRow = Simplify<Serialize<PlayerView>>;

/** A Player on a Challenge (#683), as it arrives as JSON. */
export type AssignmentRow = Simplify<Serialize<AssignmentView>>;

/** One of a Won Challenge's Winners (spec #791, #799), as it arrives as JSON. */
export type WinnerRow = Simplify<Serialize<WinnerView>>;

/** What a write that can complete a Winnie says about its first completed at, as it arrives as JSON. */
export type CompletionAnswer = Simplify<Serialize<CompletionResult>>;

/** Where the load of the Owner's Winnies stands: not yet tried, arrived, or failed (#402). */
export type WinniesLoadState = "unloaded" | "loaded" | "failed";

export interface WinnieWithChallenges extends WinnieRow {
  challenges: ChallengeRow[];
  /**
   * What the Owner sees of its Discord notifications (#623): the webhook's last four characters, the switches and since
   * when posting is paused; null without a webhook. Absent on a Winnie that came without it, such as a new Copy.
   */
  discord?: DiscordSummaryRow | null;
  /** Its team in the order the Players were added (spec #481), also while Players is off, which only hides it. */
  players: PlayerRow[];
  /** Who plays what (#683), in the order the Players were put on; a Player on none is on the Bench. */
  assignments: AssignmentRow[];
  /**
   * Each Won Challenge's Winners (spec #791, #799), as the read sent them or a Won recorded them. The read sends none
   * while Players is off, so switching it on loads the Winnie again.
   */
  winners: WinnerRow[];
  /** A Gauntlet's last Reset (#736), for its note after a reload; null before one and in Standard. */
  lastReset?: ResetTold | null;
}

/** A Winnie's fields only a Gauntlet's read carries (spec #698). */
type GauntletField = "lives" | "livesPerChallenge" | "inOrder" | "runNumber" | "runStartSeconds" | "runPlayed" | "celebratedRun";
/** A Challenge's fields only a Gauntlet's read carries: its Run's. */
type ChallengeRunField = "runLosses" | "runStartSeconds";

/**
 * A Winnie as the Owner's read sends it (`/api/winnies/:id`, the `winnie` of a write's answer, a Copy): a Gauntlet's
 * carries its Lives, Per Challenge, In order, its Run and each Challenge's Run; a Standard Winnie's carries of the Game
 * Mode only the mode itself (spec #698). `ownerWinnie` makes it the Winnie the Workspace shows.
 */
export type WinnieRead = Omit<WinnieWithChallenges, GauntletField | "challenges"> & Partial<Pick<WinnieWithChallenges, GauntletField>> & {
  challenges: (Omit<ChallengeRow, ChallengeRunField> & Partial<Pick<ChallengeRow, ChallengeRunField>>)[];
};

/**
 * The Winnie the Workspace shows, from the Owner's read: a Standard Winnie with the Gauntlet's settings and Run at their
 * start, as the server holds them, so every Winnie reads alike and a switch to Gauntlet starts from there.
 * @param read the Winnie as the Owner's read sent it
 * @returns the Winnie to show
 */
export function ownerWinnie(read: WinnieRead): WinnieWithChallenges {
  return {
    ...GAUNTLET_DEFAULTS,
    ...RUN_AT_START,
    ...read,
    challenges: read.challenges.map(challenge => ({
      ...CHALLENGE_RUN_AT_START,
      ...challenge,
    })),
  };
}

/**
 * One optimistic write on the Winnie that is shown (spec #517), as the store's `optimistic` takes it: `apply` makes the
 * change in place, `request` sends it, `commit` takes the server's answer. `failed` replaces the API error toast for a
 * caller that says it its own way.
 */
interface WinnieWrite<Answer> extends Omit<OptimisticWrite<WinnieWithChallenges, Answer>, "failed"> {
  failed?: (error: unknown) => void;
  /**
   * What plays before the change shows (a deleted row's leave). The request does not wait for it: it goes out at once,
   * for the Winnie that is shown now.
   */
  moment?: () => Promise<unknown>;
}

/**
 * What the Loss that is a Gauntlet's Reset answers (#735), as it arrives as JSON: the Challenge, the Run it ended, and
 * the Winnie as the Reset left it with the server's clock, as the timer routes answer.
 */
export type ResetAnswer = ChallengeRow & { endedRun: number; winnie: WinnieRead; serverNow: string };

/**
 * A Reset this device made or a poll brought (#735): the note under the card tells it until it is dismissed or the
 * next Run is played. A new one has a new `key`, so its moment plays again.
 */
export interface LastReset extends ResetTold {
  key: number;
  /** The Gauntlet it ended a Run of: a note shows only on it */
  winnieId: string;
  /** Brought back by a load (#736), not made or seen now: the live region does not say it again */
  restored?: boolean;
}

/** How the id of a Player still being added starts: the server has not named them yet. */
export const PENDING_PLAYER = "pending:";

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

  /**
   * How often this page saw the shown Winnie given up, by the Owner here or on another device (`elsewhere`, the latest
   * one's): each one plays the give-up moment (C06, spec #763). A load of a Winnie that is Given up already is none.
   */
  const giveUps = ref({ count: 0, elsewhere: false });

  /**
   * How often a change the server did not take was put back on the shown Winnie (spec #517). What returns with it is no
   * news: a row that is Won again is neither cheered nor announced, the toast says what happened.
   */
  const takenBack = ref(0);

  const request = useRequestFetch();

  /** The optimistic writes that wait for their answer: what the Winnie shows is a prediction until then. */
  let writesInFlight = 0;
  /** Every optimistic write made so far: a load that was on its way when one began may not hold it. */
  let writesBegun = 0;
  /** The shown Winnie is to be reloaded once no write is in flight. */
  let reloadDue = false;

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
        show(await request<WinnieRead>(`/api/winnies/${pick}`));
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
    currentWinnie.value = {
      ...created,
      challenges: [],
      players: [],
      assignments: [],
      winners: [],
    };
    currentWinnieId.value = created.id;
  }

  /**
   * Adds the copy Duplicate Winnie made (#413) and makes it the active one, with its Challenges as the server sent them.
   * @param made The answer of POST /api/winnies/:id/duplicate.
   */
  function addDuplicate(made: WinnieRead) {
    const copy = ownerWinnie(made);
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
    const loading = request<WinnieRead>(`/api/winnies/${id}`);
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

      show(await loading);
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
    const outcome = renameOutcome(useTranslate(), draft, winnie.name);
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
        renameError.value = apiErrorMessage(error, useTranslate());
      },
    });
  }

  /**
   * Saves a change of the shown Winnie's settings on its own (#618, the Winnie settings dialog): it shows at once, in
   * the Winnie and the list, and goes back if the server refuses it or cannot be reached, with the API error toast or
   * `failed` in its place. A switch of the Game Mode (spec #698) shows what the server will write at once: Run 1 on the
   * Winnie and every Challenge, and to Standard the Gauntlet's settings back to their defaults (`switchedGameMode`).
   * Switching In order on unpins every Challenge (#739).
   * @param changes the settings that changed, such as `{ trackLosses: true }`
   * @param failed says the failure in place of the toast: the dialog's scrim would cover it
   * @returns whether the server took it, for the dialog's saved feedback
   */
  function saveWinnieSettings(changes: Partial<WinnieSettings>, failed?: (error: unknown) => void) {
    const id = currentWinnie.value?.id;
    if (!id)
      return Promise.resolve(false);
    return optimistic({
      apply: (shown) => {
        const switched = changes.gameMode && switchedGameMode(shown, changes.gameMode);
        if (switched) {
          Object.assign(shown, switched);
          for (const challenge of shown.challenges)
            Object.assign(challenge, CHALLENGE_RUN_AT_START);
        }
        Object.assign(shown, changes);
        // In order (#739): nothing is Pinned, as the server unpins in the same write
        if (changes.inOrder && playsInOrder(shown)) {
          for (const challenge of shown.challenges)
            challenge.pinned = false;
        }
      },
      // The answer's type is spelled out: inferred through `optimistic`, the route's type is too deep for the compiler.
      request: () => $fetch<WinnieRow>(`/api/winnies/${id}`, {
        method: "PATCH",
        body: changes,
      }),
      commit: (answer) => {
        replaceWinnie(answer);
        // Players on again: the read carries the Winners once more, which it left out while Players was off (#799)
        if (changes.playersOn)
          void refreshCurrentWinnie().catch(() => {});
      },
      failed,
    });
  }

  // PLAYERS (spec #481): the Bench's add, rename and remove. Each shows at once and goes back if the server refuses it;
  // the server answers the whole team, which replaces the prediction.

  /**
   * Adds a Player to the shown Winnie's team, with the first free colour, at the end of the Bench.
   * @param name the name, as typed: the server trims it
   * @returns whether the server took it
   */
  function addPlayer(name: string) {
    const id = currentWinnie.value?.id;
    if (!id)
      return Promise.resolve(false);
    const trimmed = name.trim();
    return optimistic({
      apply: (shown) => {
        shown.players = [
          ...shown.players,
          {
          // Until the answer names the Player: no menu acts on a Player still being added
            id: `${PENDING_PLAYER}${trimmed}`,
            name: trimmed,
            colour: firstFreeColour(shown.players.map(p => p.colour)),
            initials: initials(trimmed),
            createdAt: new Date().toISOString(),
          },
        ];
      },
      request: () => $fetch<PlayerRow[]>(`/api/winnies/${id}/players`, {
        method: "POST",
        body: { name: trimmed },
      }),
      commit: team => setTeam(id, team),
    });
  }

  /**
   * Renames a Player of the shown Winnie; their colour and place stay.
   * @param playerId who, by id
   * @param name the new name, as typed: the server trims it
   * @returns whether the server took it
   */
  function renamePlayer(playerId: string, name: string) {
    const id = currentWinnie.value?.id;
    if (!id)
      return Promise.resolve(false);
    const trimmed = name.trim();
    return optimistic({
      apply: (shown) => {
        shown.players = shown.players.map(p => p.id === playerId
          ? {
              ...p,
              name: trimmed,
              initials: initials(trimmed),
            }
          : p);
      },
      request: () => $fetch<PlayerRow[]>(`/api/winnies/${id}/players/${playerId}`, {
        method: "PATCH",
        body: { name: trimmed },
      }),
      commit: team => setTeam(id, team),
    });
  }

  /**
   * Removes a Player from the shown Winnie at once, without asking (spec #481).
   * @param playerId who, by id
   * @returns whether the server took it
   */
  function removePlayer(playerId: string) {
    const id = currentWinnie.value?.id;
    if (!id)
      return Promise.resolve(false);
    return optimistic({
      apply: (shown) => {
        shown.players = shown.players.filter(p => p.id !== playerId);
        predictRemovePlayer(shown, playerId);
      },
      request: () => $fetch<PlayerRow[]>(`/api/winnies/${id}/players/${playerId}`, { method: "DELETE" }),
      commit: team => setTeam(id, team),
    });
  }

  /**
   * Puts a Player or All on a Challenge, takes them off one, or puts them back on the Bench (#683, #684), by the rules
   * the server applies (`predictAssign`). It shows at once and goes back if the server refuses it; the server answers
   * who plays what, which replaces the prediction.
   * @param who a Player's id, or `"all"`
   * @param change where to, and how (an add, a move from a Challenge, or a remove)
   * @returns whether the server took it
   */
  function assignPlayer(who: string, change: PlaceChange) {
    const id = currentWinnie.value?.id;
    if (!id)
      return Promise.resolve(false);
    return optimistic({
      apply: shown => predictAssign(shown, who, change),
      request: () => $fetch<{ assignments: AssignmentRow[]; all: string[] }>(`/api/winnies/${id}/assign`, {
        method: "POST",
        body: { player: who, ...change },
      }),
      commit: ({ assignments, all }) => {
        const shown = currentWinnie.value;
        if (shown?.id !== id)
          return;
        shown.assignments = assignments;
        for (const challenge of shown.challenges) {
          const marked = all.includes(challenge.id);
          if (challenge.allPlayers !== marked)
            challenge.allPlayers = marked;
        }
      },
    });
  }

  /**
   * Takes the team the server answered a Players write with.
   * @param winnieId the Winnie the write was to: a Winnie no longer shown is left alone
   * @param team its Players, in their order
   */
  function setTeam(winnieId: string, team: PlayerRow[]) {
    if (currentWinnie.value?.id === winnieId)
      currentWinnie.value.players = team;
  }

  /**
   * Saves the shown Winnie's Briefing (#766): it shows at once, in the summary and the list, and goes back if the server
   * refuses it or cannot be reached, with `failed` in place of the toast, which the Briefing dialog's scrim would cover.
   * @param briefing the Briefing as the server keeps it (`briefingSchema`'s output): trimmed, null for none
   * @param failed says the failure in the dialog
   * @returns whether the server took it
   */
  function saveBriefing(briefing: string | null, failed: (error: unknown) => void) {
    const id = currentWinnie.value?.id;
    if (!id)
      return Promise.resolve(false);
    return optimistic({
      apply: (shown) => {
        shown.briefing = briefing;
      },
      // The answer's type is spelled out: inferred through `optimistic`, the route's type is too deep for the compiler.
      request: () => $fetch<WinnieRow>(`/api/winnies/${id}`, {
        method: "PATCH",
        body: { briefing },
      }),
      commit: replaceWinnie,
      failed,
    });
  }

  /**
   * Keeps the shown Winnie's Discord notifications in step with what the Winnie settings dialog saved (#623).
   * @param winnieId the Winnie they were saved for: a Winnie no longer shown is left alone
   * @param discord the summary the server answered, null once the webhook is removed
   */
  function setDiscord(winnieId: string, discord: DiscordSummaryRow | null) {
    if (currentWinnie.value?.id === winnieId)
      currentWinnie.value.discord = discord;
  }

  /**
   * Opens a Challenge's edit card, closing any other one without saving it.
   * @param challengeId the Challenge to edit
   * @param focus the field that takes the focus: Game, Target for Add counter, or the Note for Add note and Edit note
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
  /**
   * Reloads the active Winnie, integrating successive calls into one request. No reload lands over an optimistic write
   * (spec #517): one asked for while a write is in flight is made once the last write was answered, and so is one that
   * was on its way when a write began, since the server may have read the Winnie before it took the write.
   * @returns the reload; resolved at once when it has to wait for a write
   */
  function refreshCurrentWinnie() {
    if (!currentWinnieId.value)
      return Promise.resolve();
    if (writesInFlight > 0) {
      reloadDue = true;
      return Promise.resolve();
    }

    // Nullish Coalescing Assignment (cool)
    currentRefreshCall ??= reloadCurrentWinnie()
      .finally(() => (currentRefreshCall = null));

    return currentRefreshCall;
  }

  /** Loads the active Winnie again, as often as a write began while the load was on its way. */
  async function reloadCurrentWinnie() {
    for (;;) {
      const id = currentWinnieId.value;
      const begun = writesBegun;
      if (!id)
        return;
      const loaded = await request<WinnieRead>(`/api/winnies/${id}`);
      // The Owner has switched Winnie meanwhile: the switch loaded what is shown.
      if (currentWinnieId.value !== id)
        return;
      if (writesBegun === begun) {
        show(loaded);
        // The list's entry follows: a write that completed the Winnie stopped its Total Timer on the server (#569)
        const { challenges: _challenges, ...row } = loaded;
        const listed = winnies.value.find(w => w.id === id);
        if (listed)
          Object.assign(listed, row);
        return;
      }
      if (writesInFlight > 0) {
        reloadDue = true;
        return;
      }
    }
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
      totalAloneSince: winnie.totalAloneSince,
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
    winnie.totalAloneSince = aloneSinceAfter(winnie, clock.now());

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
  function resyncWinnie(updated: WinnieRead) {
    const shown = ownerWinnie(updated);
    const { challenges: _challenges, ...row } = shown;

    show(shown);
    replaceWinnie(row);
  }

  // STILL RUNNING? (#622)

  /** What the timer routes and Keep running answer. */
  interface TimerAnswer {
    changed: boolean;
    winnie: WinnieRead | undefined;
    serverNow: string;
  }

  /**
   * Takes a timer route's answer: the server's Winnie and its clock.
   * @param answer what the route answered
   */
  function takeTimerAnswer(answer: TimerAnswer) {
    if (answer.winnie)
      resyncWinnie(answer.winnie);
    useServerClock().sync(new Date(answer.serverNow).getTime());
  }

  /**
   * Pause from Still running?: pauses the shown Winnie as of its alone-since moment. It shows at once: the Total Timer
   * banked up to that moment, and Last played set to it. The server takes only the moment it stores, so when the timers
   * have changed elsewhere meanwhile it refuses: the Total Timer runs on, the toast says why, and the Winnie is loaded
   * again.
   * @returns whether the server paused the Winnie
   */
  async function pauseStillRunning(): Promise<boolean> {
    const aloneSince = currentWinnie.value?.totalAloneSince;
    if (!aloneSince)
      return false;
    const id = currentWinnie.value?.id;

    return optimistic({
      apply: (winnie) => {
        winnie.totalAccumulatedSeconds = elapsedSeconds(
          { accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince },
          new Date(aloneSince).getTime(),
        );
        winnie.totalRunningSince = null;
        winnie.lastPlayedAt = aloneSince;
      },
      // The answer's type is spelled out: inferred through `optimistic`, the route's type is too deep for the compiler.
      request: () => $fetch<TimerAnswer>(`/api/winnies/${id}/timer`, {
        method: "POST",
        body: { action: "stop", aloneSince },
      }),
      commit: takeTimerAnswer,
      failed: (error) => {
        toastApiError(error);
        void refreshCurrentWinnie().catch(() => {});
      },
    });
  }

  /**
   * Keep running, and Esc or closing the question: holds Still running? for 30 minutes. The hold shows at once, and the
   * server's answer carries it to every tab and device. A hold that could not be saved still holds in this tab, and says
   * nothing: the question would only return at once.
   */
  async function keepRunning(): Promise<void> {
    const id = currentWinnie.value?.id;
    const until = new Date(useServerClock().now() + STILL_RUNNING_MINUTES * 60_000).toISOString();
    const hold = (winnie: WinnieWithChallenges) => {
      winnie.keepRunningUntil = until;
    };

    await optimistic({
      apply: hold,
      request: () => $fetch<TimerAnswer>(`/api/winnies/${id}/keep-running`, { method: "POST" }),
      commit: takeTimerAnswer,
      failed: () => {
        const winnie = currentWinnie.value;
        if (winnie && winnie.id === id)
          hold(winnie);
      },
    });
  }

  // GIVE UP AND PICK UP AGAIN (spec #165)

  /**
   * Gives the shown Winnie up: it shows at once, as the server does it. Every timer stops and banks its time, which ones
   * ran is not remembered, and Last played and the moment are now. A refusal goes back with the toast.
   * @returns whether the server gave it up
   */
  async function giveUp(): Promise<boolean> {
    const id = currentWinnie.value?.id;

    // News in the same tick as the change it tells of: the moment takes over the Mood the page has just drawn. A refusal
    // takes the Winnie back out of Glum, and that change of Mood stops the moment where it is (`useGlumHold`).
    if (id)
      giveUps.value = { count: giveUps.value.count + 1, elsewhere: false };
    return optimistic({
      apply: (winnie) => {
        const now = useServerClock().now();
        const at = new Date(now).toISOString();
        winnie.totalAccumulatedSeconds = elapsedSeconds(
          { accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince },
          now,
        );
        winnie.totalRunningSince = null;
        for (const challenge of winnie.challenges) {
          challenge.accumulatedSeconds = elapsedSeconds(challenge, now);
          challenge.runningSince = null;
          challenge.resumeOnStart = false;
        }
        winnie.lastPlayedAt = at;
        winnie.givenUpAt = at;
      },
      request: () => $fetch<TimerAnswer>(`/api/winnies/${id}/give-up`, { method: "POST" }),
      commit: takeTimerAnswer,
    });
  }

  /**
   * Picks the shown Given up Winnie up again, at once: it is Paused, its timers and Last played as they were. A refusal
   * goes back with the toast.
   * @returns whether the server picked it up again
   */
  async function pickUp(): Promise<boolean> {
    const id = currentWinnie.value?.id;

    return optimistic({
      apply: (winnie) => {
        winnie.givenUpAt = null;
      },
      request: () => $fetch<TimerAnswer>(`/api/winnies/${id}/pick-up`, { method: "POST" }),
      commit: takeTimerAnswer,
    });
  }

  // THE LIVE WORKSPACE (#669, spec #165)

  /** This device's writes: an answer to a poll asked before the latest of them was answered is never shown. */
  const fence = writeFence();

  /**
   * A write of this device goes out: every write to the API (`connection.client.ts` reports them), and a Counter's
   * clicks from the first one, before their write is sent. No poll asked before it is answered is shown.
   * @returns its end, for when it is answered or has failed
   */
  function writeSent(): () => void {
    return fence.begin();
  }

  /**
   * The latest change a poll brought from another device to the open Winnie (#671): its rows' highlights, its Wons, whether
   * the summary is ringed and whether it was the first Complete. A new one has a new `key`, so its highlight plays again.
   * It is told before the answer shows, so a Won row can start its moment where it still is. Forgotten on a switch of
   * Winnie: its rows are another Winnie's.
   */
  const changedElsewhere = ref<(ElsewhereChange & { key: number }) | null>(null);
  let changesElsewhere = 0;
  watch(() => currentWinnie.value?.id, () => {
    changedElsewhere.value = null;
  }, { flush: "sync" });

  /**
   * The last Reset of the open Gauntlet (#735), made here or on another device, for its note under the card; null once
   * dismissed, and on a switch of Winnie.
   */
  const lastReset = ref<LastReset | null>(null);
  let resetsTold = 0;
  watch(() => currentWinnie.value?.id, (id) => {
    if (lastReset.value && lastReset.value.winnieId !== id)
      lastReset.value = null;
  }, { flush: "sync" });

  /**
   * Keeps a Reset for its note.
   * @param winnieId the Gauntlet
   * @param endedRun the Run it ended
   * @param game the game of the Challenge whose Loss took the last Life, null when unknown
   * @returns what is kept
   */
  function tellReset(winnieId: string, endedRun: number, game: string | null): LastReset {
    resetsTold += 1;
    lastReset.value = {
      key: resetsTold,
      winnieId,
      endedRun,
      game,
    };
    return lastReset.value;
  }

  // A load of a Gauntlet whose last Reset's note is still due brings it back (#736): the Run it began is not played yet.
  // A note this device keeps already, or dismissed since the load, stays as it is; a reload brings a dismissed one back.
  watch(() => [currentWinnie.value?.id, currentWinnie.value?.lastReset?.endedRun] as const, ([id]) => {
    const winnie = currentWinnie.value;
    const last = winnie?.lastReset;
    if (!id || !winnie || !last || lastReset.value || runIsPlayed(winnie))
      return;
    resetsTold += 1;
    lastReset.value = {
      key: resetsTold,
      winnieId: id,
      endedRun: last.endedRun,
      game: last.game,
      restored: true,
    };
  }, { flush: "sync", immediate: true });

  /** The note under the card was dismissed, or the next Run was played. */
  function dismissReset() {
    lastReset.value = null;
  }

  /** The Challenge whose menu is open on this device: deleted on another device, the menu goes with its row. */
  const menuChallengeId = ref<string | null>(null);

  /**
   * A Challenge's menu opened or closed.
   * @param challengeId the menu's Challenge
   * @param open whether it is open now
   */
  function menuToggled(challengeId: string, open: boolean) {
    if (open)
      menuChallengeId.value = challengeId;
    else if (menuChallengeId.value === challengeId)
      menuChallengeId.value = null;
  }

  /** A name is typed in the welcome's field: the welcome stays, with it (the forms rule of the live Workspace). */
  let welcomeHoldsName = false;

  /**
   * The welcome's field holds a name, or is empty again.
   * @param typed whether a name is typed in it
   */
  function welcomeTyped(typed: boolean) {
    welcomeHoldsName = typed;
  }

  /**
   * One poll of the live Workspace: asks for the Owner's Winnies and the open Winnie, and shows what they answered. Which
   * Winnie is open stays this device's own. An answer to a poll asked before this device's latest write was answered is
   * dropped, and so is one about a Winnie the Owner has switched away from: the next poll brings the newer state. The
   * welcome, where no Winnie is open, asks for the Owner's Winnies alone (`pollWelcome`).
   * @param signal aborts the requests: a poll that timed out, or a Workspace that was left
   * @returns once the answer is shown or dropped; rejects when a request failed
   */
  async function poll(signal?: AbortSignal): Promise<void> {
    if (loadState.value !== "loaded")
      return;
    const openId = currentWinnie.value?.id;
    if (!openId)
      return pollWelcome(signal);
    const ticket = fence.ask();
    // Both at once, within the poll's one timeout. No retry of ofetch's own: when a failed poll is asked again is the
    // poll rules' call.
    const listing = request<WinnieRow[]>("/api/winnies", { signal, retry: 0 });
    const loading = request<WinnieRead>(`/api/winnies/${openId}`, { signal, retry: 0 });
    // Awaited below unless the list lacks the Winnie: a failure of a Winnie that is gone is no failed poll.
    loading.catch(() => {});
    const listed = await listing;
    // The list decides whether the open Winnie is gone.
    const open = listed.some(w => w.id === openId)
      ? await loading
      : null;
    // A poll let go of (timed out, or the Workspace left) shows nothing.
    signal?.throwIfAborted();
    // The Owner has switched Winnie meanwhile, or is switching: what the switch loads is shown.
    if (!fence.fresh(ticket) || switching.value || currentWinnie.value?.id !== openId)
      return;

    if (open)
      takeAnswer(listed, open);
    else
      await leaveDeletedWinnie(openId, listed);
  }

  /**
   * A poll while the welcome shows, the Owner having no Winnie on this device: asks for the Owner's Winnies, and opens one
   * made on another device as a load does (the selected one, else the first), so the Workspace shows it with its picker.
   * The welcome is the Create Winnie form: while a name is typed in it, it stays with the name, and a later poll opens
   * the Winnie once the field is empty again.
   * @param signal aborts the requests: a poll that timed out, or a Workspace that was left
   * @returns once the answer is shown or dropped; rejects when a request failed
   */
  async function pollWelcome(signal?: AbortSignal): Promise<void> {
    const ticket = fence.ask();
    const listed = await request<WinnieRow[]>("/api/winnies", { signal, retry: 0 });
    const pick = [currentWinnieId.value].find(id => id && listed.some(w => w.id === id)) ?? listed[0]?.id;
    if (!pick || welcomeHoldsName)
      return;
    const open = await request<WinnieRead>(`/api/winnies/${pick}`, { signal, retry: 0 });
    signal?.throwIfAborted();
    // This device has made a Winnie meanwhile, or a name has been typed: the welcome's own doing comes first.
    if (!fence.fresh(ticket) || currentWinnie.value || welcomeHoldsName)
      return;

    winnies.value = listed;
    show(open);
    currentWinnieId.value = pick;
  }

  /**
   * Shows a poll's answer: the list of Winnies and the open Winnie as the server holds them, after closing what is open
   * for a Challenge the answer lacks. A form keeps what is typed in it: the edit card, the add row, the rename and the
   * dialogs hold their own text, and the answer leaves which of them is open alone. Every change another device made
   * passes here, with what this device showed before it: what differs is `changedElsewhere` (#671).
   * @param listed the Owner's Winnies
   * @param answer the open Winnie with its Challenges, as the Owner's read sent it
   */
  function takeAnswer(listed: WinnieRow[], answer: WinnieRead) {
    const open = ownerWinnie(answer);
    const shown = currentWinnie.value;
    const change = shown?.id === open.id
      ? changeElsewhere(shown, open)
      : null;
    closeWhatIsGone(open);
    winnies.value = listed;
    if (change) {
      changesElsewhere += 1;
      changedElsewhere.value = { ...change, key: changesElsewhere };
    }
    // A Reset on another device leaves its note here too (#735)
    if (change?.reset) {
      const { endedRun, challengeId } = change.reset;
      const lost = open.challenges.find(c => c.id === challengeId);
      tellReset(open.id, endedRun, lost?.game ?? null);
    }
    show(open);
    // The first Complete made elsewhere is celebrated here as one made on this device: first completed at is set once, a
    // Gauntlet's Run is celebrated once.
    if (change?.firstCompletion)
      firstCompletions.value += 1;
    if (change?.givenUp)
      giveUps.value = { count: giveUps.value.count + 1, elsewhere: true };
  }

  /**
   * The open Winnie was deleted on another device: the Workspace moves on as after its own Delete Winnie, to the first
   * Winnie left or the welcome, with the toast. What was open for it closes: the edit card, the menu, the rename and the
   * dialogs of its summary go with its rows and its summary, the Delete Challenge dialog by itself.
   * @param deletedId the Winnie that is gone
   * @param listed the Owner's Winnies as the poll answered them
   */
  async function leaveDeletedWinnie(deletedId: string, listed: WinnieRow[]) {
    useToast().info(useTranslate()(WINNIE_DELETED_ELSEWHERE));
    stopEdit();
    menuChallengeId.value = null;
    renaming.value = false;
    winnies.value = listed;
    try {
      await removeWinnie(deletedId);
    }
    catch (error) {
      // As after its own Delete Winnie: a failed load of the Winnie it falls back to gets its own toast.
      toastApiError(error);
    }
  }

  /**
   * Closes the edit card and the Challenge menu whose Challenge a poll's answer lacks, with the toast (the menu closes as
   * its row leaves). Only a Challenge that is shown counts: one this device has deleted itself is no news.
   * @param answer the open Winnie as the poll answered it
   */
  function closeWhatIsGone(answer: WinnieWithChallenges) {
    const kept = new Set(answer.challenges.map(c => c.id));
    const gone = (id: string | null) => id !== null && !kept.has(id) && shownChallenge(id) !== undefined;
    const card = gone(editingChallengeId.value);
    const menu = gone(menuChallengeId.value);
    if (card)
      stopEdit();
    if (menu)
      menuChallengeId.value = null;
    if (card || menu)
      useToast().info(useTranslate()(CHALLENGE_DELETED_ELSEWHERE));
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
    // A Won the answer brings, as a Target the edit card saved, plays a Gauntlet's Run, as on the server (#739)
    const wonNow = row.status === "won" && index !== -1 && challengeList?.[index]?.status !== "won";

    // A Won, by whichever write, took the Challenge's Players off on the server and recorded them as its Winners (#683,
    // #799); an un-win, by the Counter or a Target too, forgot them. Read from the row as it was: the answer's has All
    // ended already.
    if (currentWinnie.value && row.status === "won")
      predictWonPlayers(currentWinnie.value, row.id);
    else if (currentWinnie.value)
      predictUnwonPlayers(currentWinnie.value, row.id);
    if (challengeList && index !== -1)
      challengeList[index] = row;
    if (currentWinnie.value && wonNow)
      predictPlayed(currentWinnie.value);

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

  const writes = optimisticWrites(() => currentWinnie.value);

  /**
   * Shows a Winnie as the server sent it. The writes in flight are made on it anew: the load may be from before the server
   * took them, and a Won must not go back and forth.
   * @param loaded the Winnie with its Challenges, as a load or a timer route returned it
   */
  function show(loaded: WinnieRead) {
    currentWinnie.value = ownerWinnie(loaded);
    writes.relay();
  }

  /**
   * A Challenge of the Winnie that is shown. A write names its Challenge by id: one that is not in the shown Winnie (the
   * Owner has switched) is not written.
   * @param challengeId the Challenge
   * @returns the Challenge, or undefined
   */
  function shownChallenge(challengeId: string) {
    return currentWinnie.value?.challenges.find(c => c.id === challengeId);
  }

  /**
   * The one way to write optimistically (spec #517). The change shows at once: `apply` makes it on the current Winnie, in
   * place, and a change of the Winnie's own fields (its name, its Total Timer) shows in the list of Winnies too. Then the
   * request goes out. The server's answer goes to `commit`. If the server refuses or cannot be reached, exactly what
   * `apply` touched goes back to what it showed (changed fields, and a removed Challenge at its place) and the API error
   * toast shows, or `failed` runs in its place. Nothing is queued and nothing is retried.
   *
   * The write is bound to the Winnie that is shown when it is made: on another one it applies, commits and restores
   * nothing. Writes in flight together stay apart (`optimisticWrites`), and once the last of them was answered the Winnie
   * is reloaded, so the page ends on what the server holds whatever order the answers came in.
   *
   * The alone-since moment (Still running?, #622) follows every write, as on the server: a write that stops the last
   * running Challenge Timer sets it, by the rule of `aloneSinceAfter`.
   *
   * A write that makes the Winnie Complete predicts the stopped timers; once the server took it, the Winnie is reloaded
   * for the server's own. The first completion is never predicted: it comes from the answer (`applyCompletion`).
   * @param write the change, its request, and what follows the answer
   * @returns whether the server took the change
   */
  async function optimistic<Answer>(write: WinnieWrite<Answer>): Promise<boolean> {
    const id = currentWinnie.value?.id;
    if (!id)
      return false;
    const listed = winnies.value.find(w => w.id === id);
    const wasComplete = isComplete.value;
    const isShown = () => currentWinnie.value?.id === id;

    /** The current Winnie's own fields are the list's entry too: the two are two objects. */
    const showInList = () => {
      const winnie = currentWinnie.value;
      if (!listed || !winnie || !isShown())
        return;
      const { challenges: _challenges, ...row } = winnie;
      Object.assign(listed, row);
    };
    // The list's entry around the change, for a failure after the Owner has left the Winnie.
    let listedBefore: WinnieRow | undefined;
    let listedAfter: WinnieRow | undefined;

    if (writesInFlight > 0)
      reloadDue = true;
    writesInFlight += 1;
    writesBegun += 1;
    let taken = false;
    try {
      let request = write.request;
      if (write.moment) {
        const sent = write.request();
        // Awaited below, after the moment: a failure meanwhile is not an unhandled one.
        sent.catch(() => {});
        await write.moment().catch(() => {});
        // A request that has already failed takes the change back only after it was drawn, so a row that left is a new
        // row when it returns.
        request = () => nextTick().then(() => sent);
      }

      taken = await writes.write(id, {
        apply: (winnie) => {
          listedBefore = listed && { ...listed };
          write.apply(winnie);
          // A change that stops the last running Challenge Timer leaves the Total Timer alone (Still running?, #622)
          winnie.totalAloneSince = aloneSinceAfter(winnie, useServerClock().now());
          showInList();
          listedAfter = listed && { ...listed };
        },
        request,
        commit: write.commit,
        failed: (error) => {
          if (isShown()) {
            showInList();
            takenBack.value += 1;
          }
          // A Winnie the Owner has left meanwhile is not restored; what this write still shows in the list is.
          else if (listed && listedBefore && listedAfter) {
            for (const key of Object.keys(listedBefore) as (keyof WinnieRow)[]) {
              if (listedBefore[key] !== listedAfter[key] && listed[key] === listedAfter[key])
                Object.assign(listed, { [key]: listedBefore[key] });
            }
          }
          (write.failed ?? toastApiError)(error);
        },
      });
    }
    finally {
      writesInFlight -= 1;
    }

    // Completing stops every timer on the server: its times replace the predicted ones.
    if (taken && !wasComplete && isComplete.value && isShown())
      reloadDue = true;
    if (reloadDue && writesInFlight === 0) {
      reloadDue = false;
      void refreshCurrentWinnie().catch(() => {});
    }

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
    const challenge = shownChallenge(challengeId);

    if (!challenge || winRequestsInFlight.has(challengeId))
      return;

    const won = challenge.status !== "won";
    winRequestsInFlight.add(challengeId);

    try {
      moment?.();
      await optimistic({
        apply: (winnie) => {
          predictWin(winnie, challengeId, won, useServerClock().now());
          if (won)
            predictPlayed(winnie);
          // Its Players go back to the Bench, kept on it as its Winners (#683, #799); an un-win moves nobody and forgets
          // them
          if (won)
            predictWonPlayers(winnie, challengeId);
          else
            predictUnwonPlayers(winnie, challengeId);
        },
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
  async function pinChallenge(challengeId: string, pinned: boolean) {
    if (!shownChallenge(challengeId))
      return false;
    return optimistic({
      apply: winnie => predictPin(winnie, challengeId, pinned),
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
  async function removeCounter(challengeId: string) {
    if (!shownChallenge(challengeId))
      return false;
    return optimistic({
      apply: winnie => predictCounterRemoved(winnie, challengeId),
      request: () => $fetch<ChallengeRow>(`/api/challenges/${challengeId}/counter`, {
        method: "PATCH",
        body: { op: "target", target: null },
      }),
      commit: replaceChallenge,
    });
  }

  /**
   * Records a Loss on a Challenge (#619): the count goes up at once, and the server's answer replaces the row. A refused
   * or unsent Loss goes back.
   * @param challengeId The Challenge the Loss is for.
   * @param failed says the failure in place of the API error toast: the caller dismisses its Undo toast first
   * @returns whether the server took the Loss
   */
  async function recordLoss(challengeId: string, failed?: (error: unknown) => void) {
    return stepLoss(challengeId, 1, failed);
  }

  /**
   * Takes one Loss back (#619): the Undo of the toast a recorded Loss shows, the one way down.
   * @param challengeId The Challenge whose Loss goes.
   * @returns whether the server took it back
   */
  async function undoLoss(challengeId: string) {
    return stepLoss(challengeId, -1);
  }

  /** Each Challenge's last Loss write, until it is answered: the next one goes to the server after it. */
  const lossWrites = new Map<string, Promise<unknown>>();

  /**
   * Sends a Challenge's Loss write once its Loss write before it was answered.
   * @param challengeId the Challenge
   * @param send the request
   * @returns the request's answer
   */
  function queueLossWrite<Answer>(challengeId: string, send: () => Promise<Answer>): Promise<Answer> {
    const sent = (lossWrites.get(challengeId) ?? Promise.resolve()).then(send);
    const answered = sent.catch(() => {});
    lossWrites.set(challengeId, answered);
    void answered.then(() => {
      if (lossWrites.get(challengeId) === answered)
        lossWrites.delete(challengeId);
    });
    return sent;
  }

  /**
   * After a Loss the server refused for the Reset (#735), the Workspace's Run was not the server's: it loads the Winnie
   * again, so the Lives and the dialog follow the server.
   * @param error the refusal
   */
  function reloadIfRunStale(error: unknown) {
    const code = apiErrorCode(error);
    if (code === "reset-not-confirmed" || code === "reset-not-due")
      void refreshCurrentWinnie().catch(() => {});
  }

  /**
   * A Loss's write either way, predicted by the Loss rule (`predictLoss`). It shows at once, and goes to the server once
   * the Challenge's Loss write before it was answered, so an Undo never reaches the server before the Loss it takes back.
   * @param challengeId The Challenge.
   * @param step 1 records a Loss, −1 undoes one.
   * @param failed says the failure in place of the API error toast
   * @returns whether the server took it
   */
  async function stepLoss(challengeId: string, step: LossStep, failed?: (error: unknown) => void) {
    if (!shownChallenge(challengeId))
      return false;
    return optimistic({
      apply: (winnie) => {
        predictLoss(winnie, challengeId, step);
        // A Loss plays the Run (#739); its Undo does not
        if (step > 0)
          predictPlayed(winnie);
      },
      request: () => queueLossWrite(challengeId, () => $fetch<ChallengeRow>(`/api/challenges/${challengeId}/loss`, {
        method: step > 0
          ? "POST"
          : "DELETE",
      })),
      commit: replaceChallenge,
      failed: (error) => {
        (failed ?? toastApiError)(error);
        reloadIfRunStale(error);
      },
    });
  }

  /**
   * The Reset (#735): the Loss that takes a Gauntlet's last Life, confirmed in the last-Life dialog. It shows at once as
   * the server will make it (`predictReset`): the Loss counted, every Challenge Open with its Counter at zero and its
   * timer paused, the next Run begun; and it is kept for the note under the card. The server's Winnie replaces the
   * prediction. A refusal (the Run changed meanwhile) puts it back, the note goes, the toast says why and the Winnie is
   * loaded again.
   * @param challengeId the Challenge whose Loss takes the last Life
   * @returns whether the server reset the Run
   */
  async function confirmReset(challengeId: string): Promise<boolean> {
    const winnie = currentWinnie.value;
    const challenge = shownChallenge(challengeId);
    if (!winnie || !challenge)
      return false;
    const run = winnie.runNumber;
    const told = tellReset(winnie.id, run, challenge.game);
    return optimistic({
      apply: (shown) => {
        predictReset(shown, challengeId, run, useServerClock().now());
        // Every Challenge is Open again: who won them is forgotten (#799)
        predictUnwonPlayers(shown);
      },
      // The answer's type is spelled out: inferred through `optimistic`, the route's type is too deep for the compiler.
      request: () => queueLossWrite(challengeId, () => $fetch<ResetAnswer>(`/api/challenges/${challengeId}/loss`, {
        method: "POST",
        body: { confirmReset: true },
      })),
      commit: answer => takeTimerAnswer({ changed: true, winnie: answer.winnie, serverNow: answer.serverNow }),
      failed: (error) => {
        if (lastReset.value === told)
          lastReset.value = null;
        toastApiError(error);
        reloadIfRunStale(error);
      },
    });
  }

  /**
   * Stops a Challenge Timer and sets it to zero (#522): the row shows 0:00 and reads as never started at once, with the
   * "Timer reset" toast. A failure brings the time and the running state back, and the error toast takes that toast's
   * place.
   * @param challengeId The Challenge whose timer is reset.
   * @returns whether the server took the change
   */
  async function resetChallengeTimer(challengeId: string) {
    if (!shownChallenge(challengeId))
      return false;
    const toast = useToast();
    const shownToast = toast.success(useTranslate()("workspace.challengeMenu.timerReset"));

    return optimistic({
      apply: winnie => predictTimerReset(winnie, challengeId),
      request: () => $fetch<{ changed: boolean; serverNow: string }>(`/api/challenges/${challengeId}/timer`, {
        method: "POST",
        body: { action: "reset" },
      }),
      commit: answer => useServerClock().sync(new Date(answer.serverNow).getTime()),
      failed: (error) => {
        toast.dismiss(shownToast);
        toastApiError(error);
      },
    });
  }

  /**
   * Deletes a Challenge (#524). The DELETE goes out at once, for the Winnie that is shown at the confirm; the row is gone
   * once its `moment` is over, and a delete that leaves every other Challenge Won stops every timer, as the server does.
   * A refused delete puts the Challenge back at its place, as it was, with the toast. Only the server's answer says that
   * the delete completed the Winnie for the first time.
   * @param challengeId The Challenge to delete.
   * @param moment What plays before the row is gone: the dialog's close and the row's leave.
   * @returns whether the server deleted it
   */
  async function deleteChallenge(challengeId: string, moment?: () => Promise<unknown>): Promise<boolean> {
    if (!shownChallenge(challengeId))
      return false;
    return optimistic({
      moment,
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
      totalAloneSince: winnie.totalAloneSince,
      runPlayed: winnie.runPlayed,
    };

    const starting = challenge.runningSince === null;

    if (starting) {
      const optimisticNow = new Date(clock.now()).toISOString();
      challenge.runningSince = optimisticNow;
      challenge.status = "active";

      winnie.totalRunningSince ??= optimisticNow;
      // A start plays a Gauntlet's Run (#739)
      predictPlayed(winnie);
    }
    else {
      challenge.accumulatedSeconds = elapsedSeconds(challenge, clock.now());
      challenge.runningSince = null;
    }
    winnie.totalAloneSince = aloneSinceAfter(winnie, clock.now());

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
      winnie.totalAloneSince = fallbackSnapshot.totalAloneSince;
      winnie.runPlayed = fallbackSnapshot.runPlayed;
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
    saveWinnieSettings,
    saveBriefing,
    setDiscord,
    addPlayer,
    renamePlayer,
    removePlayer,
    assignPlayer,
    stopRename,
    rename,
    refreshCurrentWinnie,
    writeSent,
    poll,
    welcomeTyped,
    menuToggled,
    changedElsewhere,
    lastReset,
    dismissReset,

    // WINNIE Timer Exports
    timerInFlight,
    toggleTotalTimer,
    pauseStillRunning,
    keepRunning,
    giveUp,
    pickUp,

    // CHALLENGE Exports
    challenges,
    totalCount,
    wonCount,
    runningCount,
    isComplete,
    firstCompletions,
    giveUps,
    editingChallengeId,
    editingFocus,
    startEdit,
    stopEdit,
    addChallenge,
    replaceChallenge,
    deleteChallenge,
    insertDuplicateChallenge,
    applyChallengeOrder,
    takenBack,
    toggleWin,
    pinChallenge,
    resetChallengeTimer,
    removeCounter,
    recordLoss,
    undoLoss,
    confirmReset,

    // CHALLENGE Timer Exports
    timerRequestsInFlight,
    toggleChallengeTimer,
  };
});
