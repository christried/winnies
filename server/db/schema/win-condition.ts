import { relations } from "drizzle-orm";
import { boolean, index, integer, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { challenge } from "./challenge";
import { game } from "./game";
import { review } from "./review";

// A Variant of a Game as the Catalog knows it (GLOSSARY.md, ADR 0012, spec #654, #701): the one record every
// Challenge of the Game whose Variant reads the same points to, across all Owners, none included. The Challenge
// keeps the text its Owner typed. One that no Challenge points to anymore keeps its last name.
export const winCondition = pgTable("win_condition", {
  id: uuid().primaryKey().defaultRandom(),
  gameId: uuid().notNull().references(() => game.id),

  // The exact trimmed spelling most of its Challenges use, a tie going to the oldest Challenge's (`nameCatalog`); the
  // empty Variant's is empty
  name: text().notNull(),

  // An Admin's fix of the name (#704), none at first: shown in place of the majority's (`winConditionName`), which
  // `name` keeps
  adminName: text(),

  // An Admin's Expected time in seconds (#706), of one Unit (ADR 0016), whole minutes from `MIN_EXPECTED_SECONDS` to
  // `MAX_EXPECTED_SECONDS`, none at first: it is the Expected time whatever is counted later, and none brings the median
  // of the counted times back
  adminExpectedSeconds: integer(),

  // An Admin's Countable choice (ADR 0016, #838), none at first: without it the Variant is Countable when any of its
  // counted times that count came from a Challenge with a Counter (`isCountable`)
  adminCountable: boolean(),

  // An Admin's verdict (#703): a Rejected Variant is never suggested, nor any of a Rejected Game, which keeps its
  // own; approving one approves its Game
  review: review().notNull().default("unreviewed"),

  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
},
// indexing
tableColumns => [
  index().on(tableColumns.gameId),
]);

// The keys that lead to a Variant within its Game: a Challenge of the Game whose Variant text has one of
// them as its key (`catalogKey`) is that Variant's. A key leads to one Variant per Game; the empty Variant's
// is the empty key.
export const winConditionKey = pgTable("win_condition_key", {
  gameId: uuid().notNull().references(() => game.id),
  key: text().notNull(),
  winConditionId: uuid().notNull().references(() => winCondition.id),
},
// indexing
tableColumns => [
  primaryKey({
    columns: [tableColumns.gameId, tableColumns.key],
  }),
  index().on(tableColumns.winConditionId),
]);

// Where a Variant merged away went (#707): the one it is part of now, which a merge of that one moves on. A list
// sent before the merge still names the old id, and a Surprise's reroll keeps its Game out by it (spec #655, #713).
export const winConditionMerge = pgTable("win_condition_merge", {
  // The merged-away Variant's id: its row is gone
  winConditionId: uuid().primaryKey(),
  intoId: uuid().notNull().references(() => winCondition.id, { onDelete: "cascade" }),
},
// indexing
tableColumns => [
  index().on(tableColumns.intoId),
]);

export const winConditionRelations = relations(winCondition, ({ one, many }) => ({
  game: one(game, {
    fields: [winCondition.gameId],
    references: [game.id],
  }),
  challenges: many(challenge),
  keys: many(winConditionKey),
}));

export const winConditionKeyRelations = relations(winConditionKey, ({ one }) => ({
  winCondition: one(winCondition, {
    fields: [winConditionKey.winConditionId],
    references: [winCondition.id],
  }),
}));
