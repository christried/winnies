import type { ChallengeStatus } from "#shared/constants";
import { sortChallenges } from "#shared/utils/sort-challenge";
import { hasStarted } from "#shared/utils/timer";

// The comparison of two snapshots of a Share Link (#434, spec #432 "The snapshot comparison"): one pure function the
// Shared View and the Overlay both read, so both see the same changes, Wons and first completion.

/** A Challenge as the share payload carries it. */
export interface SnapshotChallenge {
  id: string;
  game: string;
  /** The Win Condition. */
  spec: string;
  /** The Owner's Note, null for none (#581). */
  note: string | null;
  status: ChallengeStatus;
  pinned: boolean;
  position: number;
  target: number;
  count: number;
  /** Its Losses (#620), changed only while its Winnie tracks them. */
  losses: number;
  accumulatedSeconds: number;
  runningSince: string | Date | null;
}

/** The Winnie of one share payload. */
export interface Snapshot {
  name: string;
  firstCompletedAt: string | Date | null;
  /** When the Owner gave it up, null unless it is Given up (spec #165); a payload without it reads as not Given up. */
  givenUpAt?: string | Date | null;
  /** A Gauntlet's current Run (spec #698); a Standard Winnie's snapshot carries none. */
  runNumber?: number;
  /** Its Briefing (#740), null for none; a payload without it (the Overlay's) reads as none. */
  briefing?: string | null;
  challenges: SnapshotChallenge[];
}

/**
 * One thing that changed on a Challenge that is in both snapshots. `edited` is a change to the game, the Win Condition,
 * the Target or the Note (#582): it gets the highlight and no chip.
 */
export type SnapshotChange
  = | { kind: "won" }
    | { kind: "open" }
    | { kind: "count"; from: number; to: number }
    | { kind: "losses"; from: number; to: number }
    | { kind: "reset" }
    | { kind: "started" }
    | { kind: "paused" }
    | { kind: "edited" };

/** The Shared View's chip on a changed row: the most important of its changes, or New for a new Challenge. */
export type SnapshotChip = Exclude<SnapshotChange, { kind: "edited" }> | { kind: "new" };

/**
 * The Shared View's chip on its summary (spec #165, #723; frame 23d): "Given up" when the Owner gave the Winnie up, and
 * "Paused" when they picked it up again, which leaves it Paused; a Gauntlet's Reset (spec #698, #737; frame 25h) the
 * new Run, "Run 5". The summary's other changes get no chip.
 */
export type SummaryChip = { kind: "givenUp" } | { kind: "paused" } | { kind: "run"; run: number };

/**
 * What happened to the Winnie's Briefing (#766, spec #763): changed and new get the Briefing card's highlight with the
 * chip "Briefing updated", a removed one goes. Null when it stayed as it was.
 */
export type BriefingChange = "changed" | "new" | "removed";

/** What happened to one Challenge between two snapshots. */
export type ChallengeChange
  /** In both snapshots, changed: `changes` in chip order, `chip` null when only `edited` is among them. */
  = | { id: string; kind: "changed"; changes: SnapshotChange[]; chip: SnapshotChip | null }
  /** Not in the snapshot before. */
    | { id: string; kind: "new"; changes: []; chip: { kind: "new" } }
  /** Deleted: not in the snapshot now. */
    | { id: string; kind: "left"; changes: []; chip: null };

/** What changed between two snapshots. Two equal snapshots give empty lists and no first completion. */
export interface SnapshotComparison {
  /** The new and changed Challenges in Workspace order, then the ones that left in their old order. */
  challenges: ChallengeChange[];
  /**
   * The ids of the Challenges that became Won, in Workspace order: the ones that went from open to Won, and the ones
   * that are new and Won already (added and Won between the two snapshots, as during an outage), whose chip stays New.
   */
  wons: string[];
  /** Whether *first completed at* went from empty to set: the Winnie is Complete for the first time. */
  firstCompletion: boolean;
  /** The summary's chip: the Winnie was given up or picked up again, or a Gauntlet's Run was reset; null for none. */
  summary: SummaryChip | null;
  /** What happened to the Briefing, or null when it stayed as it was. */
  briefing: BriefingChange | null;
}

/**
 * Whether a snapshot's Winnie is Given up.
 * @param winnie the snapshot's Winnie
 * @returns true while it is Given up
 */
function givenUp(winnie: Snapshot): boolean {
  return (winnie.givenUpAt ?? null) !== null;
}

/**
 * The summary's chip between two snapshots: Given up when the Winnie was given up, Paused when it was picked up again.
 * @param before the snapshot before
 * @param after the snapshot now
 * @returns the chip, or null when the Winnie stayed as it was
 */
function summaryChip(before: Snapshot, after: Snapshot): SummaryChip | null {
  if (wasRunReset(before, after))
    return { kind: "run", run: after.runNumber! };
  if (givenUp(before) === givenUp(after))
    return null;
  return givenUp(after)
    ? { kind: "givenUp" }
    : { kind: "paused" };
}

/**
 * Whether a Gauntlet's Run was reset between two snapshots: its Run number went up (spec #698).
 * @param before the snapshot before
 * @param after the snapshot now
 * @returns true for a Reset
 */
function wasRunReset(before: Snapshot, after: Snapshot): boolean {
  return before.runNumber !== undefined && after.runNumber !== undefined && after.runNumber > before.runNumber;
}

/**
 * What happened to the Briefing between two snapshots.
 * @param before the snapshot before
 * @param after the snapshot now
 * @returns changed, new or removed, or null when it stayed as it was
 */
function briefingChange(before: Snapshot, after: Snapshot): BriefingChange | null {
  const was = before.briefing ?? null;
  const now = after.briefing ?? null;
  if (was === now)
    return null;
  if (was === null)
    return "new";
  return now === null
    ? "removed"
    : "changed";
}

/**
 * Whether a Challenge Timer runs in a snapshot.
 * @param challenge a Challenge of the snapshot
 * @returns true while its timer runs
 */
function runs(challenge: SnapshotChallenge): boolean {
  return challenge.runningSince !== null;
}

/**
 * Whether a Challenge Timer was set back to zero between two snapshots: it had started before, has no banked time now,
 * and is not the same run going on. Time is banked only when a timer stops, so a running timer that never paused had
 * no banked time before its reset either: what tells a reset is that its run ended, or that a new run began with nothing
 * banked (a reset and a start between two snapshots; a pause and a start banks time). The comparison has no clock, so
 * this is the rule, not the elapsed seconds.
 * @param was the Challenge before
 * @param now the Challenge now
 * @returns true for a reset
 */
function wasReset(was: SnapshotChallenge, now: SnapshotChallenge): boolean {
  if (!hasStarted(was) || now.accumulatedSeconds !== 0)
    return false;
  if (was.accumulatedSeconds > 0)
    return true;

  const sameRun = runs(was) && runs(now) && new Date(was.runningSince!).getTime() === new Date(now.runningSince!).getTime();
  return !sameRun;
}

/**
 * What changed on a Challenge that is in both snapshots, in chip order. Its position and its Group by pinning are no
 * change. A reset stands for the timer's change: it reports no Started or Paused beside it.
 * @param was the Challenge before
 * @param now the Challenge now
 * @returns its changes, most important first
 */
function changesOf(was: SnapshotChallenge, now: SnapshotChallenge): SnapshotChange[] {
  const changes: SnapshotChange[] = [];
  const won = (challenge: SnapshotChallenge) => challenge.status === "won";

  if (!won(was) && won(now))
    changes.push({ kind: "won" });
  else if (won(was) && !won(now))
    changes.push({ kind: "open" });

  if (was.count !== now.count)
    changes.push({ kind: "count", from: was.count, to: now.count });

  // A Loss recorded or undone (#620): after the count, as the row shows it, before the timer.
  if (was.losses !== now.losses)
    changes.push({ kind: "losses", from: was.losses, to: now.losses });

  if (wasReset(was, now))
    changes.push({ kind: "reset" });
  else if (!runs(was) && runs(now))
    changes.push({ kind: "started" });
  else if (runs(was) && !runs(now))
    changes.push({ kind: "paused" });

  if (was.game !== now.game || was.spec !== now.spec || was.target !== now.target || was.note !== now.note)
    changes.push({ kind: "edited" });

  return changes;
}

/**
 * Compares two snapshots of one Winnie: its Challenges, its Wons, its first completion, whether it was given up or
 * picked up again, and its Briefing. A Gauntlet's Reset (spec #698, #737) is one change, the summary's: the rows it
 * opened, set back and paused change with it and are no change of their own, while a Challenge added or deleted
 * meanwhile still is.
 *
 * @param before the snapshot before
 * @param after the snapshot now
 * @returns what changed
 */
export function compareSnapshots(before: Snapshot, after: Snapshot): SnapshotComparison {
  const was = new Map(before.challenges.map(challenge => [challenge.id, challenge]));
  const stays = new Set(after.challenges.map(challenge => challenge.id));
  const challenges: ChallengeChange[] = [];
  const wons: string[] = [];
  const reset = wasRunReset(before, after);

  for (const now of sortChallenges(after.challenges)) {
    const old = was.get(now.id);
    if (!old) {
      challenges.push({
        id: now.id,
        kind: "new",
        changes: [],
        chip: { kind: "new" },
      });
      if (now.status === "won")
        wons.push(now.id);
      continue;
    }

    const changes = reset
      ? []
      : changesOf(old, now);
    if (changes.length === 0)
      continue;

    const chip = changes.find((change): change is Exclude<SnapshotChange, { kind: "edited" }> => change.kind !== "edited");
    challenges.push({
      id: now.id,
      kind: "changed",
      changes,
      chip: chip ?? null,
    });
    if (chip?.kind === "won")
      wons.push(now.id);
  }

  for (const old of sortChallenges(before.challenges)) {
    if (!stays.has(old.id)) {
      challenges.push({
        id: old.id,
        kind: "left",
        changes: [],
        chip: null,
      });
    }
  }

  return {
    challenges,
    wons,
    firstCompletion: before.firstCompletedAt === null && after.firstCompletedAt !== null,
    summary: summaryChip(before, after),
    briefing: briefingChange(before, after),
  };
}

// By the later snapshot of a pair, with the earlier one it was held against. A poll's answer is a new object, so what is
// held is never stale, and it goes when its snapshot does.
const compared = new WeakMap<Snapshot, { before: Snapshot; comparison: SnapshotComparison }>();

/**
 * `compareSnapshots` for readers that ask about the same pair: the Shared View's rows, its live region and its Back
 * live banner get one comparison per snapshot between them. The pair is known by its two objects, which nobody changes
 * in place.
 *
 * @param before the earlier of the two
 * @param after the later of the two, the one on show now
 * @returns what changed; the same object for the same pair
 */
export function snapshotComparison(before: Snapshot, after: Snapshot): SnapshotComparison {
  const held = compared.get(after);
  if (held?.before === before)
    return held.comparison;

  const comparison = compareSnapshots(before, after);
  compared.set(after, { before, comparison });
  return comparison;
}
