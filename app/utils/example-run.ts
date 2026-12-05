import type { TimerStatus } from "../../shared/utils/timer";
import type { WinnieState } from "../../shared/utils/winnie-state";
import type { ChallengeRow } from "../stores/winnies";
import type { OverlayCardWinnie } from "./overlay-card";
import type { SharedWinnie } from "./shared-view";
import { countedChallenge } from "../../shared/utils/counter";
import { sortChallenges } from "../../shared/utils/sort-challenge";
import { elapsedSeconds, isRunning } from "../../shared/utils/timer";
import { isWinnieComplete } from "../../shared/utils/winnie-completion";
import { winnieState } from "../../shared/utils/winnie-state";
import { SITE_HOST } from "./site-links";

// The Landing's example run (#462, spec #456, frame 19a): a script, not a Winnie. Everything here is pure, with no
// clock, no Vue and no request in it: the sample Winnie of the handoff (LandingPage.dc.html `DATA`), the changes that
// can happen to it, the script that plays them, and what each of the three parts reads of the one state. Time comes in
// as a number, in milliseconds since the epoch; `useExampleRun` hands in the surface clock's.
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
  /** A Counter moves by `by`, by the Counter's rule: clamped, and reaching the Target wins the Challenge. */
    | { kind: "count"; id: string; by: number }
  /** A Challenge is Won: its timer stops, its Counter fills, and the Total Timer stops too once nothing runs. */
    | { kind: "win"; id: string }
  /** A Challenge Timer pauses, and the Total Timer too once nothing runs (#463). */
    | { kind: "pause"; id: string }
  /** A Won Challenge is Open again, by the server's rule (`unwinChallenge`): its timer is not restarted (#463). */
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
 * The script (LandingPage.dc.html `SCRIPT`), played in a loop. Where the prototype counts a Counter up in its own
 * timer and then wins the Challenge, the script counts in steps of the clock and the last count reaches the Target,
 * which wins the Challenge by the Counter's own rule.
 */
export const EXAMPLE_SCRIPT: readonly ExampleStep[] = [
  {
    change: { kind: "win", id: "elden-ring" },
    wait: AFTER_WON,
  },
  {
    change: { kind: "start", id: "celeste" },
    wait: 4 * SECOND,
  },
  {
    change: { kind: "win", id: "celeste" },
    wait: AFTER_WON,
  },
  {
    change: { kind: "start", id: "cuphead" },
    wait: 3 * SECOND,
  },
  {
    change: { kind: "count", id: "cuphead", by: 2 },
    wait: SECOND,
  },
  {
    change: { kind: "count", id: "cuphead", by: 2 },
    wait: SECOND,
  },
  {
    change: { kind: "count", id: "cuphead", by: 2 },
    wait: SECOND,
  },
  {
    change: { kind: "count", id: "cuphead", by: 1 },
    wait: AFTER_WON,
  },
  {
    change: { kind: "start", id: "super-mario-64" },
    wait: 3 * SECOND,
  },
  {
    change: { kind: "count", id: "super-mario-64", by: 9 },
    wait: SECOND,
  },
  {
    change: { kind: "count", id: "super-mario-64", by: 8 },
    wait: SECOND,
  },
  {
    change: { kind: "count", id: "super-mario-64", by: 8 },
    wait: SECOND,
  },
  {
    change: { kind: "count", id: "super-mario-64", by: 8 },
    wait: AFTER_WON,
  },
  {
    change: { kind: "start", id: "dark-souls-3" },
    wait: 4 * SECOND,
  },
  {
    change: { kind: "win", id: "dark-souls-3" },
    wait: 9 * SECOND,
  },
  {
    change: { kind: "reset" },
    wait: EXAMPLE_LEAD_MS,
  },
];

/** When the sample Winnie was made: the prototype's "Created 03.10.26". */
const MADE = "2026-10-03T18:00:00.000Z";

/** The sample's Challenges as the prototype lists them: id, game, Win Condition, seconds, and what differs from an open one. */
const SAMPLE: readonly (Pick<ExampleChallenge, "id" | "game" | "spec" | "accumulatedSeconds"> & Partial<ExampleChallenge>)[] = [
  {
    id: "elden-ring",
    game: "Elden Ring",
    spec: "Malenia, no summons",
    accumulatedSeconds: 11564,
    pinned: true,
  },
  {
    id: "super-mario-64",
    game: "Super Mario 64",
    spec: "All stars",
    accumulatedSeconds: 14470,
    count: 87,
    target: 120,
  },
  {
    id: "cuphead",
    game: "Cuphead",
    spec: "Expert, every boss",
    accumulatedSeconds: 6482,
    count: 12,
    target: 19,
  },
  {
    id: "celeste",
    game: "Celeste",
    spec: "Farewell, golden strawberry",
    accumulatedSeconds: 0,
    status: "todo",
  },
  {
    id: "dark-souls-3",
    game: "Dark Souls III",
    spec: "Soul Level 1 Nameless King",
    accumulatedSeconds: 8431,
  },
  {
    id: "hollow-knight",
    game: "Hollow Knight",
    spec: "Pantheon of Hallownest",
    accumulatedSeconds: 4509,
    status: "won",
  },
  {
    id: "hades",
    game: "Hades",
    spec: "Heat 16 clear",
    accumulatedSeconds: 3160,
    status: "won",
  },
  {
    id: "tetris-effect",
    game: "Tetris Effect",
    spec: "150 lines, Marathon",
    accumulatedSeconds: 2511,
    count: 150,
    target: 150,
    status: "won",
  },
];

/** The Challenge whose timer runs in the sample. */
const SAMPLE_RUNNING = "elden-ring";

const iso = (at: number) => new Date(at).toISOString();

/**
 * The sample Winnie (LandingPage.dc.html `DATA` and `demo0`): "Kitty vs. the world", eight Challenges, three of them
 * Won, Elden Ring running and the Total Timer with it.
 *
 * @param at when the sample starts: its running timers run from then
 * @returns the state before the script's first step
 */
export function exampleRunSample(at: number): ExampleRunState {
  return {
    step: 0,
    winnie: {
      name: "Kitty vs. the world",
      createdAt: MADE,
      totalAccumulatedSeconds: 52327,
      totalRunningSince: iso(at),
      firstCompletedAt: null,
      challenges: SAMPLE.map((challenge, position) => ({
        winnieId: "example",
        status: "active",
        pinned: false,
        position,
        target: 0,
        count: 0,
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
            ? challenge.target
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
    createdAt: winnie.createdAt,
    totalAccumulatedSeconds: winnie.totalAccumulatedSeconds,
    totalRunningSince: winnie.totalRunningSince,
    firstCompletedAt: winnie.firstCompletedAt,
    challenges: sortChallenges(winnie.challenges),
  };
}

/** The Share Link slug the example's address bar shows: made up, and a UUID as every real one is. No Winnie has it. */
const EXAMPLE_SHARE_SLUG = "4b1d7e52-9c3a-4f6e-8a21-d05c7b9e3f14";

/**
 * The address in the Shared View part's address bar (#191): the real Share Link format with the made-up slug, cut short.
 * Text only: nothing copies it and nothing links to it.
 *
 * @returns the site's address, `/shared/` and the slug's first two groups with an ellipsis
 */
export function exampleShareAddress(): string {
  return `${SITE_HOST}/shared/${EXAMPLE_SHARE_SLUG.slice(0, 13)}…`;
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

/** How long each screenshot behind the example's Overlay shows before the next one fades in (#531). */
export const EXAMPLE_SCREENSHOT_MS = 10_000;

/** Which screenshot behind the example's Overlay is on show, and which one is loaded ahead of it, by their place. */
export interface ExampleScreenshots {
  shown: number;
  /** The one that comes next, loaded while the shown one shows; null when nothing comes next. */
  next: number | null;
}

/**
 * The order the slideshow shows its pictures in (#531): every picture once, shuffled (Fisher-Yates), so no picture
 * comes twice before all were shown. The slideshow keeps one order per page load and plays it round after round; the
 * randomness comes in as an argument so a test can pin it.
 *
 * @param count how many screenshots there are
 * @param random a function like `Math.random`: a number from 0 up to, not including, 1
 * @returns the pictures' places, in the order they show
 */
export function exampleScreenshotOrder(count: number, random: () => number): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

/**
 * The slideshow's rule (#531): one screenshot every 10 seconds, in order and round again, with the next one loaded
 * ahead. Held, as under reduced motion, the first one stays and nothing else is loaded. The places are those of the
 * show's order (`exampleScreenshotOrder`), not of the pictures themselves.
 *
 * @param elapsed milliseconds since the slideshow started
 * @param count how many screenshots there are, at least 1
 * @param held true when the slideshow must not move
 * @returns the shown screenshot and the next one
 */
export function exampleScreenshotsAt(elapsed: number, count: number, held: boolean): ExampleScreenshots {
  if (held || count < 2)
    return { shown: 0, next: null };
  const shown = Math.floor(Math.max(elapsed, 0) / EXAMPLE_SCREENSHOT_MS) % count;
  return { shown, next: (shown + 1) % count };
}
