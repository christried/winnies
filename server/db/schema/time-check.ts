import { boolean, index, integer, pgEnum, pgTable, timestamp, uuid } from "drizzle-orm/pg-core";
import { TIME_CHECK_RESULTS } from "../../../shared/constants";

import { challenge } from "./challenge";
import { winCondition } from "./win-condition";

export const timeCheckResult = pgEnum("time_check_result", TIME_CHECK_RESULTS);

// A Won Challenge's Time check (GLOSSARY.md, ADR 0012, spec #654, #705), read and written only through
// `server/db/queries/time-checks.ts`. A table of its own and not columns of the Challenge: every Owner's write and read
// answers whole Challenge rows, and nothing of a Time check reaches an Owner or a Viewer. A Challenge has a row once it
// is Won, or given a check, after Backstage's migration; it goes with the Challenge.
export const timeCheck = pgTable("time_check", {
  challengeId: uuid().primaryKey().references(() => challenge.id, { onDelete: "cascade" }),

  // When it was last Won from Open, for the list's order: the one that waits longest first. None for a Challenge Won
  // before Backstage and not since, which waits longer than any.
  wonAt: timestamp({ withTimezone: true }),

  // The Admin's check, none until one is given: its result, and the time and the Variant it was given for. A
  // Challenge waits again once either is no longer its own.
  result: timeCheckResult(),
  seconds: integer(),
  winConditionId: uuid().references(() => winCondition.id),
},
// indexing
tableColumns => [
  index().on(tableColumns.winConditionId),
]);

// The counted times (ADR 0012, #705): a time an Admin let count towards a Variant's Expected time, a bare number
// that outlives its Challenge. It counts while its Challenge is deleted, or is Won with this time in this Variant.
// A Challenge has at most one; a new Counts replaces it and Doesn't count removes it. It keeps its Units beside its
// seconds (ADR 0016, #838), and the Expected time is the median of its Variant's counted times per Unit.
export const countedTime = pgTable("counted_time", {
  id: uuid().primaryKey().defaultRandom(),
  winConditionId: uuid().notNull().references(() => winCondition.id),
  seconds: integer().notNull(),
  // Its Units (GLOSSARY.md): its Challenge's Counter's count at the Time check, Overshoot included, else 1 (`unitsOf`)
  units: integer().notNull().default(1),
  // Whether its Challenge had a Counter at the Time check: one that does makes its Variant Countable until an Admin
  // chooses (`isCountable`)
  counter: boolean().notNull().default(false),
  // The Challenge it came from, none once it is deleted
  challengeId: uuid().unique().references(() => challenge.id, { onDelete: "set null" }),
},
// indexing
tableColumns => [
  index().on(tableColumns.winConditionId),
]);
