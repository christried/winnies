import { sql } from "drizzle-orm";
import { boolean, index, integer, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { challenge } from "./challenge";
import { player } from "./player";

// Who plays what (spec #481, #683): a Player on a Challenge. Written only through `server/db/queries/players.ts`, which
// keeps the rules: only Open Challenges take Players, a Won takes every Player off its Challenge. Deleting the Challenge
// or the Player deletes its rows.
export const assignment = pgTable("assignment", {
  challengeId: uuid().notNull().references(() => challenge.id, { onDelete: "cascade" }),
  playerId: uuid().notNull().references(() => player.id, { onDelete: "cascade" }),
  // When the Player was put on: a Challenge's chips stand in this order. The clock of the statement, not of the
  // transaction, so two put on in one write keep their order.
  assignedAt: timestamp({ withTimezone: true }).notNull().default(sql`clock_timestamp()`),
}, tableColumns => [
  primaryKey({
    columns: [tableColumns.challengeId, tableColumns.playerId],
  }),
  index().on(tableColumns.playerId),
]);

// Who won a Challenge (spec #481): the Players on it when it was Won, with their names at that moment, kept for
// statistics later (#478), for the Won's Discord post (#686), which is built after the Won has committed, and as the
// Winners the reads show on the Won Challenge (spec #791, #799). A Won writes the rows, an un-win and a Reset delete
// them. A removed Player's row stays, with the name and no Player.
export const winner = pgTable("winner", {
  id: uuid().primaryKey().defaultRandom(),
  challengeId: uuid().notNull().references(() => challenge.id, { onDelete: "cascade" }),
  playerId: uuid().references(() => player.id, { onDelete: "set null" }),
  // The Player's name when the Challenge was Won: a rename later changes nothing here
  name: text().notNull(),
  // The row's place in the record, from 0: the Challenge's chips' order, or the team's for All (#686)
  position: integer().notNull().default(0),
  // Whether the Challenge had All when it was Won, so that every Player stands here (#686): its Discord post says
  // "Played by everyone.", which comparing the rows with the team could not tell from a team of single Players
  viaAll: boolean().notNull().default(false),
}, tableColumns => [
  index().on(tableColumns.challengeId),
]);

/** A Player on a Challenge, as stored. */
export type SelectAssignment = typeof assignment.$inferSelect;

/**
 * One of a Won Challenge's Winners as the reads send them (spec #791, #799): a row of its record of winners (spec #481),
 * with the name they had at the Won and its initials, their Player while on the team (null once removed), and whether
 * the Challenge was Won with All.
 */
export interface WinnerView {
  challengeId: string;
  playerId: string | null;
  name: string;
  initials: string;
  all: boolean;
}
