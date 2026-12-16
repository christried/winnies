import { relations, sql } from "drizzle-orm";
import { boolean, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { winnie } from "./winnie";

/**
 * What Discord answered a post: its status and the message of its error body, or no status when no answer came in time
 * (#623). The last failed answer is kept, so the Owner can be told why the posts stopped (#624).
 */
export interface DiscordAnswer {
  /** The HTTP status, or null for no answer. */
  status: number | null;
  /** The `message` of Discord's error body, e.g. "Unknown Webhook"; null when it sent none. */
  message: string | null;
}

/**
 * Whether Discord took a post, and if not, what it answered (`server/utils/discord.ts`): the server's answer to a test
 * message, which the client reads too (`app/utils/discord-settings.ts`).
 */
export type DiscordDelivery
  = | { delivered: true }
    | { delivered: false; answer: DiscordAnswer };

// The Discord notifications of a Winnie (GLOSSARY.md, spec #603): at most one row per Winnie, deleted with it. A table
// of its own, so no read of the Winnie's whole row carries the webhook. The webhook is kept only encrypted
// (`server/utils/webhook-cipher.ts`); its last four characters are all of it that is ever read out again.
export const winnieDiscord = pgTable("winnie_discord", {
  winnieId: uuid().primaryKey().references(() => winnie.id, { onDelete: "cascade" }),

  // The webhook, sealed with DISCORD_WEBHOOK_KEY for this Winnie: `v1.<iv>.<ciphertext>.<tag>`
  webhookSealed: text().notNull(),
  // The last four characters of its token: what the Owner sees of it
  webhookLastFour: text().notNull(),

  // What posts: a Won, the first Complete (#624; the Celebration of spec #629) and a Loss (spec #629), a give up (spec #165,
  // #724) and a Gauntlet's Reset (spec #698). All start off.
  notifyWon: boolean().notNull().default(false),
  notifyComplete: boolean().notNull().default(false),
  notifyLoss: boolean().notNull().default(false),
  notifyGiveUp: boolean().notNull().default(false),
  notifyReset: boolean().notNull().default(false),

  // The failed posts in a row; a post Discord takes sets it back to 0 (#624)
  failuresInARow: integer().notNull().default(0),
  // When posting was paused after too many failures in a row; null while it posts. A saved webhook or a test that
  // Discord takes lifts it.
  pausedAt: timestamp({ withTimezone: true }),
  // Discord's answer to the last failed post
  lastAnswer: jsonb().$type<DiscordAnswer>(),

  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => sql`now()`),
});

export const winnieDiscordRelations = relations(winnieDiscord, ({ one }) => ({
  winnie: one(winnie, {
    fields: [winnieDiscord.winnieId],
    references: [winnie.id],
  }),
}));

/**
 * What the Owner's Winnie payload carries of its Discord notifications (spec #603, Secrecy): the webhook's last four
 * characters, the five switches, since when posting is paused, and what Discord last answered a failed post, which the
 * paused warning says (#624). Never the webhook.
 */
export const DISCORD_SUMMARY_COLUMNS = {
  webhookLastFour: true,
  notifyWon: true,
  notifyComplete: true,
  notifyLoss: true,
  notifyGiveUp: true,
  notifyReset: true,
  pausedAt: true,
  lastAnswer: true,
} as const;

/** The Discord notifications as the Owner reads them; null when no webhook is saved. */
export type DiscordSummary = Pick<typeof winnieDiscord.$inferSelect, keyof typeof DISCORD_SUMMARY_COLUMNS>;
