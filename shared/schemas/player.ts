import type { FieldErrorCode } from "../utils/api-error";
import { z } from "zod";
import { MAX_PLAYER_NAME_LENGTH } from "../constants";

const REQUIRED: FieldErrorCode = "name-required";
const TOO_LONG: FieldErrorCode = "name-too-long";

// A Player's name (spec #481), for adding and renaming: trimmed, 1 to 20 characters. The Bench's field refuses the same
// before it sends.
export const playerNameSchema = z.string().trim().min(1, REQUIRED).max(MAX_PLAYER_NAME_LENGTH, TOO_LONG);

/** What adding or renaming a Player sends: the name. */
export const playerBodySchema = z.object({ name: playerNameSchema });

/** Where an assign puts a Player: on a Challenge, by its id, or back on the Bench. */
export const assignTargetSchema = z.union([
  z.uuid(),
  z.literal("bench"),
]);

/** Where an assign puts a Player: a Challenge's id or `"bench"`. */
export type AssignTarget = z.infer<typeof assignTargetSchema>;

/**
 * What putting a Player on a Challenge or on the Bench sends (#683): the Player and the target. An object, so "several at
 * once" and All (#684) can add their mode and their `"all"` to it.
 */
export const assignBodySchema = z.object({
  player: z.uuid(),
  target: assignTargetSchema,
});
