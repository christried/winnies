import { relations } from "drizzle-orm";
import { index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { winnie } from "./winnie";

// A Winnie's Players (GLOSSARY.md, spec #481): the named members of its team, at most `MAX_PLAYERS_PER_WINNIE`, deleted
// with the Winnie. Written only through `server/db/queries/players.ts`, which keeps the rules.
export const player = pgTable("player", {
  id: uuid().primaryKey().defaultRandom(),
  winnieId: uuid().notNull().references(() => winnie.id, { onDelete: "cascade" }),

  // What the Owner typed, trimmed: 1 to 20 characters, never translated
  name: text().notNull(),
  // The index of the Player's colour, 0 to 11 (`--player-1` … `--player-12`): the lowest one the Winnie's other Players
  // don't have when they were added. No two Players of a Winnie share one.
  colour: integer().notNull(),

  // The order of the team: the Bench and the legend list the Players as they were added
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, tableColumns => [
  index().on(tableColumns.winnieId),
  uniqueIndex().on(tableColumns.winnieId, tableColumns.colour),
]);

export const playerRelations = relations(player, ({ one }) => ({
  winnie: one(winnie, {
    fields: [player.winnieId],
    references: [winnie.id],
  }),
}));

/** A Player as stored. */
export type SelectPlayer = typeof player.$inferSelect;
