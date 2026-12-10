import { relations } from "drizzle-orm";
import { pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { challenge } from "./challenge";

// A Game (GLOSSARY.md, ADR 0011, spec #213): the one record every Challenge whose game reads the same points to,
// across all Owners. Never deleted: a Game no Challenge points to anymore keeps its last name.
export const game = pgTable("game", {
  id: uuid().primaryKey().defaultRandom(),

  // The key of its Challenges' game text (`catalogKey`): what "reads the same" means. One Game per key.
  key: text().notNull(),
  // The exact trimmed spelling most of its Challenges use, a tie going to the oldest Challenge's (`nameGames`)
  name: text().notNull(),

  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
},
// indexing
tableColumns => [
  uniqueIndex().on(tableColumns.key),
]);

export const gameRelations = relations(game, ({ many }) => ({
  challenges: many(challenge),
}));

/**
 * Type used for selecting a Game from the database.
 */
export type SelectGame = typeof game.$inferSelect;
