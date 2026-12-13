import type { z } from "zod";
import type { FieldErrorCode } from "../../../shared/utils/api-error";
import { relations, sql } from "drizzle-orm";
import { boolean, index, integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { CHALLENGE_STATUSES, MAX_CHALLENGE_TEXT_LENGTH } from "../../../shared/constants";
import { noteSchema, targetSchema } from "../../../shared/schemas/challenge";

import { game } from "./game";
import { winCondition } from "./win-condition";
import { winnie } from "./winnie";

const GAME_REQUIRED: FieldErrorCode = "game-required";
const GAME_TOO_LONG: FieldErrorCode = "game-too-long";
const SPEC_TOO_LONG: FieldErrorCode = "spec-too-long";

export const challengeStatus = pgEnum("challenge_status", CHALLENGE_STATUSES);

export const challenge = pgTable("challenge", {
  id: uuid().primaryKey().defaultRandom(),
  winnieId: uuid().notNull().references(() => winnie.id, { onDelete: "cascade" }),

  // UI Data
  // What the Owner typed, shown as typed everywhere (ADR 0011)
  game: text().notNull(),
  // The Game whose key that text has: set by every write that creates the Challenge or changes its game (`pointersFor`)
  gameId: uuid().notNull().references(() => game.id),
  // The Win Condition as the Owner typed it, shown as typed everywhere (ADR 0012); empty is none
  spec: text().notNull().default(""),
  // The Win Condition of its Game whose key that text has, the empty one for none (spec #654, #701): set by every write
  // that creates the Challenge or changes its game or Win Condition (`pointersFor`)
  winConditionId: uuid().notNull().references(() => winCondition.id),
  // The Owner's plain text for their Viewers (#581); no note is null
  note: text(),
  status: challengeStatus().notNull().default("todo"),
  pinned: boolean().notNull().default(false),
  // All (GLOSSARY.md, spec #481, #684): the whole team plays it, in place of single Players. Written only through
  // `server/db/queries/players.ts`: only an Open Challenge takes it, and a Won ends it.
  allPlayers: boolean().notNull().default(false),
  position: integer().notNull(), // Dodging "order" because it's reserved in SQL

  // Counter Variables
  target: integer().notNull().default(0),
  count: integer().notNull().default(0),

  // Losses (#619): recorded one press at a time while the Winnie tracks them, never touching Won or Complete
  losses: integer().notNull().default(0),
  // A Gauntlet's current Run (spec #698): its Losses in the Run, which cost Lives, and its Challenge Timer's time when the
  // Run began, so its time in the Run is its time less it. `losses` and the timer stay the totals across all Runs. A
  // Standard Winnie's Challenges hold them at 0 and read neither.
  runLosses: integer().notNull().default(0),
  runStartSeconds: integer().notNull().default(0),

  // Timer
  accumulatedSeconds: integer().notNull().default(0),
  runningSince: timestamp({ withTimezone: true }),
  // Pause memory: the Timer ran when Pause Winnie stopped it, so Start Winnie resumes it (#180)
  resumeOnStart: boolean().notNull().default(false),

  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => sql`now()`),

},
// indexing
tableColumns => [
  index().on(tableColumns.winnieId),
  index().on(tableColumns.gameId),
  index().on(tableColumns.winConditionId),
]);

export const challengeRelations = relations(challenge, ({ one }) => ({
  winnie: one(winnie, {
    fields: [challenge.winnieId],
    references: [winnie.id],
  }),
  game: one(game, {
    fields: [challenge.gameId],
    references: [game.id],
  }),
  winCondition: one(winCondition, {
    fields: [challenge.winConditionId],
    references: [winCondition.id],
  }),
}));

export const insertChallengeSchema = createInsertSchema(challenge,
  // this is just refinement of not-omitted columns
  {
    game: string => string.min(1, GAME_REQUIRED)
      .max(MAX_CHALLENGE_TEXT_LENGTH, GAME_TOO_LONG),
    spec: string => string.max(MAX_CHALLENGE_TEXT_LENGTH, SPEC_TOO_LONG).optional(),
    // Left out means no Counter (stored as 0)
    target: () => targetSchema.optional(),
    // Left out or blank means no note (stored as null)
    note: () => noteSchema.optional(),
  })
  .omit({
    id: true,
    winnieId: true,
    gameId: true,
    winConditionId: true,
    status: true,
    pinned: true,
    allPlayers: true,
    position: true,
    count: true,
    losses: true,
    runLosses: true,
    runStartSeconds: true,
    accumulatedSeconds: true,
    runningSince: true,
    resumeOnStart: true,
    createdAt: true,
    updatedAt: true,
  });

// Schema describing a row coming from the DB
export const selectChallengeSchema = createSelectSchema(challenge);

// The CREATION contract - patch stuff may be different in future implementations
/**
 * Type used when creating a database-compatible Challenge.
 */
export type InsertChallenge = z.infer<typeof insertChallengeSchema>;
/**
 * Type used for selecting a Challenge from the database.
 */
export type SelectChallenge = typeof challenge.$inferSelect;
