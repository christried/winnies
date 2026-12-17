import type { DiscordWebhook } from "../../../shared/utils/discord-webhook";
import type { SurpriseCandidate } from "../../../shared/utils/surprise";
import type { InsertWinnie, SelectChallenge, SelectPlayer, SelectWinnie, UpdateWinnie } from "../schema";
import type { DiscordSwitches } from "./discord";
import type { Tx } from "./quota";
import { count, desc, eq, sql } from "drizzle-orm";
import { db } from "..";
import { DEFAULT_LANGUAGE } from "../../../shared/constants";
import { CHALLENGE_RUN_AT_START, isGauntlet, livesFloor, livesRefusal, playsInOrder, switchedGameMode } from "../../../shared/utils/gauntlet";
import { keptTarget } from "../../../shared/utils/surprise";
import { challenge, DISCORD_SUMMARY_COLUMNS, gauntletSettingOnStandard, player, user, winnie } from "../schema";
import { deletingChallengesOf, nameCatalog } from "./catalog";
import { saveDiscordWebhook } from "./discord";
import { assignmentsOf, playerView, TEAM_ORDER, winnersOf } from "./players";
import { claimQuota, lockCreations } from "./quota";
import { deleteRuns, findLastReset } from "./runs";
import { stillInPool } from "./surprise";

/**
 * The Counter's Target a Surprise's Challenge is made with (#840): the Target the dialog showed for it, kept within the
 * rule (`keptTarget`); 1 is no Counter, stored as a Target of 0.
 * @param one the Variant as the pool has it now
 * @param surprise the Surprise's list and its Targets, in the same order
 * @param surprise.winConditionIds the list
 * @param surprise.targets each one's Target; without them, none has a Counter
 * @returns the Challenge's Target, 0 for no Counter
 */
function counterTargetOf(one: SurpriseCandidate & { id: string }, { winConditionIds, targets }: { winConditionIds: string[]; targets?: number[] }): number {
  const kept = keptTarget(one, targets?.[winConditionIds.indexOf(one.id)] ?? 1);
  return kept > 1
    ? kept
    : 0;
}

/**
 * Lists every Winnie owned by a specific user, each with its won and total Challenge counts (the Profile's list, #612).
 * @param ownerId Signed in user.
 * @returns All fitting Winnie rows, newest created first, with `wonCount` and `challengeCount`.
 */
export async function findWinniesByOwner(ownerId: string) {
  const winnies = await db.query.winnie.findMany({
    where: eq(winnie.ownerId, ownerId),
    orderBy: [
      desc(winnie.createdAt),
    ],
    with: {
      challenges: {
        columns: { status: true },
      },
    },
  });
  return winnies.map(({ challenges, ...row }) => ({
    ...row,
    wonCount: challenges.filter(c => c.status === "won").length,
    challengeCount: challenges.length,
  }));
}

/**
 * Looks for one Winnie as it is stored, with its related Challenges, every column of the Game Mode included: the source
 * of a Duplicate, and what the Owner's read (`findWinnieWithChallenges`) shapes.
 * @param winnieId The Winnie in question.
 * @param within The transaction to read in, for a read that belongs to a write; the database itself unless given.
 * @returns The Winnie with its challenges, the summary of its Discord notifications, its team and who plays what (spec
 *   #481, also while Players is off: the Owner's switch hides it, the read does not), or undefined if none exists with
 *   the param ID.
 */
export async function findStoredWinnie(winnieId: string, within: Tx | typeof db = db) {
  const found = await within.query.winnie.findFirst({
    where: eq(winnie.id, winnieId),
    with: {
      challenges: {
        orderBy: [challenge.position],
      },
      // What the Owner may see of its Discord notifications (#623): an allow list, never the webhook. Null without one.
      discord: {
        columns: DISCORD_SUMMARY_COLUMNS,
      },
      players: {
        orderBy: TEAM_ORDER,
      },
    },
  });
  return found && {
    ...found,
    players: found.players.map(playerView),
    assignments: await assignmentsOf(within, winnieId),
  };
}

/**
 * The Owner's read of one Winnie (the Workspace's, and the `winnie` of a write's answer), by its Game Mode
 * (`readByGameMode`): a Gauntlet's with its last Reset, so its note under the card survives a reload (#736); a Standard
 * Winnie's with nothing of the Game Mode but the mode itself. It carries each Won Challenge's Winners while Players is
 * on, none while it is off (spec #791, #799): unlike the team, which the Owner's switch only hides.
 * @param winnieId The Winnie in question.
 * @param within The transaction to read in, for a read that belongs to a write; the database itself unless given.
 * @returns As `findStoredWinnie`, shaped by the Game Mode, with its Winners, or undefined if none exists with the param
 *   ID.
 */
export async function findWinnieWithChallenges(winnieId: string, within: Tx | typeof db = db) {
  const found = await findStoredWinnie(winnieId, within);
  if (!found)
    return undefined;
  const { challenges, ...stored } = found;
  const read = await readByGameMode(within, winnieId, stored, challenges);
  const winners = stored.playersOn
    ? await winnersOf(within, winnieId)
    : [];
  return { ...read.winnie, challenges: read.challenges, winners };
}

// How often a Winnie's insert draws a share code before it gives up. One draw meets a taken code about once in
// (900 million / the number of Winnies) inserts; five in a row do not happen.
const SHARE_CODE_DRAWS = 5;

/**
 * Inserts a Winnie with a share code no other Winnie has (ADR 0009, #610). The database draws the code with the row;
 * a draw that meets a taken code inserts nothing, and the insert is made again with a new draw.
 * @param tx The transaction the Winnie is created in.
 * @param values The Winnie's name and Owner, and for a Copy its Briefing.
 * @returns The created row, or undefined when it could not be inserted.
 */
async function insertWinnie(tx: Tx, values: InsertWinnie & { ownerId: string; briefing?: string | null }) {
  for (let draw = 0; draw < SHARE_CODE_DRAWS; draw++) {
    const [created] = await tx.insert(winnie)
      .values(values)
      .onConflictDoNothing({ target: winnie.shareCode })
      .returning();

    if (created)
      return created;
  }
  return undefined;
}

/**
 * Creates a Winnie in the DB and takes it out of the Owner's Winnie Quota. With a Surprise (spec #655, #713), each of
 * its Variants still in the pool becomes a Challenge, in the list's order: its Game's and its own name as the
 * Catalog shows them, pointing to them, with no Note, and with a Counter where the dialog showed a Target above 1
 * and the Variant is still Countable, its Target kept within two hours (`keptTarget`, #840); the Challenges count into
 * the Challenge Quota with the Winnie. A Winnie without a name is named after the Surprise's hours, in the Owner's language.
 * @param inputValues Validated information necessary for the new Winnie + owner inferred from the session.
 * @param inputValues.name The Winnie's name; none only with a Surprise.
 * @param inputValues.discord The Discord notifications to store with it, if any (#623): the webhook and its switches.
 * @param inputValues.surprise The Surprise it is made from, if any: the hours it was drawn for, its list and each one's
 *   Target, in the list's order, 1 for no Counter.
 * @returns The created row including all of the db-generated data such as the ID, with the summary of its Discord
 *   notifications; throws a 429 when the Quota is used up.
 */
export function createWinnie(
  { discord, surprise, name, ...inputValues }: Omit<InsertWinnie, "name"> & {
    name: string | null;
    ownerId: string;
    discord?: { webhook: DiscordWebhook } & DiscordSwitches;
    surprise?: SurpriseChoice;
  },
) {
  return db.transaction(async (tx) => {
    // Before the read: nothing the Owner creates in another request lies between it and the claim
    await lockCreations(tx, inputValues.ownerId);
    const drawn = surprise
      ? await stillInPool(tx, surprise.winConditionIds)
      : [];

    await claimQuota(tx, inputValues.ownerId, { winnies: 1, challenges: drawn.length });

    const newWinnie = await insertWinnie(tx, {
      ...inputValues,
      name: name ?? await surpriseName(tx, inputValues.ownerId, surprise!.hours),
    });

    if (!newWinnie)
      throw apiError("winnie-not-created");

    await insertSurprise(tx, newWinnie.id, drawn, surprise);

    // The Discord notifications of the Create Winnie dialog (#623), stored with the Winnie or not at all
    const summary = discord
      ? await saveDiscordWebhook(newWinnie.id, discord.webhook, {
          notifyWon: discord.notifyWon,
          notifyComplete: discord.notifyComplete,
          notifyLoss: discord.notifyLoss,
          notifyGiveUp: discord.notifyGiveUp,
          notifyReset: discord.notifyReset,
        }, tx)
      : null;

    return { ...newWinnie, discord: summary };
  });
}

/** A Surprise as Create Winnie and the fill of an empty Winnie take it: its hours, its list and each one's Target. */
export interface SurpriseChoice { hours: number; winConditionIds: string[]; targets?: number[] }

/**
 * Makes a Challenge of each drawn Variant, in the list's order from the first place on: its Game's and its own name as
 * the Catalog shows them, pointing to them, with no Note, and with the Counter its Target asks (`counterTargetOf`).
 * @param tx The open transaction.
 * @param winnieId The Winnie, which has no Challenges.
 * @param drawn The list's Variants still in the pool, in order (`stillInPool`).
 * @param surprise The list and its Targets, which the Counters are read from.
 */
async function insertSurprise(tx: Tx, winnieId: string, drawn: Awaited<ReturnType<typeof stillInPool>>, surprise: SurpriseChoice | undefined) {
  // drizzle rejects an empty `values`
  if (!surprise || drawn.length === 0)
    return;
  const challenges = await tx.insert(challenge)
    .values(drawn.map((one, position) => ({
      winnieId,
      game: one.game,
      gameId: one.gameId,
      spec: one.winCondition,
      winConditionId: one.id,
      target: counterTargetOf(one, surprise),
      position,
    })))
    .returning({ gameId: challenge.gameId, winConditionId: challenge.winConditionId });
  await nameCatalog(tx, challenges);
}

/**
 * Fills an empty Winnie from a Surprise (spec #849 stories 30–32, #859): each of its Variants still in the pool becomes
 * a Challenge, as with Create Winnie (`insertSurprise`), and counts into the Challenge Quota. The Winnie's name and
 * Winnie settings stay. Inside the Owner's write to the run (`writeToRun`), which has refused another Owner's Winnie.
 * The list holds at most `MAX_SURPRISE_CHALLENGES` (the schema's), so an empty Winnie takes all of it.
 * @param tx The open transaction.
 * @param ownerId The Owner, whose Quota it counts into.
 * @param winnieId The Winnie to fill.
 * @param surprise The hours it was drawn for, its list and each one's Target, 1 for no Counter.
 * @returns The Owner's read of the Winnie with its new Challenges; throws a 409 `winnie-not-empty` once it has a
 *   Challenge, and a 429 with a `QuotaRefusal` when the Quota is short.
 */
export async function fillWinnie(tx: Tx, ownerId: string, winnieId: string, surprise: SurpriseChoice) {
  // Before the count: no Challenge the Owner adds in another request lies between it and the insert
  await lockCreations(tx, ownerId);
  const [counted] = await tx
    .select({
      held: count(),
    })
    .from(challenge)
    .where(eq(challenge.winnieId, winnieId));
  if ((counted?.held ?? 0) > 0)
    throw apiError("winnie-not-empty");

  const drawn = await stillInPool(tx, surprise.winConditionIds);
  await claimQuota(tx, ownerId, { challenges: drawn.length });
  await insertSurprise(tx, winnieId, drawn, surprise);
  return (await findWinnieWithChallenges(winnieId, tx))!;
}

/**
 * The name of a Surprise's Winnie the Owner gave none (spec #655): "Surprise - {hours} h" in their language, English
 * when they chose none. Read from the Owner's row, not the session, which may carry an older choice.
 * @param tx The creation's transaction.
 * @param ownerId The Owner whose language names it.
 * @param hours The hours the Surprise was drawn for.
 * @returns The Winnie's name.
 */
async function surpriseName(tx: Tx, ownerId: string, hours: number): Promise<string> {
  const [owner] = await tx.select({ language: user.language }).from(user).where(eq(user.id, ownerId));
  return serverWords(owner?.language ?? DEFAULT_LANGUAGE)("workspace.createModal.surprise.defaultName", { hours });
}

/**
 * The Winnie a Copy is made from: of the Winnie its settings a Copy carries (Track losses, #618) and its Briefing
 * (#740), of its Challenges only their definition.
 */
export interface CopySource {
  trackLosses: boolean;
  /** Its Briefing (#740): every Copy carries it. */
  briefing: string | null;
  /** Its Game Mode, Lives, Per Challenge and In order (spec #698): every Copy carries them, at Run 1. */
  gameMode: SelectWinnie["gameMode"];
  lives: number;
  livesPerChallenge: boolean;
  inOrder: boolean;
  /** Its Players switch and its team (spec #481): what a Duplicate carries, none for Play this myself! */
  playersOn: boolean;
  /** Its "several at once" switch (#684): a Duplicate carries it, Play this myself! starts with it off. */
  severalAtOnce: boolean;
  players: Pick<SelectPlayer, "name" | "colour">[];
  challenges: Pick<SelectChallenge, "game" | "gameId" | "spec" | "winConditionId" | "note" | "target" | "pinned" | "position">[];
}

/**
 * Makes a Copy (#177, #488): a new Not started Winnie of the new Owner with the source's Track losses (#618), its
 * Briefing (#740), its Game Mode with its Lives, Per Challenge and In order at Run 1 (spec #698), and each
 * of the source's Challenges' Game, Variant, Note, Target, Pinned and position. Counts, Won, timers, pause marks and first completed at
 * start empty, the Share Link is new, and the source is not touched. Each copied Challenge points to its original's Game
 * and Variant (ADR 0011, ADR 0012), and counts toward their names.
 *
 * The source is read in the Copy's own transaction, once the new Owner's other creations are through, so the Copy
 * is the Winnie as it is at that moment: a Challenge added a moment ago comes along, and a Winnie deleted meanwhile
 * is Gone. The Copy is one Winnie and one Challenge per copied Challenge in the new Owner's Quotas, claimed before
 * anything is written; when either is short, or the source is refused, nothing is copied or claimed.
 *
 * Who may copy the source is the caller's to decide: Duplicate reads the Owner's own Winnie, Play this myself! the
 * Winnie behind a Share Link.
 * @param copy What to copy and for whom.
 * @param copy.readSource Reads the Winnie to copy in the Copy's transaction; undefined when it no longer exists. It may throw to refuse the source it read.
 * @param copy.ownerId The new Owner, who owns the Copy and whose Quotas it counts into.
 * @param copy.name The Copy's validated name, or how to make it from the source.
 * @returns The Copy with its Challenges in position order; throws a 404 when the source is Gone and a 429 with a `QuotaRefusal` when a Quota is short.
 */
export function copyWinnie<Source extends CopySource>({ readSource, ownerId, name }: {
  readSource: (tx: Tx) => Promise<Source | undefined>;
  ownerId: string;
  name: string | ((source: Source) => string);
}) {
  return db.transaction(async (tx) => {
    // Before the read: nothing the new Owner creates in another request lies between the source read and the claim
    await lockCreations(tx, ownerId);

    const source = await readSource(tx);

    if (!source)
      throw apiError("winnie-not-found");

    await claimQuota(tx, ownerId, { winnies: 1, challenges: source.challenges.length });

    const copy = await insertWinnie(tx, {
      ownerId,
      trackLosses: source.trackLosses,
      briefing: source.briefing,
      gameMode: source.gameMode,
      lives: source.lives,
      livesPerChallenge: source.livesPerChallenge,
      inOrder: source.inOrder,
      playersOn: source.playersOn,
      severalAtOnce: source.severalAtOnce,
      name: typeof name === "string"
        ? name
        : name(source),
    });

    if (!copy)
      throw apiError("winnie-not-copied");

    // drizzle rejects an empty `values`
    const challenges = source.challenges.length === 0
      ? []
      : await tx.insert(challenge)
          .values(source.challenges.map(({ game, gameId, spec, winConditionId, note, target, pinned, position }) => ({
            winnieId: copy.id,
            game,
            gameId,
            spec,
            winConditionId,
            note,
            target,
            pinned,
            position,
            // The rest is left to defaults for a fresh Challenge
          })))
          .returning();

    await nameCatalog(tx, challenges);

    // The team with its names and colours, each a Player of the Copy's own; no Quota counts them. One insert at a time,
    // each at the clock's moment rather than the transaction's, so the Copy's team keeps its order.
    const players = [];
    for (const { name, colour } of source.players) {
      const [added] = await tx.insert(player)
        .values({
          winnieId: copy.id,
          name,
          colour,
          createdAt: sql`clock_timestamp()`,
        })
        .returning();
      players.push(playerView(added!));
    }

    // As the Owner's read has it, by the Game Mode: a Copy is at Run 1 with no Runs, so it has no Reset (spec #698)
    const read = await readByGameMode(tx, copy.id, {
      ...copy,
      players,
      // Everybody on the Bench (spec #481): a Copy carries no assignments, and its Challenges are Open, without Winners
      // (#799)
      assignments: [],
      winners: [],
      // A Copy carries no Discord notifications (#623): its payload says so, as the Winnie's read does
      discord: null,
    }, challenges.sort((a, b) => a.position - b.position));
    return { ...read.winnie, challenges: read.challenges };
  });
}

/**
 * Reads the Winnie behind a Share Link as the source of a Copy (#489): its Track losses (#618), its Briefing (#740), its
 * Game Mode with its Lives, Per Challenge and In order (spec #698), and its Challenges'
 * definitions, in position order. Nothing of the Owner, the Winnie's id or its play is read, so nothing of them can reach a Viewer.
 * Nor is the team (spec #481): a Viewer's Copy starts with Players off and nobody on it.
 * @param shareCode The share code taken from the Share Link.
 * @param tx The Copy's transaction.
 * @returns The Copy's source, or undefined when no Winnie has that Share Link (Gone).
 */
export async function findCopySourceByShareCode(shareCode: string, tx: Tx): Promise<CopySource | undefined> {
  const found = await tx.query.winnie.findFirst({
    where: eq(winnie.shareCode, shareCode),
    columns: {
      trackLosses: true,
      briefing: true,
      gameMode: true,
      lives: true,
      livesPerChallenge: true,
      inOrder: true,
    },
    with: {
      challenges: {
        orderBy: [challenge.position],
        columns: {
          game: true,
          gameId: true,
          spec: true,
          winConditionId: true,
          note: true,
          target: true,
          pinned: true,
          position: true,
        },
      },
    },
  });
  return found && {
    ...found,
    playersOn: false,
    severalAtOnce: false,
    players: [],
  };
}

/**
 * Updates a Winnie in the DB: its name, its Track losses (#618), its Players switch (#682), its "several at once" (#684),
 * its Game Mode, Lives, Per Challenge and In order (spec #698), its Briefing (#740), or any of them. Switching Players off
 * or on changes nothing of the team, and switching "several at once" off moves nobody (spec #481).
 *
 * A switch of the Game Mode (`switchedGameMode`) starts Run 1 on the Winnie and on every Challenge; to Standard it puts
 * the Gauntlet's settings back to their defaults and deletes its Runs (#736). Wins, timers, Counters, total Losses,
 * Track losses, Players, the Briefing and Discord stay. Switching In order on unpins every Challenge in the same write (#739). A
 * Standard Winnie takes no Lives or In order of its own, and a Gauntlet's Lives are refused below the floor of the Run under
 * way (`livesFloor`), so a change never causes a Reset. The Winnie's row is locked for the write as a run write locks it
 * (`writeToRun`), so a Loss and a change of the Lives never cross. Not a run write: a Given up Winnie changes too.
 * @param winnieId The Winnie being updated.
 * @param changes The validated changes; a part left out stays as it is.
 * @returns The updated row as a whole including all of the db-generated data even though that did not change.
 */
export function updateWinnie(winnieId: string, changes: UpdateWinnie) {
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select({
        gameMode: winnie.gameMode,
        lives: winnie.lives,
        livesPerChallenge: winnie.livesPerChallenge,
        firstCompletedAt: winnie.firstCompletedAt,
      })
      .from(winnie)
      .where(eq(winnie.id, winnieId))
      .for("no key update");

    // Edge case: another tab deleted the winnie midway
    if (!current)
      throw apiError("winnie-not-found");

    const { gameMode = current.gameMode, lives, livesPerChallenge, inOrder, ...rest } = changes;
    const switched = switchedGameMode(current, gameMode);

    if (!isGauntlet({ gameMode })) {
      const field = gauntletSettingOnStandard({ lives, livesPerChallenge, inOrder });
      if (field)
        throw fieldError(field, "invalid");
    }
    else if (lives !== undefined || livesPerChallenge !== undefined) {
      // A switch to Gauntlet starts the Run with no Loss in it; a Gauntlet's Run has its own
      const runLosses = switched
        ? []
        : await tx.select({ id: challenge.id, runLosses: challenge.runLosses })
            .from(challenge)
            .where(eq(challenge.winnieId, winnieId));
      const refusal = livesRefusal(lives ?? current.lives, livesFloor(livesPerChallenge ?? current.livesPerChallenge, runLosses));
      if (refusal)
        throw fieldError("lives", refusal);
    }

    // In order (#739): nothing is Pinned, so the list order is the only order
    if (playsInOrder({ gameMode, inOrder: inOrder === true })) {
      await tx.update(challenge)
        .set({ pinned: false })
        .where(eq(challenge.winnieId, winnieId));
    }

    if (switched) {
      await tx.update(challenge)
        .set(CHALLENGE_RUN_AT_START)
        .where(eq(challenge.winnieId, winnieId));
      // Its Runs go with the Gauntlet (#736)
      if (!isGauntlet({ gameMode }))
        await deleteRuns(tx, winnieId);
    }

    const [updatedWinnie] = await tx
      .update(winnie)
      // The Game Mode, also unchanged, so a body that changes nothing still has something to set
      .set({
        gameMode,
        ...rest,
        ...switched,
        ...(isGauntlet({ gameMode }) && { lives, livesPerChallenge, inOrder }),
      })
      .where(eq(winnie.id, winnieId))
      .returning();

    return updatedWinnie!;
  });
}

/**
 * Deletes a Winnie; its challenges follow through the cascade set in schema configuration, and their Games are named
 * again without them.
 * @param winnieId The Winnie being deleted.
 * @returns The deleted row, or undefined when no row matched.
 */
export function deleteWinnie(winnieId: string) {
  return db.transaction(async (tx) => {
    return deletingChallengesOf(tx, { winnieId }, async () => {
      const [deletedWinnie] = await tx
        .delete(winnie)
        .where(eq(winnie.id, winnieId))
        .returning({ id: winnie.id });
      return deletedWinnie;
    });
  });
}

/**
 * Reads a Winnie by its share code (Public Route)
 * @param shareCode The share code taken from the Share Link.
 * @returns Only data that is supposed to be publicly accessible: the Winnie, and of its Owner only the language they
 *   chose, null when they never chose (#545). A Gauntlet's carries its Lives, its Run and its last Reset, and each
 *   Challenge's Run beside its totals (#737); a Standard Winnie's only its Game Mode.
 */
export async function findWinnieByShareCode(shareCode: string) {
  const found = await db.query.winnie.findFirst({
    where: eq(winnie.shareCode, shareCode),
    // Allow list for columns
    columns: {
      name: true,
      // Whether the Shared View and the Overlay show Losses (#618)
      trackLosses: true,
      // Its Briefing (#740), for the Shared View; the Overlay never shows it
      briefing: true,
      totalAccumulatedSeconds: true,
      totalRunningSince: true,
      firstCompletedAt: true,
      // Given up (spec #165): the Shared View and the Overlay read the Winnie state off it
      givenUpAt: true,
      createdAt: true,
      // Read to decide what of the team is shared (#685); never sent itself
      id: true,
      playersOn: true,
      // The Game Mode (spec #698); the rest only for a Gauntlet, sent by `readByGameMode`
      gameMode: true,
      lives: true,
      livesPerChallenge: true,
      inOrder: true,
      runNumber: true,
      runStartSeconds: true,
      runPlayed: true,
    },
    with: {
      challenges: {
        orderBy: [challenge.position],
        columns: {
          id: true,
          game: true,
          spec: true,
          note: true,
          status: true,
          pinned: true,
          position: true,
          target: true,
          count: true,
          // Shown while the Winnie tracks Losses; kept while it doesn't (#620)
          losses: true,
          accumulatedSeconds: true,
          runningSince: true,
          // All (#684), shared only while Players is on (#685)
          allPlayers: true,
          // A Gauntlet's Run (spec #698), shared only for a Gauntlet
          runLosses: true,
          runStartSeconds: true,
        },
      },
      owner: {
        columns: { language: true },
      },
      players: {
        orderBy: TEAM_ORDER,
      },
    },
  });
  if (!found)
    return undefined;

  const { owner, id, playersOn, players, challenges: read, ...rest } = found;
  const { winnie: shared, challenges } = await readByGameMode(db, id, rest, read);
  if (!playersOn) {
    // Players off (spec #481): the payload is as if Players never existed, without a word of the team.
    return {
      winnie: {
        ...shared,
        challenges: challenges.map(({ allPlayers: _all, ...c }) => c),
      },
      ownerLanguage: owner.language,
    };
  }
  // Players on (#685): the team as the legend and the chips show it (no creation time, no Winnie), who plays what, and
  // All, and each Won Challenge's Winners (spec #791, #799). Neither switch is named: the Owner's settings are not the
  // Viewers' business.
  return {
    winnie: {
      ...shared,
      challenges,
      players: players.map((row) => {
        const { id: playerId, name, colour, initials } = playerView(row);
        return { id: playerId, name, colour, initials };
      }),
      assignments: await assignmentsOf(db, id),
      winners: await winnersOf(db, id),
    },
    ownerLanguage: owner.language,
  };
}

/**
 * Reads what a Share Link from before 1.5.0 leads to (ADR 0009, #610): the name and share code its Winnie's address is
 * built from. The only read by the old UUID.
 * @param shareSlug The UUID taken from a `/shared/<uuid>` address.
 * @returns The Winnie's name and share code, or undefined when no Winnie has that UUID (Gone).
 */
export function findShareAddressBySlug(shareSlug: string) {
  return db.query.winnie.findFirst({
    where: eq(winnie.shareSlug, shareSlug),
    columns: { name: true, shareCode: true },
  });
}

/** What a read of a Winnie may carry of its Game Mode (spec #698); `celebratedRun` only the Owner's. */
interface GameModeColumns {
  gameMode: SelectWinnie["gameMode"];
  lives: number;
  livesPerChallenge: boolean;
  inOrder: boolean;
  runNumber: number;
  runStartSeconds: number;
  runPlayed: boolean;
  celebratedRun?: number | null;
}

/**
 * A read of a Winnie by its Game Mode (spec #698): a Gauntlet's carries its Lives, Per Challenge, In order, its Run and
 * its last Reset, and each Challenge's Run beside its totals; a Standard Winnie's carries only its Game Mode, so it reads
 * as before the Gauntlet. The Owner's read, a Copy's answer, the Share Link's snapshot and the Overlay's read (#737) are
 * all shaped here.
 * @param within The transaction or database to read the last Reset in.
 * @param winnieId the Winnie, to read its last Reset
 * @param winnie the Winnie's columns, with the Game Mode's
 * @param challenges its Challenges' columns, with their Run's
 * @returns the Winnie and its Challenges as the read sends them
 */
async function readByGameMode<W extends GameModeColumns, C extends { runLosses: number; runStartSeconds: number }>(
  within: Tx | typeof db,
  winnieId: string,
  winnie: W,
  challenges: C[],
) {
  if (isGauntlet(winnie)) {
    return {
      winnie: { ...winnie, lastReset: await findLastReset(within, winnieId, winnie.runNumber) },
      challenges,
    };
  }
  const {
    lives: _lives,
    livesPerChallenge: _perChallenge,
    inOrder: _inOrder,
    runNumber: _run,
    runStartSeconds: _start,
    runPlayed: _played,
    celebratedRun: _celebrated,
    ...standard
  } = winnie;
  return {
    winnie: standard,
    challenges: challenges.map(({ runLosses: _losses, runStartSeconds: _runStart, ...challenge }) => challenge),
  };
}
