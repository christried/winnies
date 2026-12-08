import type { Buffer } from "node:buffer";
import { customType, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { user } from "./auth";

/** Postgres `bytea`, which Drizzle has no column for: the driver hands over and takes a `Buffer`. */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

// An Owner's uploaded Avatar (#614, spec #602): one row per Owner, the 256 × 256 WebP the server made of the upload,
// without metadata, and its content hash. It goes with Remove picture and with its Owner. The user's own row repeats
// the hash (`user.avatarHash`), so the session carries it.
export const avatar = pgTable("avatar", {
  userId: uuid().primaryKey().references(() => user.id, { onDelete: "cascade" }),
  bytes: bytea().notNull(),
  hash: text().notNull(),

  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
