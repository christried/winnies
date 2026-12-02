import { index, pgEnum, pgTable, timestamp, uuid } from "drizzle-orm/pg-core";
import { CREATION_KINDS } from "../../../shared/constants";

import { user } from "./auth";

export const creationKind = pgEnum("creation_kind", CREATION_KINDS);

// The record of creations the Quota counts (#172). A row points at no Winnie and no Challenge, so it
// outlives a delete of what it counts; it goes only with its Owner.
export const creation = pgTable("creation", {
  id: uuid().primaryKey().defaultRandom(),
  ownerId: uuid().notNull().references(() => user.id, { onDelete: "cascade" }),
  kind: creationKind().notNull(),

  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
},
// indexing
tableColumns => [
  index().on(tableColumns.ownerId, tableColumns.kind, tableColumns.createdAt),
]);
