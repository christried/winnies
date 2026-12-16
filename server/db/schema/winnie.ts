import type { z } from "zod";
import type { FieldErrorCode } from "../../../shared/utils/api-error";
import { relations, sql } from "drizzle-orm";

import { boolean, index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { DEFAULT_LIVES, GAME_MODES } from "../../../shared/constants";
import { briefingSchema, livesSchema, winnieNameSchema } from "../../../shared/schemas/winnie";

import { user } from "./auth";
import { challenge } from "./challenge";
import { winnieDiscord } from "./discord";
import { player } from "./player";

export const gameMode = pgEnum("game_mode", GAME_MODES);

export const winnie = pgTable("winnie", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),

  ownerId: uuid().notNull().references(() => user.id, { onDelete: "cascade" }),

  // The share code (ADR 0009, #610): the Share Link's key, never changed. The database draws it at random with the row
  // (`draw_share_code()`, migration 0011), so a deployment from before the column still creates Winnies while the next
  // one builds. The unique index refuses a code a Winnie already has: `insertWinnie` then draws again.
  shareCode: text().notNull().default(sql`draw_share_code()`),
  // The Share Link's key before 1.5.0: read only to lead an old `/shared/<uuid>` address to the new one.
  shareSlug: uuid().notNull().defaultRandom(),

  // Winnie settings (GLOSSARY.md, spec #481): whether the Winnie has Players, with the Bench in the Workspace. Off hides
  // the team and keeps it. A Duplicate carries it; Play this myself! starts with it off.
  playersOn: boolean().notNull().default(false),
  // Winnie settings (spec #481, #684): whether a Player can be on several Challenges at once. Off, putting a Player on a
  // Challenge takes them off the one they were on; switching it off moves nobody. A Duplicate carries it; Play this
  // myself! starts with it off.
  severalAtOnce: boolean().notNull().default(false),

  // Winnie settings (GLOSSARY.md, spec #603): whether its Challenges count their Losses. A Copy carries it (#618).
  trackLosses: boolean().notNull().default(false),

  // Its Briefing (GLOSSARY.md, #740): the Owner's plain text for everyone who plays or watches it; no Briefing is null.
  // Written like a rename, in every Winnie state. A Copy carries it.
  briefing: text(),

  // The Game Mode (GLOSSARY.md, spec #698): Standard, as every Winnie before 2.0, or Gauntlet. A Standard Winnie holds the
  // Gauntlet's settings and Run at their defaults and reads none of them; switching to Standard puts them back. A Copy
  // carries the mode and its settings, at Run 1.
  gameMode: gameMode().notNull().default("standard"),
  // A Gauntlet's Lives: how many Losses a Run can take, 1 to 99, and whether each Challenge has them on its own (Per
  // Challenge) or the Winnie has one pool (Shared, the default)
  lives: integer().notNull().default(DEFAULT_LIVES),
  livesPerChallenge: boolean().notNull().default(false),
  // In order (#739): a Gauntlet's Challenges are won top to bottom. Switching it on unpins every Challenge; a Standard
  // Winnie holds it off.
  inOrder: boolean().notNull().default(false),
  // The current Run of a Gauntlet: its number, from 1; the Total Timer's time when it began, so the Run's time is the
  // Total Timer's less it; whether it has been played (In order's lock, #739); and the Run in which the Complete moment
  // was last celebrated, none before the first (#735). Switching the Game Mode either way puts them back to their start.
  runNumber: integer().notNull().default(1),
  runStartSeconds: integer().notNull().default(0),
  runPlayed: boolean().notNull().default(false),
  celebratedRun: integer(),

  // Timer
  totalAccumulatedSeconds: integer().notNull().default(0),
  totalRunningSince: timestamp({ withTimezone: true }),

  // Set by the write that first makes the Winnie Complete; nothing clears it (#182)
  firstCompletedAt: timestamp({ withTimezone: true }),

  // Last played (GLOSSARY.md): set by every write that starts or stops the Total Timer or makes the Winnie Complete, and by nothing else (#569)
  lastPlayedAt: timestamp({ withTimezone: true }),

  // Given up (GLOSSARY.md, spec #165): the moment the Owner gave it up, empty unless it is Given up. Giving up sets it,
  // picking it up again empties it; the Winnie state reads it (`winnieState`). A Copy starts without it.
  givenUpAt: timestamp({ withTimezone: true }),

  // Still running? (GLOSSARY.md, #622). Since when the Total Timer has run with no Challenge Timer running: every write
  // that starts or stops a timer ends on `followAloneSince`, which sets or clears it.
  totalAloneSince: timestamp({ withTimezone: true }),
  // Until when Keep running holds the question. A moment that has passed holds nothing; nothing clears it.
  keepRunningUntil: timestamp({ withTimezone: true }),

  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => sql`now()`),

},
// indexing
tableColumns => [
  index().on(tableColumns.ownerId),
  uniqueIndex().on(tableColumns.shareSlug),
  uniqueIndex().on(tableColumns.shareCode),
]);

export const winnieRelations = relations(winnie, ({ many, one }) => ({
  challenges: many(challenge),
  // Its team (spec #481), kept while Players is off
  players: many(player),
  // Its Discord notifications (#623): a row of their own, read only through an allow list of columns.
  discord: one(winnieDiscord),
  // The Owner, for what a public read may know of them: their language, which the Overlay speaks (#545).
  owner: one(user, {
    fields: [winnie.ownerId],
    references: [user.id],
  }),
}));

const NAME_REQUIRED: FieldErrorCode = "name-required";
const INVALID: FieldErrorCode = "invalid";

/**
 * Which of a Gauntlet's settings a body sets on a Winnie that plays Standard, which holds them at their defaults (spec
 * #698): Lives other than the default, Per Challenge, or In order (#739). Create checks it in its schema, the Winnie settings once they
 * know the Game Mode the Winnie is to play by.
 * @param body the body's Lives and Per Challenge, either left out
 * @param body.lives the Lives it sets
 * @param body.livesPerChallenge the Per Challenge it sets
 * @param body.inOrder the In order it sets
 * @returns the field to refuse, or null when it sets none
 */
export function gauntletSettingOnStandard(body: { lives?: number; livesPerChallenge?: boolean; inOrder?: boolean }): "lives" | "livesPerChallenge" | "inOrder" | null {
  if (body.lives !== undefined && body.lives !== DEFAULT_LIVES)
    return "lives";
  if (body.livesPerChallenge)
    return "livesPerChallenge";
  if (body.inOrder)
    return "inOrder";
  return null;
}

/**
 * Refuses, in a schema, a Gauntlet's setting on a body for a Standard Winnie (`gauntletSettingOnStandard`).
 * @param body the validated body
 * @param body.gameMode the Game Mode it names; Standard when left out
 * @param body.lives the Lives it sets
 * @param body.livesPerChallenge the Per Challenge it sets
 * @param body.inOrder the In order it sets
 * @param context zod's refinement context
 */
export function refuseGauntletSettingOnStandard(
  body: { gameMode?: string; lives?: number; livesPerChallenge?: boolean; inOrder?: boolean },
  context: z.RefinementCtx,
): void {
  const field = (body.gameMode ?? "standard") === "standard"
    ? gauntletSettingOnStandard(body)
    : null;
  if (field) {
    context.addIssue({
      code: "custom",
      path: [field],
      message: INVALID,
    });
  }
}

export const insertWinnieSchema = createInsertSchema(winnie,
  // this is just refinement of not-omitted columns
  {
    name: () => winnieNameSchema,
    lives: () => livesSchema,
  }).omit({
  id: true,
  ownerId: true,
  shareCode: true,
  shareSlug: true,
  // Written through the Winnie's update only (`updateWinnieSchema`), never with Create
  briefing: true,
  totalAccumulatedSeconds: true,
  totalRunningSince: true,
  firstCompletedAt: true,
  lastPlayedAt: true,
  givenUpAt: true,
  totalAloneSince: true,
  keepRunningUntil: true,
  // A Run's state is the server's (spec #698): a new Winnie starts at Run 1, and only the Reset moves it on
  runNumber: true,
  runStartSeconds: true,
  runPlayed: true,
  celebratedRun: true,
  createdAt: true,
  updatedAt: true,
});

/**
 * The Winnie's own update (#618): a rename, Track losses, Players (#682), "several at once" (#684), the Game Mode, the
 * Lives, Per Challenge and In order (spec #698), its Briefing (#740), or any of them together. Each part may come alone,
 * as the Winnie settings dialog saves each change on its own; a Briefing that is empty or null removes it. A body with
 * none is refused on the name, as a rename without one always was. Whether Lives fit the Game Mode and the Run is the
 * update's to check (`updateWinnie`).
 */
export const updateWinnieSchema = insertWinnieSchema.extend({ briefing: briefingSchema }).partial().superRefine((body, context) => {
  const settings = [
    body.trackLosses,
    body.playersOn,
    body.severalAtOnce,
    body.gameMode,
    body.lives,
    body.livesPerChallenge,
    body.inOrder,
    body.briefing,
  ];
  if (body.name === undefined && settings.every(setting => setting === undefined)) {
    context.addIssue({
      code: "custom",
      path: ["name"],
      message: NAME_REQUIRED,
    });
  }
});

// Schema describing a row coming from the DB
export const selectWinnieSchema = createSelectSchema(winnie);

// The CREATION contract - patch stuff may be different in future implementations
/**
 * Type used when creating a database-compatible Winnie.
 */
export type InsertWinnie = z.infer<typeof insertWinnieSchema>;
/**
 * The validated parts of the Winnie's own update.
 */
export type UpdateWinnie = z.infer<typeof updateWinnieSchema>;
/**
 * Type used for selecting a Winnie from the database.
 */
export type SelectWinnie = typeof winnie.$inferSelect;
