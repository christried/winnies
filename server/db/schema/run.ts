import { relations } from "drizzle-orm";
import { index, integer, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { RUN_OUTCOMES } from "../../../shared/constants";
import { challenge } from "./challenge";
import { winnie } from "./winnie";

export const runOutcome = pgEnum("run_outcome", RUN_OUTCOMES);

// Runs (GLOSSARY.md, spec #698, #736): a Gauntlet's ended Runs, each written by the Reset that ended it
// (`server/db/queries/reset.ts`) and read only through `server/db/queries/runs.ts`. The current Run is the Winnie's own.
// Deleted with the Winnie, and by a switch to Standard; a Copy has none.
export const run = pgTable("run", {
  id: uuid().primaryKey().defaultRandom(),
  winnieId: uuid().notNull().references(() => winnie.id, { onDelete: "cascade" }),
  // Its number, from 1
  number: integer().notNull(),
  // How long it lasted, by the Total Timer
  seconds: integer().notNull(),
  endedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  // The Challenge whose Loss took the last Life, empty once it is deleted, and its game as it read then, kept through a
  // rename and a delete
  endedById: uuid().references(() => challenge.id, { onDelete: "set null" }),
  endedByGame: text().notNull(),
}, tableColumns => [
  uniqueIndex().on(tableColumns.winnieId, tableColumns.number),
  index().on(tableColumns.endedById),
]);

// Each Challenge's part in an ended Run: its time and Losses in the Run and how it ended it. Deleted with the Run and
// with the Challenge.
export const runChallenge = pgTable("run_challenge", {
  runId: uuid().notNull().references(() => run.id, { onDelete: "cascade" }),
  challengeId: uuid().notNull().references(() => challenge.id, { onDelete: "cascade" }),
  seconds: integer().notNull(),
  losses: integer().notNull(),
  outcome: runOutcome().notNull(),
}, tableColumns => [
  primaryKey({
    columns: [tableColumns.runId, tableColumns.challengeId],
  }),
  index().on(tableColumns.challengeId),
]);

export const runRelations = relations(run, ({ many, one }) => ({
  winnie: one(winnie, {
    fields: [run.winnieId],
    references: [winnie.id],
  }),
  challenges: many(runChallenge),
}));

export const runChallengeRelations = relations(runChallenge, ({ one }) => ({
  run: one(run, {
    fields: [runChallenge.runId],
    references: [run.id],
  }),
  challenge: one(challenge, {
    fields: [runChallenge.challengeId],
    references: [challenge.id],
  }),
}));
