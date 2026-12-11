import type { Language } from "../../shared/constants";
import type { CurrentRun, EndedRun, RunPart } from "../../shared/utils/runs";
import type { Translate } from "./translate";
import { DATE_LOCALES } from "../../shared/constants";
import { wonInRun } from "../../shared/utils/runs";
import { formatDuration } from "../../shared/utils/timer";

// Runs as the Workspace and the Shared View word it (spec #698, #736, frame 25g): the dialog's subtitle, each Run's
// card and a Challenge's part on a phone. Pure, so a node test runs it in both languages.

/** When a Run ended, short: "10 Dec, 21:14" ("Dec 10, 21:14" in frame 25g), in the reader's language. */
const ENDED_FORMAT: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
};

/** A Run's card's words. */
export interface RunCardWords {
  /** "Run 3" */
  title: string;
  /** Under the title: how it ended, or the current Run's Lives */
  meta: string;
  /** "2 / 4 won" */
  won: string;
  /** The names of the button that shows and hides its Challenges */
  show: string;
  hide: string;
}

/**
 * The dialog's subtitle: the Winnie, the Gauntlet and its Lives, and on the Shared View that it is View only.
 * @param t the reader's translate function
 * @param winnie the Gauntlet
 * @param winnie.name its name
 * @param winnie.lives its Lives
 * @param winnie.livesPerChallenge whether each Challenge has them
 * @param viewOnly Runs is read on the Shared View
 * @returns "Kitty vs. the world · Gauntlet, 5 Lives"
 */
export function runsSubtitle(t: Translate, winnie: { name: string; lives: number; livesPerChallenge: boolean }, viewOnly: boolean): string {
  const values = { name: winnie.name, lives: winnie.lives };
  if (winnie.livesPerChallenge) {
    return viewOnly
      ? t("runs.subtitlePerChallengeViewOnly", values, winnie.lives)
      : t("runs.subtitlePerChallenge", values, winnie.lives);
  }
  return viewOnly
    ? t("runs.subtitleViewOnly", values, winnie.lives)
    : t("runs.subtitle", values, winnie.lives);
}

/**
 * The words every Run's card shares.
 * @param t the reader's translate function
 * @param run a Run, ended or current
 * @returns its title, "2 / 4 won" and its toggle's names
 */
function cardWords(t: Translate, run: EndedRun | CurrentRun): Omit<RunCardWords, "meta"> {
  return {
    title: t("runs.run", { run: run.number }),
    won: t("runs.won", wonInRun(run)),
    show: t("runs.show", { run: run.number }),
    hide: t("runs.hide", { run: run.number }),
  };
}

/**
 * An ended Run's card: which game ended it and when.
 * @param t the reader's translate function
 * @param language the reader's language, which writes the moment
 * @param run a Run that has ended
 * @param timeZone the time zone the moment is read in; the reader's own unless given
 * @returns its words
 */
export function endedRunCard(t: Translate, language: Language, run: EndedRun, timeZone?: string): RunCardWords {
  const when = new Date(run.endedAt).toLocaleString(DATE_LOCALES[language], { ...ENDED_FORMAT, timeZone });
  return {
    ...cardWords(t, run),
    meta: t("runs.endedBy", { game: run.endedBy, when }),
  };
}

/**
 * The current Run's card: the pool's Lives left, or Per Challenge the Lives each Challenge has.
 * @param t the reader's translate function
 * @param run the Run under way
 * @param lives the Gauntlet's Lives
 * @param lives.lives how many a Run can take
 * @param lives.livesPerChallenge whether each Challenge has them
 * @returns its words
 */
export function currentRunCard(t: Translate, run: CurrentRun, lives: { lives: number; livesPerChallenge: boolean }): RunCardWords {
  return {
    ...cardWords(t, run),
    meta: lives.livesPerChallenge || run.livesLeft === null
      ? t("runs.perChallenge", { lives: lives.lives }, lives.lives)
      : t("runs.livesLeft", { left: run.livesLeft, lives: lives.lives }, lives.lives),
  };
}

/**
 * A Challenge's time and Losses in a Run on one line, as a phone shows them under its game.
 * @param t the reader's translate function
 * @param part its part in the Run
 * @returns "Time 31:12 · 3 Losses"
 */
export function runPartLine(t: Translate, part: Pick<RunPart, "seconds" | "losses">): string {
  return t("runs.part", {
    time: formatDuration(part.seconds),
    losses: part.losses,
  }, part.losses);
}
