import { relations } from "drizzle-orm";
import { index, pgEnum, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { GENRES_SET_BY } from "../../../shared/utils/genres";

import { challenge } from "./challenge";
import { genre } from "./genre";
import { review } from "./review";
import { winCondition } from "./win-condition";

// Who set a Game's Genres (spec #655, #711)
export const genresSetBy = pgEnum("genres_set_by", GENRES_SET_BY);

// A Game (GLOSSARY.md, ADR 0011, spec #213): the one record every Challenge whose game reads the same points to,
// across all Owners. A Game no Challenge points to anymore keeps its last name.
export const game = pgTable("game", {
  id: uuid().primaryKey().defaultRandom(),

  // The exact trimmed spelling most of its Challenges use, a tie going to the oldest Challenge's (`nameCatalog`)
  name: text().notNull(),

  // An Admin's fix of the name (#704), none at first: shown in place of the majority's (`gameName`), which `name` keeps
  adminName: text(),

  // An Admin's verdict (#702): a Rejected Game and its Variants are never suggested; its Challenges stay as typed
  review: review().notNull().default("unreviewed"),

  // Who set its Genres (spec #655, #711): nobody (none yet, or an Admin handed it back to Winnies), Winnies' sorting
  // (#712), or an Admin, whose choice no sorting overwrites
  genresSetBy: genresSetBy().notNull().default("none"),

  // "Fits no Genre" (spec #655, #712): the fingerprint of the list of Genres (`genreListFingerprint`) Winnies judged it
  // against and found none on; none while it is not so marked. A Game marked against another list than today's is
  // sorted again.
  fitsNoGenreFingerprint: text(),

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

// A Game's Genres (spec #655, #711): one row per Genre of the list (`genre`, ADR 0014), one to three per Game, which the
// writes keep. A Game merged away takes its own along, and a Genre deleted is taken off every Game.
export const gameGenre = pgTable("game_genre", {
  gameId: uuid().notNull().references(() => game.id, { onDelete: "cascade" }),
  genre: text().notNull().references(() => genre.key, { onDelete: "cascade" }),
},
// indexing
tableColumns => [
  primaryKey({
    columns: [tableColumns.gameId, tableColumns.genre],
  }),
]);

export const gameRelations = relations(game, ({ many }) => ({
  challenges: many(challenge),
  genres: many(gameGenre),
  keys: many(gameKey),
  winConditions: many(winCondition),
}));

export const gameKeyRelations = relations(gameKey, ({ one }) => ({
  game: one(game, {
    fields: [gameKey.gameId],
    references: [game.id],
  }),
}));

export const gameGenreRelations = relations(gameGenre, ({ one }) => ({
  game: one(game, {
    fields: [gameGenre.gameId],
    references: [game.id],
  }),
}));

/**
 * Type used for selecting a Game from the database.
 */
export type SelectGame = typeof game.$inferSelect;
