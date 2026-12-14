// schema generated with dlx auth@latest generate
import { relations, sql } from "drizzle-orm";
import {
  boolean,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { AVATAR_CHOICES, DEFAULT_LOOK, LANGUAGES, LOOKS, ROLES, THEME_PREFERENCE } from "../../../shared/constants";

export const user = pgTable("user", {
  id: uuid("id")
    .default(sql`pg_catalog.gen_random_uuid()`)
    .primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
  theme: text("theme", { enum: THEME_PREFERENCE }).default("system").notNull(),
  reduceMotion: boolean("reduce_motion").default(false).notNull(),
  // Nullable with no default: an Owner who never chose a language gets English (ADR 0010).
  language: text("language", { enum: LANGUAGES }),
  // The Look (#715, spec #653): Kawaii unless the Owner chose Minimal.
  look: text("look", { enum: LOOKS }).default(DEFAULT_LOOK).notNull(),
  // An Admin is an Owner with the role `admin` (#584). Only the database and the admin panel write it.
  role: text("role", { enum: ROLES }).default("user").notNull(),
  // Which Avatar the Owner chose (#614): the sign-in picture (`image`) unless they chose otherwise.
  avatar: text("avatar", { enum: AVATAR_CHOICES }).default("sign-in").notNull(),
  // The content hash of the Owner's uploaded picture (the `avatar` table's row), null without one. A copy, so the
  // session's user carries it and every page draws the upload's address without a read of its own.
  avatarHash: text("avatar_hash"),
  // The version of the newest Release the Owner has seen (What's new, #631). Nullable with no default: an account from
  // before 1.6.2 has seen none, and is shown the newest only. A new account starts at the current version, which Better
  // Auth writes (`accountFields`), since the database knows no version.
  releaseSeen: text("release_seen"),
});

export const session = pgTable(
  "session",
  {
    id: uuid("id")
      .default(sql`pg_catalog.gen_random_uuid()`)
      .primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  table => [
    index("session_userId_idx").on(table.userId),
  ],
);

export const account = pgTable(
  "account",
  {
    id: uuid("id")
      .default(sql`pg_catalog.gen_random_uuid()`)
      .primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  table => [
    index("account_userId_idx").on(table.userId),
  ],
);

export const verification = pgTable(
  "verification",
  {
    id: uuid("id")
      .default(sql`pg_catalog.gen_random_uuid()`)
      .primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  table => [
    index("verification_identifier_idx").on(table.identifier),
  ],
);

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));
