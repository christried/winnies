import { relations } from "drizzle-orm";
import { index, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { REVIEWS } from "../../../shared/constants";

import { challenge } from "./challenge";
import { winCondition } from "./win-condition";

// An Admin's Review of a Game (spec #654, #702), and of a Win Condition later on.
export const review = pgEnum("review", REVIEWS);

// A Game (GLOSSARY.md, ADR 0011, spec #213): the one record every Challenge whose game reads the same points to,
// across all Owners. A Game no Challenge points to anymore keeps its last name.
export const game = pgTable("game", {
  id: uuid().primaryKey().defaultRandom(),

  // The exact trimmed spelling most of its Challenges use, a tie going to the oldest Challenge's (`nameCatalog`)
  name: text().notNull(),

  // An Admin's verdict (#702): a Rejected Game and its Win Conditions are never suggested; its Challenges stay as typed
  review: review().notNull().default("unreviewed"),

  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

// The keys that lead to a Game (spec #654, #701): a game text whose key (`catalogKey`) is one of them is that Game's.
// What "reads the same" means. A key leads to one Game; a Game has at least the key of its first Challenge's game.
export const gameKey = pgTable("game_key", {
  key: text().primaryKey(),
  gameId: uuid().notNull().references(() => game.id),
},
// indexing
tableColumns => [
  index().on(tableColumns.gameId),
]);

export const gameRelations = relations(game, ({ many }) => ({
  challenges: many(challenge),
  keys: many(gameKey),
  winConditions: many(winCondition),
}));

export const gameKeyRelations = relations(gameKey, ({ one }) => ({
  game: one(game, {
    fields: [gameKey.gameId],
    references: [game.id],
  }),
}));

/**
 * Type used for selecting a Game from the database.
 */
export type SelectGame = typeof game.$inferSelect;
