import { integer, pgTable, text } from "drizzle-orm/pg-core";

// A Genre (GLOSSARY.md, ADR 0014, #835): a kind of game of Winnies' own list, which Admins keep. Until 2.0's review the
// list was in the code; the migration that made this table wrote its 19 Genres. A Game's Genres point to these rows
// (`gameGenre`).
export const genre = pgTable("genre", {
  // What the code, Claude's answers and a Game's Genres name it by: lower-case words, never changed once made
  key: text().primaryKey(),

  // Its name as a person reads it, in each language the app has
  nameEn: text().notNull(),
  nameDe: text().notNull(),

  // What it covers, in one line of English, which Winnies sorts by (#712): only Claude reads it
  description: text().notNull(),

  // Its place in the list, which the admin panel and the Surprise show it in: a later Genre comes after the earlier ones
  position: integer().notNull().generatedAlwaysAsIdentity(),
});

/**
 * Type used for selecting a Genre from the database.
 */
export type SelectGenre = typeof genre.$inferSelect;
