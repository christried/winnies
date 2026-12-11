import type { ChallengeStatus } from "../../shared/constants";
import type { GauntletLives } from "../../shared/utils/gauntlet";
import type { TimerStatus } from "../../shared/utils/timer";
import type { Translate } from "./translate";
import { runTimer } from "../../shared/utils/gauntlet";
import { hasStarted } from "../../shared/utils/timer";

// The Reset as the Workspace words it (spec #698, #735, frame 25f): the last-Life dialog's lines, with this Winnie's
// names, and the note the Reset leaves under the card, which the live region says too. Whether the new Run has been
// played, which ends the note. Pure, so a node test runs it in both languages.

/** A Gauntlet as the Reset's words read it. */
export interface ResetWinnie extends GauntletLives {
  /** The Run the Reset would end */
  runNumber: number;
  /** The server's word that the Run has been played (In order's lock, #739) */
  runPlayed: boolean;
  /** Players is on: the Players stay where they stand */
  playersOn: boolean;
  /** The Total Timer runs: it runs on through the Reset */
  totalRunningSince: string | Date | null;
  challenges: (TimerStatus & {
    id: string;
    game: string;
    status: ChallengeStatus;
    count: number;
    runLosses: number;
    runStartSeconds: number;
  })[];
}

/** The last-Life dialog's words (frame 25f). */
export interface LastLifeDialog {
  title: string;
  /** "This ends Run 4 and resets everything." */
  body: string;
  /** "This can't be undone.", muted after the body */
  undoable: string;
  /** What the Reset resets, one line each */
  resets: string[];
  /** What stays, one line each */
  stays: string[];
  /** The held confirm: "End Run 4" */
  action: string;
}

/**
 * What the last-Life dialog says before the Reset: what resets (the Won Challenges that open again, by name when there
 * is one, the Counters, the Challenge Timers, the Lives and the next Run) and what stays (the totals, the Total Timer,
 * Notes, Pinned and the order, and the Players where they stand while Players is on).
 * @param winnie the Gauntlet as it stands before the Loss
 * @param t the reader's translate function
 * @returns the dialog's words
 */
export function lastLifeDialog(winnie: ResetWinnie, t: Translate): LastLifeDialog {
  const run = winnie.runNumber;
  const next = run + 1;
  const won = winnie.challenges.filter(c => c.status === "won");
  const reopens = won.length === 1
    ? [
        t("workspace.reset.dialog.reopensOne", { game: won[0]!.game }),
      ]
    : won.length > 1
      ? [
          t("workspace.reset.dialog.reopens", { count: won.length }, won.length),
        ]
      : [];
  return {
    title: t("workspace.reset.dialog.title"),
    body: t("workspace.reset.dialog.body", { run }),
    undoable: t("workspace.reset.dialog.undoable"),
    resets: [
      ...reopens,
      t("workspace.reset.dialog.counters"),
      t("workspace.reset.dialog.timers"),
      winnie.livesPerChallenge
        ? t("workspace.reset.dialog.livesAgainPerChallenge", { lives: winnie.lives, run: next }, winnie.lives)
        : t("workspace.reset.dialog.livesAgain", { lives: winnie.lives, run: next }, winnie.lives),
    ],
    stays: [
      t("workspace.reset.dialog.totals"),
      winnie.totalRunningSince === null
        ? t("workspace.reset.dialog.totalTimer")
        : t("workspace.reset.dialog.totalTimerRunning"),
      t("workspace.reset.dialog.order"),
      ...(winnie.playersOn
        ? [
            t("workspace.reset.dialog.players"),
          ]
        : []),
    ],
    action: t("workspace.reset.dialog.action", { run }),
  };
}

/** A Reset as its note tells it. */
export interface ResetTold {
  /** The Run it ended */
  endedRun: number;
  /** The game of the Challenge whose Loss took the last Life; null when it is not known (gone meanwhile) */
  game: string | null;
}

/** What the note under the card says: its title and its line under it, and the live region's sentence. */
export interface ResetNote {
  /** "Run 4 is over. Elden Ring took the last Life." */
  title: string;
  /** What was reset and that the next Run has begun */
  body: string;
  /** Both, in one message, for the live region */
  announced: string;
}

/**
 * What the note under the card says after a Reset (frame 25f), and the live region with it: which Run ended, which
 * Challenge took the last Life, what was reset and that the next Run has begun (Chris's call on #698: it begins at the
 * Reset, not at the next timer, as the frame has it).
 * @param reset the Run it ended and the game that took the last Life
 * @param t the reader's translate function
 * @returns the note's words
 */
export function resetNote(reset: ResetTold, t: Translate): ResetNote {
  const values = { run: reset.endedRun, next: reset.endedRun + 1 };
  return reset.game === null
    ? {
        title: t("workspace.reset.noteTitleNoGame", values),
        body: t("workspace.reset.noteBody", values),
        announced: t("workspace.reset.noteNoGame", values),
      }
    : {
        title: t("workspace.reset.noteTitle", { ...values, game: reset.game }),
        body: t("workspace.reset.noteBody", values),
        announced: t("workspace.reset.note", { ...values, game: reset.game }),
      };
}

/**
 * Whether the Run has been played since it began: a Challenge Timer started, a Won, a Counter moved or a Loss recorded
 * (spec #698's "played"). The server says so once it marks it (#739); until then it reads off the rows. A Reset's note
 * goes once it is.
 * @param winnie the Gauntlet as it stands
 * @returns true once anything of the Run has been played
 */
export function runIsPlayed(winnie: Pick<ResetWinnie, "runPlayed" | "challenges">): boolean {
  return winnie.runPlayed || winnie.challenges.some(challenge => challenge.status === "won"
    || challenge.count > 0
    || challenge.runLosses > 0
    || hasStarted(runTimer(challenge, challenge.runStartSeconds)));
}
