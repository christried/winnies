import { z } from "zod";
import { CHALLENGE_STATUSES } from "#shared/constants";
import { targetSchema } from "../../shared/schemas/challenge";
import { languageSchema, themePreferenceSchema } from "../../shared/schemas/user";
import { winnieNameSchema } from "../../shared/schemas/winnie";
import { insertChallengeSchema } from "../db/schema";

// Additional zod schemas that validate BEFORE hitting the DB:
// These exist independently from the DB and the row schemas created there :)
// These can be passed to Nitro's Methods and allow parsing e.g. route data or user input in endpoints

export const idParamSchema = z.object({
  id: z.uuid("Not a valid id"),
});

export const slugParamSchema = z.object({
  slug: z.uuid("Not a valid share link"),
});

// Play this myself! (#489): the Copy's name is the only thing a Viewer sends, under Create Winnie's rule.
export const copyBodySchema = z.object({
  name: winnieNameSchema,
});

// Duplicate Winnie (#508): the dialog sends the name the Owner chose; without one the copy is named "{name} (copy)".
export const duplicateBodySchema = z.object({
  name: winnieNameSchema.optional(),
});

export const timerActionSchema = z.object({
  action: z.enum(["start", "stop", "reset"]),
});

export const updateChallengeSchema = insertChallengeSchema
  .extend({
    // null is an empty Target: no Counter, stored as 0. Left out, the Target stays as it is.
    target: targetSchema.nullable(),
    pinned: z.boolean(),
    status: z.enum(CHALLENGE_STATUSES),
  })
  .partial()
  // Without this an empty body validates, and the handler writes nothing
  .refine(values => Object.keys(values).length > 0, "Nothing to update");

export const reorderSchema = z.object({
  ids: z.array(z.uuid("Not a valid id"))
    .min(1, "Nothing to reorder")
    .refine(ids => new Set(ids).size === ids.length, "The same challenge appears twice"),
});

export const counterSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("step"),
    // Matches adjustChallengeCount's 1 | -1: the server decides what a step
    // means, the client only says which way.
    delta: z.literal([1, -1]),
  }),
  z.object({
    op: z.literal("target"),
    // null is an empty Target: no Counter, stored as 0
    target: targetSchema.nullable(),
  }),
  z.object({
    // Absolute value instead of increments
    op: z.literal("set"),
    count: z.number().int().min(0, "Count cannot be negative"),
  }),
]);

export const themeBodySchema = z.object({
  theme: themePreferenceSchema,
});

export const motionBodySchema = z.object({
  reduceMotion: z.boolean(),
});

export const languageBodySchema = z.object({
  language: languageSchema,
});
