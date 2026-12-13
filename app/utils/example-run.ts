import type { TimerStatus } from "../../shared/utils/timer";
import type { WinnieState } from "../../shared/utils/winnie-state";
import type { ChallengeRow } from "../stores/winnies";
import type { OverlayCardWinnie } from "./overlay-card";
import type { SharedWinnie } from "./shared-view";
import { countedChallenge } from "../../shared/utils/counter";
import { sharePath } from "../../shared/utils/share-links";
import { sortChallenges } from "../../shared/utils/sort-challenge";
import { elapsedSeconds, isRunning } from "../../shared/utils/timer";
import { isWinnieComplete } from "../../shared/utils/winnie-completion";
import { winnieState } from "../../shared/utils/winnie-state";
import { SITE_HOST } from "./site-links";

// The Landing's example run (#462, spec #456, frame 19a): a script, not a Winnie. Everything here is pure, with no
// clock, no Vue and no request in it: the sample Winnie (the handoff's, with Challenges from real runs since #576), the
// changes that can happen to it, the script that plays them, and what each of the three parts reads of the one state.
// Time comes in as a number, in milliseconds since the epoch; `useExampleRun` hands in the surface clock's.
//
// A change is a function on the state (`exampleRunAfter`), whoever asks for it: the script's next step
// (`exampleRunStep`) or, from #463 on, a toggle pressed by hand. So a new kind of change is a new member of
// `ExampleChange` and a case in `exampleRunAfter`, and nothing else.

/** A Challenge of the example: the Workspace's row shape, which holds everything the other two parts read. */
export type ExampleChallenge = ChallengeRow;

/** The example's Winnie, as it stands. */
export interface ExampleWinnie {
  name: string;
  createdAt: string;
  totalAccumulatedSeconds: number;
  totalRunningSince: string | null;
  /** The example is never given up (spec #165): the Winnie state reads its empty moment. */
  givenUpAt: null;
  firstCompletedAt: string | null;
  challenges: ExampleChallenge[];
}

/** The one state all three parts show. Nobody changes it in place: every change makes a new one. */
export interface ExampleRunState {
  winnie: ExampleWinnie;
  /** Which of the script's steps plays next, from 0. */
  step: number;
}

/** What can happen to the example's Winnie. */
export type ExampleChange
  /** A Challenge Timer starts, and the Total Timer with it. */
  = | { kind: "start"; id: string }
  /** A Counter moves by `by`, by the Counter's rule: reaching the Target wins the Challenge, and it counts on past it. */
    | { kind: "count"; id: string; by: number }
  /** A Challenge is Won: its timer stops, its Counter fills, and the Total Timer stops too once nothing runs. */
    | { kind: "win"; id: string }
  /** A Challenge Timer pauses, and the Total Timer too once nothing runs (#463). */
    | { kind: "pause"; id: string }
  /** A Won Challenge is Open again, by the server's rule (`unwinChallengeIn`): its timer is not restarted (#463). */
    | { kind: "unwin"; id: string }
  /** Pause Winnie: every running timer stops, and the ones that ran are kept for Start Winnie (#463). */
    | { kind: "pause-winnie" }
  /** Start Winnie: the timers Pause Winnie stopped run again, or else the first open Challenge (#463). */
    | { kind: "start-winnie" }
  /** Back to the sample, with the script at its start. */
    | { kind: "reset" };

/** One step of the script: a change, and how long the run waits after it before the next step. */
export interface ExampleStep {
  change: ExampleChange;
  /** Milliseconds until the next step. */
  wait: number;
}

/** How long the sample shows before the script's first step. */
export const EXAMPLE_LEAD_MS = 3_000;

const SECOND = 1_000;
/** A Won gets the time of the Overlay's WON! stamp before the next step (`overlay-paging.ts`: flip, stamp, travel). */
const AFTER_WON = 6 * SECOND;

/**
 * The script, played in a loop: the story of the handoff's (LandingPage.dc.html `SCRIPT`) and its step timing, told
 * with the sample of real runs (spec #565, #576). Overwatch, Pinned and running, is Won; Pratfall, Ready, starts and is
 * Won; Fortnite's and Trackmania Nations Forever's Counters count up to their Targets in steps of the clock, and the
 * last count wins each by the Counter's own rule; then Dead by Daylight is Won, which makes the Winnie Complete. The
 * wait after it plays the Complete entrance, and the sample starts again.
 */
export const EXAMPLE_SCRIPT: readonly ExampleStep[] = [
  {
    change: { kind: "win", id: "overwatch" },
    wait: AFTER_WON,
  },
  {
    change: { kind: "start", id: "pratfall" },
    wait: 4 * SECOND,
  },
  {
    change: { kind: "win", id: "pratfall" },
    wait: AFTER_WON,
  },
  {
    change: { kind: "start", id: "fortnite" },
    wait: 3 * SECOND,
  },
  {
    change: { kind: "count", id: "fortnite", by: 1 },
    wait: AFTER_WON,
  },
  {
    change: { kind: "start", id: "trackmania-nations-forever" },
    wait: 3 * SECOND,
  },
  {
    change: { kind: "count", id: "trackmania-nations-forever", by: 1 },
    wait: SECOND,
  },
  {
    change: { kind: "count", id: "trackmania-nations-forever", by: 1 },
    wait: SECOND,
  },
  {
    change: { kind: "count", id: "trackmania-nations-forever", by: 1 },
    wait: AFTER_WON,
  },
  {
    change: { kind: "start", id: "dead-by-daylight" },
    wait: 4 * SECOND,
  },
  {
    change: { kind: "win", id: "dead-by-daylight" },
    wait: 9 * SECOND,
  },
  {
    change: { kind: "reset" },
    wait: EXAMPLE_LEAD_MS,
  },
];

/** When the sample Winnie was made: the prototype's "Created 03.10.26". */
const MADE = "2026-10-03T18:00:00.000Z";

/**
 * The sample's Challenges, taken from real runs (spec #565, #576): id, game, Win Condition, seconds, and what differs
 * from an open one. What a Winnie holds is never translated, so the sample is the same in every language.
 */
const SAMPLE: readonly (Pick<ExampleChallenge, "id" | "game" | "spec" | "accumulatedSeconds"> & Partial<ExampleChallenge>)[] = [
  {
    id: "overwatch",
    game: "Overwatch",
    spec: "Quick Play Role Queue, two wins back to back",
    accumulatedSeconds: 6139,
    pinned: true,
  },
  {
    id: "fortnite",
    game: "Fortnite",
    spec: "Ranked Duos",
    accumulatedSeconds: 8024,
    count: 1,
    target: 2,
  },
  {
    id: "trackmania-nations-forever",
    game: "Trackmania Nations Forever",
    spec: "Beat 5 Fullspeed maps",
    accumulatedSeconds: 11112,
    count: 2,
    target: 5,
  },
  {
    id: "dead-by-daylight",
    game: "Dead by Daylight",
    spec: "Escape with 3+ survivors",
    accumulatedSeconds: 15696,
  },
  {
    id: "pratfall",
    game: "Pratfall",
    spec: "Beat Level 1 and 2",
    accumulatedSeconds: 0,
    status: "todo",
  },
  {
    id: "counter-strike-2",
    game: "Counter-Strike 2",
    spec: "Win a Competitive match",
    accumulatedSeconds: 6667,
    status: "won",
  },
  {
    id: "brotato",
    game: "Brotato",
    spec: "Win a run on Danger Nightmare (co-op mod)",
    accumulatedSeconds: 9445,
    status: "won",
  },
  {
    id: "teamfight-tactics",
    game: "Teamfight Tactics",
    spec: "Top 4 three times, then win a Normal game",
    accumulatedSeconds: 18533,
    status: "won",
  },
];

/** The Challenge whose timer runs in the sample. */
const SAMPLE_RUNNING = "overwatch";

const iso = (at: number) => new Date(at).toISOString();

/** The sample Winnie's name, which its made-up Share Link reads too. */
const EXAMPLE_NAME = "Kitty vs. the world";

/**
 * The sample Winnie: the handoff's "Kitty vs. the world" (LandingPage.dc.html `DATA` and `demo0`) with eight Challenges
 * from real runs, three of them Won, Overwatch Pinned and running and the Total Timer with it.
 *
 * @param at when the sample starts: its running timers run from then
 * @returns the state before the script's first step
 */
export function exampleRunSample(at: number): ExampleRunState {
  return {
    step: 0,
    winnie: {
      name: EXAMPLE_NAME,
      createdAt: MADE,
      totalAccumulatedSeconds: 74980,
      totalRunningSince: iso(at),
      givenUpAt: null,
      firstCompletedAt: null,
      challenges: SAMPLE.map((challenge, position) => ({
        winnieId: "example",
        // Each sample Challenge is a game of its own, with a Win Condition of its own
        gameId: challenge.id,
        winConditionId: challenge.id,
        status: "active",
        pinned: false,
        // Nobody plays the example (spec #481)
        allPlayers: false,
        position,
        target: 0,
        count: 0,
        losses: 0,
        // The example run is Standard (spec #698): nothing in a Run of its own
        runLosses: 0,
        runStartSeconds: 0,
        // The example run shows no notes (spec #566)
        note: null,
        resumeOnStart: false,
        createdAt: MADE,
        updatedAt: MADE,
        ...challenge,
        runningSince: challenge.id === SAMPLE_RUNNING
          ? iso(at)
          : null,
      })),
    },
  };
}

/**
 * One of the sample's Challenges, as the sample holds it before the script's first step: for a picture of the sample
 * outside the example run, such as How it works (#576).
 * @param id the Challenge's id in the sample, such as "fortnite"
 * @returns the Challenge; throws for an id the sample does not hold
 */
export function exampleSampleChallenge(id: string): ExampleChallenge {
  const found = exampleRunSample(0).winnie.challenges.find(challenge => challenge.id === id);
  if (!found)
    throw new Error(`The example run's sample has no Challenge "${id}"`);

  return found;
}

/**
 * A Challenge whose timer is stopped at `at`, its time banked.
 * @param challenge the Challenge, running or not
 * @param at when its timer stops, in milliseconds since the epoch
 * @returns the Challenge with every second it ran in its banked time
 */
function stopped(challenge: ExampleChallenge, at: number): ExampleChallenge {
  return {
    ...challenge,
    accumulatedSeconds: elapsedSeconds(challenge, at),
    runningSince: null,
  };
}

/**
 * The Winnie with one Challenge replaced, and its Total Timer and first completion brought in line: the Total Timer
 * stops once no open Challenge runs, and the first time every Challenge is Won is kept.
 * @param winnie the Winnie before
 * @param next the Challenge as it is from now on
 * @param at when it changed, in milliseconds since the epoch
 * @returns the Winnie after
 */
function withChallenge(winnie: ExampleWinnie, next: ExampleChallenge, at: number): ExampleWinnie {
  return withChallenges(winnie, winnie.challenges.map(challenge => challenge.id === next.id
    ? next
    : challenge), at);
}

/**
 * The Winnie with its Challenges as they are from now on, and its Total Timer and first completion brought in line: the
 * Total Timer runs while an open Challenge runs, and the first time every Challenge is Won is kept.
 * @param winnie the Winnie before
 * @param challenges its Challenges from now on, in the same order
 * @param at when they changed, in milliseconds since the epoch
 * @returns the Winnie after
 */
function withChallenges(winnie: ExampleWinnie, challenges: ExampleChallenge[], at: number): ExampleWinnie {
  const runs = challenges.some(challenge => challenge.status !== "won" && isRunning(challenge));
  const total: TimerStatus = { accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince };
  return {
    ...winnie,
    challenges,
    totalAccumulatedSeconds: runs
      ? winnie.totalAccumulatedSeconds
      : elapsedSeconds(total, at),
    totalRunningSince: runs
      ? winnie.totalRunningSince ?? iso(at)
      : null,
    firstCompletedAt: winnie.firstCompletedAt ?? (isWinnieComplete(challenges)
      ? iso(at)
      : null),
  };
}

/**
 * The state after a change, whoever asked for it: the script, or a toggle pressed by hand (#463). A change that does
 * not apply (the Challenge is Won already, or is not there) gives the state back as it was.
 *
 * @param state the state before
 * @param change what happens
 * @param at when it happens, in milliseconds since the epoch
 * @returns the state after; `state` itself is not touched
 */
export function exampleRunAfter(state: ExampleRunState, change: ExampleChange, at: number): ExampleRunState {
  switch (change.kind) {
    case "reset":
      return exampleRunSample(at);
    case "pause-winnie":
      return pausedWinnie(state, at);
    case "start-winnie":
      return startedWinnie(state, at);
  }

  const challenge = state.winnie.challenges.find(c => c.id === change.id);
  if (!challenge)
    return state;
  // Only the Counter and the un-win act on a Won Challenge.
  if (challenge.status === "won" && change.kind !== "count" && change.kind !== "unwin")
    return state;

  switch (change.kind) {
    case "start":
      if (isRunning(challenge))
        return state;
      return {
        ...state,
        // A Challenge started on its own makes Start Winnie forget what Pause Winnie stopped (`forgetPause`).
        winnie: withChallenges(state.winnie, state.winnie.challenges.map(c => c.id === challenge.id
          ? {
              ...c,
              status: "active",
              runningSince: iso(at),
              resumeOnStart: false,
            }
          : { ...c, resumeOnStart: false }), at),
      };
    case "pause":
      if (!isRunning(challenge))
        return state;
      return {
        ...state,
        winnie: withChallenge(state.winnie, stopped(challenge, at), at),
      };
    case "win":
      return {
        ...state,
        winnie: withChallenge(state.winnie, {
          ...stopped(challenge, at),
          status: "won",
          count: challenge.target > 0
            ? Math.max(challenge.count, challenge.target)
            : challenge.count,
          resumeOnStart: false,
        }, at),
      };
    case "unwin":
      if (challenge.status !== "won")
        return state;
      return {
        ...state,
        winnie: withChallenge(state.winnie, {
          ...challenge,
          status: challenge.accumulatedSeconds > 0
            ? "active"
            : "todo",
          count: challenge.target > 0
            ? Math.max(challenge.target - 1, 0)
            : challenge.count,
        }, at),
      };
    case "count": {
      const counted = countedChallenge(challenge, challenge.count + change.by);
      if (counted.count === challenge.count && counted.status === challenge.status)
        return state;
      const next = counted.status === "won"
        ? stopped(challenge, at)
        : challenge;
      return {
        ...state,
        winnie: withChallenge(state.winnie, {
          ...next,
          ...counted,
        }, at),
      };
    }
  }
}

/**
 * Pause Winnie (`stopWinnieTimer`): every running timer stops with its time banked and is kept for Start Winnie.
 * @param state the state before
 * @param at when it pauses, in milliseconds since the epoch
 * @returns the state after, or `state` when nothing runs
 */
function pausedWinnie(state: ExampleRunState, at: number): ExampleRunState {
  if (!state.winnie.totalRunningSince && !state.winnie.challenges.some(isRunning))
    return state;
  return {
    ...state,
    winnie: withChallenges(state.winnie, state.winnie.challenges.map(challenge => isRunning(challenge)
      ? {
          ...stopped(challenge, at),
          resumeOnStart: true,
        }
      : challenge), at),
  };
}

/**
 * Start Winnie (`startWinnieTimer`): the timers Pause Winnie stopped run again. Where it stopped none, the first open
 * Challenge in the Workspace's order starts, as the prototype's `onTotal` does: the example's Total Timer runs only
 * while a Challenge does.
 * @param state the state before
 * @param at when it starts, in milliseconds since the epoch
 * @returns the state after, or `state` when every Challenge is Won or something runs already
 */
function startedWinnie(state: ExampleRunState, at: number): ExampleRunState {
  const open = state.winnie.challenges.filter(challenge => challenge.status !== "won");
  if (!open.length || state.winnie.totalRunningSince || open.some(isRunning))
    return state;
  const marked = open.filter(challenge => challenge.resumeOnStart);
  const starts = new Set((marked.length
    ? marked
    : sortChallenges(open).slice(0, 1)).map(challenge => challenge.id));
  return {
    ...state,
    winnie: withChallenges(state.winnie, state.winnie.challenges.map(challenge => starts.has(challenge.id)
      ? {
          ...challenge,
          status: "active",
          runningSince: iso(at),
          resumeOnStart: false,
        }
      : { ...challenge, resumeOnStart: false }), at),
  };
}

/**
 * Plays the script's next step on a state, which need not be one the script made: a visitor may have changed it by
 * hand, and a step that no longer applies then changes nothing. After the last step the script starts over.
 *
 * @param state the state before
 * @param at when the step plays, in milliseconds since the epoch
 * @returns the state after, and how long to wait before the step after it
 */
export function exampleRunStep(state: ExampleRunState, at: number): { state: ExampleRunState; wait: number } {
  const { change, wait } = EXAMPLE_SCRIPT[state.step % EXAMPLE_SCRIPT.length]!;
  const after = exampleRunAfter(state, change, at);
  return {
    state: change.kind === "reset"
      ? after
      : { ...after, step: (state.step + 1) % EXAMPLE_SCRIPT.length },
    wait,
  };
}

/**
 * The example run as a function of the step number: the sample with the script's first `step` steps played, each at
 * its own time.
 *
 * @param step how many steps have played, from 0 (the sample) to the script's length (the sample again)
 * @param start when the sample starts, in milliseconds since the epoch
 * @returns the state at that step
 */
export function exampleRunAt(step: number, start = 0): ExampleRunState {
  let state = exampleRunSample(start);
  let at = start + EXAMPLE_LEAD_MS;
  for (let played = 0; played < step; played++) {
    const next = exampleRunStep(state, at);
    state = next.state;
    at += next.wait;
  }
  return state;
}

/**
 * Whether a change is the round's first Complete, which the Workspace card and an open Shared View part celebrate
 * (#608): the Winnie had no first completion before it and has one after. A reset gives the sample, which has none, so
 * every round celebrates once, whether the script's last Won or the visitor's own made the Winnie Complete; a Won
 * un-won and Won again in the same round keeps the first completion and celebrates nothing.
 *
 * @param before the state before the change
 * @param after the state after it
 * @returns true when the change made the round's first Complete
 */
export function exampleCelebrates(before: ExampleRunState, after: ExampleRunState): boolean {
  return before.winnie.firstCompletedAt === null && after.winnie.firstCompletedAt !== null;
}

/** What the Workspace card's summary and rows read of the state. */
export interface ExampleWorkspaceCard {
  name: string;
  /** The Winnie state */
  state: WinnieState;
  /** The Total Timer */
  total: TimerStatus;
  /** Won Challenges */
  won: number;
  /** All Challenges */
  challengeCount: number;
  /** The Challenges in the Workspace's order: Pinned, open, Won */
  challenges: ExampleChallenge[];
}

/**
 * The Workspace card's reading of the state.
 *
 * @param state what the run shows now
 * @returns what `WinnieSummary` and the Challenge rows take
 */
export function exampleWorkspaceCard(state: ExampleRunState): ExampleWorkspaceCard {
  const { winnie } = state;
  return {
    name: winnie.name,
    state: winnieState(winnie),
    total: { accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince },
    won: winnie.challenges.filter(challenge => challenge.status === "won").length,
    challengeCount: winnie.challenges.length,
    challenges: sortChallenges(winnie.challenges),
  };
}

/** What the Overlay part reads of the state: the card's Winnie, and what a snapshot comparison reads of it. */
export interface ExampleOverlayCard extends Omit<OverlayCardWinnie, "challenges"> {
  /** When every Challenge was first Won, or null: the Complete entrance plays once */
  firstCompletedAt: string | null;
  /** The Challenges in the Workspace's order */
  challenges: ExampleChallenge[];
}

/**
 * The Overlay part's reading of the state: the Winnie as a share payload carries it to the Overlay's card.
 *
 * @param state what the run shows now
 * @returns the card's Winnie, its Challenges in the Workspace's order
 */
export function exampleOverlayCard(state: ExampleRunState): ExampleOverlayCard {
  const { winnie } = state;
  return {
    name: winnie.name,
    totalAccumulatedSeconds: winnie.totalAccumulatedSeconds,
    totalRunningSince: winnie.totalRunningSince,
    givenUpAt: winnie.givenUpAt,
    firstCompletedAt: winnie.firstCompletedAt,
    challenges: sortChallenges(winnie.challenges),
  };
}

/**
 * The Shared View part's reading of the state: the Winnie as a share payload carries it.
 *
 * @param state what the run shows now
 * @returns the snapshot's Winnie, its Challenges in the Workspace's order
 */
export function exampleSharedView(state: ExampleRunState): SharedWinnie {
  const { winnie } = state;
  return {
    name: winnie.name,
    // The Example run tracks no Losses (#618)
    trackLosses: false,
    // The example run has no Briefing (spec #763)
    briefing: null,
    createdAt: winnie.createdAt,
    totalAccumulatedSeconds: winnie.totalAccumulatedSeconds,
    totalRunningSince: winnie.totalRunningSince,
    givenUpAt: winnie.givenUpAt,
    firstCompletedAt: winnie.firstCompletedAt,
    challenges: sortChallenges(winnie.challenges),
  };
}

/** The share code the example's address bar shows: made up, in the form of every real one. */
const EXAMPLE_SHARE_CODE = "x7k2qp";

/**
 * The address in the Shared View part's address bar (#191): the real Share Link (ADR 0009) of the sample Winnie with
 * the made-up code. Text only: nothing copies it and nothing links to it.
 *
 * @returns the site's address and the Shared View's path
 */
export function exampleShareAddress(): string {
  return `${SITE_HOST}${sharePath({ name: EXAMPLE_NAME, shareCode: EXAMPLE_SHARE_CODE })}`;
}

/** The two parts the disclosure under the Workspace card can show (#530). */
export type ExamplePart = "overlay" | "shared";

/** What the disclosure under the Workspace card shows: nothing, or one of the two parts. */
export type ExampleDisclosure = "closed" | ExamplePart;

/**
 * The disclosure's rule (#530): a press opens its part, swaps the other one for it, or closes it when it is on show.
 *
 * @param shown what the disclosure shows now
 * @param pressed the part whose button was pressed
 * @returns what it shows after the press
 */
export function exampleDisclosureAfter(shown: ExampleDisclosure, pressed: ExamplePart): ExampleDisclosure {
  return shown === pressed
    ? "closed"
    : pressed;
}

/** Which clip of the game footage behind the example's Overlay is on show, and which one is loaded ahead of it, by their place. */
export interface ExampleFootage {
  shown: number;
  /** The one that comes next, loaded while the shown one plays; null when nothing comes next. */
  next: number | null;
}

/**
 * The order the footage plays its clips in (#531, #577): every clip once, shuffled (Fisher-Yates), so no clip comes
 * twice before all were played. The player keeps one order per page load and plays it round after round; the
 * randomness comes in as an argument so a test can pin it.
 *
 * @param count how many clips there are
 * @param random a function like `Math.random`: a number from 0 up to, not including, 1
 * @returns the clips' places, in the order they play
 */
export function exampleFootageOrder(count: number, random: () => number): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

/**
 * The footage's rule (#577): each clip plays once through, for its recorded length, and when it ends the next one fades
 * in over it, in order and round again, with the next one loaded ahead. Held, as under reduced motion, the first one
 * stays and nothing else is loaded. The places are those of the play order (`exampleFootageOrder`), not of the clips
 * themselves.
 *
 * @param elapsed milliseconds since the footage started
 * @param durations each clip's length in milliseconds, in the play order; at least one
 * @param held true when the footage must not move
 * @returns the shown clip and the next one
 */
export function exampleFootageAt(elapsed: number, durations: readonly number[], held: boolean): ExampleFootage {
  const count = durations.length;
  if (held || count < 2)
    return { shown: 0, next: null };
  const round = durations.reduce((sum, duration) => sum + duration, 0);
  let left = Math.max(elapsed, 0) % round;
  let shown = 0;
  while (left >= durations[shown]!) {
    left -= durations[shown]!;
    shown++;
  }
  return { shown, next: (shown + 1) % count };
}
