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

/** Whom an assign puts: a Player, by their id, or All (#684), the whole team on a Challenge. */
export const assignWhoSchema = z.union([
  z.uuid(),
  z.literal("all"),
]);

/**
 * How an assign puts them (#684). `add` puts them on the target; under the one-Challenge rule a Player then leaves the
 * Challenge they were on, with "several at once" they stay there too. `move` takes them off `from` and puts them on the
 * target (a chip dragged from row to row). `remove` takes them off the target alone (a check box unticked, a chip dragged
 * off the list). The Bench as the target takes them off every Challenge, whatever the mode but `remove`.
 */
export const ASSIGN_MODES = ["add", "move", "remove"] as const;

/** How an assign puts a Player or All. */
export type AssignMode = typeof ASSIGN_MODES[number];

const INVALID: FieldErrorCode = "invalid";

/**
 * What putting a Player or All on a Challenge or on the Bench sends (#683, #684): who, the target, the mode (an add when
 * left out) and, for a move, the Challenge it leaves.
 */
export const assignBodySchema = z.object({
  player: assignWhoSchema,
  target: assignTargetSchema,
  mode: z.enum(ASSIGN_MODES).default("add"),
  from: z.uuid().optional(),
}).superRefine((body, context) => {
  if (body.mode === "move" && body.from === undefined) {
    context.addIssue({
      code: "custom",
      path: ["from"],
      message: INVALID,
    });
  }
  if (body.mode === "remove" && body.target === "bench") {
    context.addIssue({
      code: "custom",
      path: ["target"],
      message: INVALID,
    });
  }
});

/** What an assign asks, once read: who, where to, how, and the Challenge a move leaves. */
export type AssignBody = z.output<typeof assignBodySchema>;
