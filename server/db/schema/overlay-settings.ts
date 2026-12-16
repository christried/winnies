import { sql } from "drizzle-orm";
import { boolean, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { LOOKS } from "../../../shared/constants";
import {
  OVERLAY_SETTINGS_DEFAULTS as DEFAULTS,
  OVERLAY_BACKGROUNDS,
  OVERLAY_FONTS,
  OVERLAY_MOTIONS,
  OVERLAY_PALETTES,
  OVERLAY_PLACEMENTS,
  OVERLAY_SIZES,
  OVERLAY_WIDTHS,
  OVERLAY_WON,
} from "../../../shared/schemas/overlay-settings";
import { user } from "./auth";

// An Owner's Overlay settings (spec #477, #688): one row per Owner, made with its defaults the first time it is read or
// written, and deleted with its Owner. One column per field, each with the default of today's look
// (`shared/schemas/overlay-settings.ts`, which also holds every field's keys and range: the API checks them, the table
// does not). The Overlay's snapshot reads it by its Winnie's Owner, and names no Owner.
export const overlaySettings = pgTable("overlay_settings", {
  userId: uuid().primaryKey().references(() => user.id, { onDelete: "cascade" }),

  // What shows (#689, #694, #695) and where the Won Challenges go (#688)
  showName: boolean().notNull().default(DEFAULTS.showName),
  showTotal: boolean().notNull().default(DEFAULTS.showTotal),
  showProgress: boolean().notNull().default(DEFAULTS.showProgress),
  showTimers: boolean().notNull().default(DEFAULTS.showTimers),
  showConditions: boolean().notNull().default(DEFAULTS.showConditions),
  showCounters: boolean().notNull().default(DEFAULTS.showCounters),
  showLosses: boolean().notNull().default(DEFAULTS.showLosses),
  showFaces: boolean().notNull().default(DEFAULTS.showFaces),
  showPinned: boolean().notNull().default(DEFAULTS.showPinned),
  showPlayers: boolean().notNull().default(DEFAULTS.showPlayers),
  showWinniebert: boolean().notNull().default(DEFAULTS.showWinniebert),
  won: text({ enum: OVERLAY_WON }).notNull().default(DEFAULTS.won),

  // Where it sits and how big it is (#690)
  placement: text({ enum: OVERLAY_PLACEMENTS }).notNull().default(DEFAULTS.placement),
  width: text({ enum: OVERLAY_WIDTHS }).notNull().default(DEFAULTS.width),
  size: text({ enum: OVERLAY_SIZES }).notNull().default(DEFAULTS.size),

  // The font (#691)
  font: text({ enum: OVERLAY_FONTS }).notNull().default(DEFAULTS.font),

  // Paging (#688): Challenges and seconds a page
  perPage: integer().notNull().default(DEFAULTS.perPage),
  pageSeconds: integer().notNull().default(DEFAULTS.pageSeconds),

  // Background and colours (#692): the opacity in percent, the Own palette's colour a hex colour or null for none
  // (#829). The colour keeps the column of the own accent it replaces (#692), so no migration renames it.
  background: text({ enum: OVERLAY_BACKGROUNDS }).notNull().default(DEFAULTS.background),
  opacity: integer().notNull().default(DEFAULTS.opacity),
  palette: text({ enum: OVERLAY_PALETTES }).notNull().default(DEFAULTS.palette),
  colour: text("accent"),

  // Motion (#693)
  motion: text({ enum: OVERLAY_MOTIONS }).notNull().default(DEFAULTS.motion),
  confetti: boolean().notNull().default(DEFAULTS.confetti),

  // The Overlay's own Look (spec #653, #720): Kawaii for every row that was there before it
  look: text({ enum: LOOKS }).notNull().default(DEFAULTS.look),

  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => sql`now()`),
});
