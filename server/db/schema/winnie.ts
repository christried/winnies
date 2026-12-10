import type { z } from "zod";
import type { FieldErrorCode } from "../../../shared/utils/api-error";
import { relations, sql } from "drizzle-orm";

import { boolean, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { winnieNameSchema } from "../../../shared/schemas/winnie";

import { user } from "./auth";
import { challenge } from "./challenge";
import { winnieDiscord } from "./discord";
import { player } from "./player";

export const winnie = pgTable("winnie", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),

  ownerId: uuid().notNull().references(() => user.id, { onDelete: "cascade" }),

  // The share code (ADR 0009, #610): the Share Link's key, never changed. The database draws it at random with the row
  // (`draw_share_code()`, migration 0011), so a deployment from before the column still creates Winnies while the next
  // one builds. The unique index refuses a code a Winnie already has: `insertWinnie` then draws again.
  shareCode: text().notNull().default(sql`draw_share_code()`),
  // The Share Link's key before 1.5.0: read only to lead an old `/shared/<uuid>` address to the new one.
  shareSlug: uuid().notNull().defaultRandom(),

  // Winnie settings (GLOSSARY.md, spec #481): whether the Winnie has Players, with the Bench in the Workspace. Off hides
  // the team and keeps it. A Duplicate carries it; Play this myself! starts with it off.
  playersOn: boolean().notNull().default(false),
  // Winnie settings (spec #481, #684): whether a Player can be on several Challenges at once. Off, putting a Player on a
  // Challenge takes them off the one they were on; switching it off moves nobody. A Duplicate carries it; Play this
  // myself! starts with it off.
  severalAtOnce: boolean().notNull().default(false),

  // Winnie settings (GLOSSARY.md, spec #603): whether its Challenges count their Losses. A Copy carries it (#618).
  trackLosses: boolean().notNull().default(false),

  // Timer
  totalAccumulatedSeconds: integer().notNull().default(0),
  totalRunningSince: timestamp({ withTimezone: true }),

  // Set by the write that first makes the Winnie Complete; nothing clears it (#182)
  firstCompletedAt: timestamp({ withTimezone: true }),

  // Last played (GLOSSARY.md): set by every write that starts or stops the Total Timer or makes the Winnie Complete, and by nothing else (#569)
  lastPlayedAt: timestamp({ withTimezone: true }),

  // Given up (GLOSSARY.md, spec #165): the moment the Owner gave it up, empty unless it is Given up. Giving up sets it,
  // picking it up again empties it; the Winnie state reads it (`winnieState`). A Copy starts without it.
  givenUpAt: timestamp({ withTimezone: true }),

  // Still running? (GLOSSARY.md, #622). Since when the Total Timer has run with no Challenge Timer running: every write
  // that starts or stops a timer ends on `followAloneSince`, which sets or clears it.
  totalAloneSince: timestamp({ withTimezone: true }),
  // Until when Keep running holds the question. A moment that has passed holds nothing; nothing clears it.
  keepRunningUntil: timestamp({ withTimezone: true }),

  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => sql`now()`),

},
// indexing
tableColumns => [
  index().on(tableColumns.ownerId),
  uniqueIndex().on(tableColumns.shareSlug),
  uniqueIndex().on(tableColumns.shareCode),
]);

export const winnieRelations = relations(winnie, ({ many, one }) => ({
  challenges: many(challenge),
  // Its team (spec #481), kept while Players is off
  players: many(player),
  // Its Discord notifications (#623): a row of their own, read only through an allow list of columns.
  discord: one(winnieDiscord),
  // The Owner, for what a public read may know of them: their language, which the Overlay speaks (#545).
  owner: one(user, {
    fields: [winnie.ownerId],
    references: [user.id],
  }),
}));

const NAME_REQUIRED: FieldErrorCode = "name-required";

export const insertWinnieSchema = createInsertSchema(winnie,
  // this is just refinement of not-omitted columns
  {
    name: () => winnieNameSchema,
  }).omit({
  id: true,
  ownerId: true,
  shareCode: true,
  shareSlug: true,
  totalAccumulatedSeconds: true,
  totalRunningSince: true,
  firstCompletedAt: true,
  lastPlayedAt: true,
  givenUpAt: true,
  totalAloneSince: true,
  keepRunningUntil: true,
  createdAt: true,
  updatedAt: true,
});

/**
 * The Winnie's own update (#618): a rename, Track losses, Players (#682), "several at once" (#684), or any of them together. Each part may come
 * alone, as the Winnie settings dialog saves each change on its own; a body with none is refused on the name, as a
 * rename without one always was.
 */
export const updateWinnieSchema = insertWinnieSchema.partial().superRefine((body, context) => {
  if (body.name === undefined && body.trackLosses === undefined && body.playersOn === undefined && body.severalAtOnce === undefined) {
    context.addIssue({
      code: "custom",
      path: ["name"],
      message: NAME_REQUIRED,
    });
  }
});

// Schema describing a row coming from the DB
export const selectWinnieSchema = createSelectSchema(winnie);

// The CREATION contract - patch stuff may be different in future implementations
/**
 * Type used when creating a database-compatible Winnie.
 */
export type InsertWinnie = z.infer<typeof insertWinnieSchema>;
/**
 * Type used for selecting a Winnie from the database.
 */
export type SelectWinnie = typeof winnie.$inferSelect;
