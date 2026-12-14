// Chris's old Winnies, once (#601): what the CSV export of the review sheet "Winnies import" holds, read into the Winnies
// and Challenges the import writes (`write.ts`). Pure: no database, so the rules are tested on their own (`plan.test.ts`).
// The sheet and its CSV are Chris's own data and never come into the repo.
import { MAX_CHALLENGE_TEXT_LENGTH, MAX_CHALLENGES_PER_WINNIE, MAX_NOTE_LENGTH, MAX_TARGET, MAX_WINNIE_NAME_LENGTH, MIN_TARGET } from "../../shared/constants";

/** A Challenge as the import writes it. */
export interface PlannedChallenge {
  game: string;
  spec: string;
  target: number;
  count: number;
  won: boolean;
  accumulatedSeconds: number;
  losses: number;
  note: string | null;
}

/**
 * A Winnie as the import writes it: Complete when every Challenge is Won, else Given up on the evening it was played,
 * since the old Winnies are not played any more (#601); nothing runs.
 */
export interface PlannedWinnie {
  name: string;
  // The evening it was played: its Last played and its creation
  playedOn: Date;
  totalAccumulatedSeconds: number;
  complete: boolean;
  trackLosses: boolean;
  challenges: PlannedChallenge[];
}

/** What the CSV comes to: the Winnies to write, or every row's problem and nothing to write. */
export type Plan = { winnies: PlannedWinnie[]; skippedRows: number } | { problems: string[] };

// The review sheet's columns, found by the start of their headers
const COLUMNS = {
  import: "Import",
  winnie: "Winnie",
  playedOn: "Played on",
  game: "Game",
  spec: "Win Condition",
  target: "Target",
  won: "Won",
  timer: "Challenge Timer",
  losses: "Losses",
  total: "Total Timer",
  note: "Notes",
} as const;

type Column = keyof typeof COLUMNS;

/**
 * Splits a CSV text (RFC 4180: quoted fields, doubled quotes, line breaks inside quotes) into rows of fields.
 * @param text the CSV
 * @returns its rows, the empty last line left out
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (quoted) {
      if (char === "\"" && text[i + 1] === "\"") {
        field += "\"";
        i++;
      }
      else if (char === "\"") {
        quoted = false;
      }
      else {
        field += char;
      }
    }
    else if (char === "\"") {
      quoted = true;
    }
    else if (char === ",") {
      row.push(field);
      field = "";
    }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n")
        i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    }
    else {
      field += char;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/**
 * Reads "h:mm" into seconds.
 * @param text the time
 * @returns the seconds, or null when it is no "h:mm"
 */
export function hoursMinutes(text: string): number | null {
  const match = /^(\d+):([0-5]\d)$/.exec(text);
  return match
    ? (Number(match[1]) * 60 + Number(match[2])) * 60
    : null;
}

/**
 * Reads the review sheet's CSV export into the Winnies to import. A row whose Import is "no" stays out. The rows of one
 * Winnie (same name) share its evening and its Total Timer, which is the sum of its Challenge Timers unless a row gives
 * one. Any row that breaks a rule makes the whole plan a list of problems, so nothing half is written.
 * @param csv the CSV text, its first row the headers
 * @returns the plan
 */
export function planImport(csv: string): Plan {
  const [headers, ...rows] = parseCsv(csv);
  const problems: string[] = [];
  const index = {} as Record<Column, number>;
  for (const [column, header] of Object.entries(COLUMNS) as [Column, string][]) {
    const at = (headers ?? []).findIndex(name => name.trim().startsWith(header));
    if (at < 0)
      problems.push(`No column "${header}"`);
    index[column] = at;
  }
  if (problems.length > 0)
    return { problems };

  const byName = new Map<string, PlannedWinnie & { givenTotal: number | null }>();
  let skippedRows = 0;

  rows.forEach((row, at) => {
    const line = at + 2;
    const cell = (column: Column) => (row[index[column]] ?? "").trim();
    if (row.every(field => field.trim() === ""))
      return;
    const problem = (text: string) => problems.push(`Row ${line}: ${text}`);

    const take = cell("import").toLowerCase();
    if (take === "no") {
      skippedRows++;
      return;
    }
    if (take !== "yes") {
      problem(`Import is "${cell("import")}", not yes or no`);
      return;
    }

    const name = cell("winnie");
    if (name === "" || name.length > MAX_WINNIE_NAME_LENGTH)
      problem(`the Winnie's name must be 1 to ${MAX_WINNIE_NAME_LENGTH} characters`);

    const playedOnText = cell("playedOn");
    const playedOn = /^\d{4}-\d{2}-\d{2}$/.test(playedOnText)
      ? new Date(`${playedOnText}T12:00:00Z`)
      : null;
    if (!playedOn || Number.isNaN(playedOn.getTime()))
      problem(`Played on "${playedOnText}" is no YYYY-MM-DD`);

    const game = cell("game");
    if (game === "" || game.length > MAX_CHALLENGE_TEXT_LENGTH)
      problem(`the game must be 1 to ${MAX_CHALLENGE_TEXT_LENGTH} characters`);
    const spec = cell("spec");
    if (spec.length > MAX_CHALLENGE_TEXT_LENGTH)
      problem(`the Win Condition must be at most ${MAX_CHALLENGE_TEXT_LENGTH} characters`);

    const targetText = cell("target");
    const target = targetText === ""
      ? 0
      : Number(targetText);
    if (targetText !== "" && !(Number.isInteger(target) && target >= MIN_TARGET && target <= MAX_TARGET))
      problem(`the Target "${targetText}" is no whole number from ${MIN_TARGET} to ${MAX_TARGET}`);

    const wonText = cell("won").toLowerCase();
    if (wonText !== "yes" && wonText !== "no")
      problem(`Won is "${cell("won")}", not yes or no`);
    const won = wonText === "yes";

    const accumulatedSeconds = hoursMinutes(cell("timer"));
    if (accumulatedSeconds === null)
      problem(`the Challenge Timer "${cell("timer")}" is no h:mm`);

    const lossesText = cell("losses");
    const losses = lossesText === ""
      ? 0
      : Number(lossesText);
    if (!(Number.isInteger(losses) && losses >= 0))
      problem(`the Losses "${lossesText}" are no whole number`);

    const totalText = cell("total");
    const givenTotal = totalText === ""
      ? null
      : hoursMinutes(totalText);
    if (totalText !== "" && givenTotal === null)
      problem(`the Total Timer "${totalText}" is no h:mm`);

    const note = cell("note");
    if (note.length > MAX_NOTE_LENGTH)
      problem(`the Notes must be at most ${MAX_NOTE_LENGTH} characters`);

    let winnie = byName.get(name);
    if (!winnie) {
      winnie = {
        name,
        playedOn: playedOn!,
        totalAccumulatedSeconds: 0,
        complete: false,
        trackLosses: false,
        challenges: [],
        givenTotal: null,
      };
      byName.set(name, winnie);
    }
    else if (playedOn && winnie.playedOn?.getTime() !== playedOn.getTime()) {
      problem(`"${name}" was played on ${playedOnText} here and on another day in an earlier row`);
    }
    if (givenTotal !== null) {
      if (winnie.givenTotal !== null && winnie.givenTotal !== givenTotal)
        problem(`"${name}" has two different Total Timers`);
      winnie.givenTotal = givenTotal;
    }

    winnie.challenges.push({
      game,
      spec,
      target,
      // A Won Counter has reached its Target
      count: won ? target : 0,
      won,
      accumulatedSeconds: accumulatedSeconds ?? 0,
      losses,
      note: note === ""
        ? null
        : note,
    });
  });

  const winnies = [
    ...byName.values(),
  ].map(({ givenTotal, ...winnie }) => {
    if (winnie.challenges.length > MAX_CHALLENGES_PER_WINNIE)
      problems.push(`"${winnie.name}" has ${winnie.challenges.length} Challenges, more than ${MAX_CHALLENGES_PER_WINNIE}`);
    return {
      ...winnie,
      totalAccumulatedSeconds: givenTotal ?? winnie.challenges.reduce((sum, challenge) => sum + challenge.accumulatedSeconds, 0),
      complete: winnie.challenges.every(challenge => challenge.won),
      trackLosses: winnie.challenges.some(challenge => challenge.losses > 0),
    };
  });

  return problems.length > 0
    ? { problems }
    : { winnies, skippedRows };
}
