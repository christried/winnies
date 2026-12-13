import type { FieldErrorCode } from "~~/shared/utils/api-error";
import { z } from "zod";
import { MAX_WINNIE_NAME_LENGTH } from "~~/shared/constants";
import { createWinnie } from "../db/queries/winnie";
import { insertWinnieSchema, refuseGauntletSettingOnStandard } from "../db/schema";

const NAME_REQUIRED: FieldErrorCode = "name-required";
const NAME_TOO_LONG: FieldErrorCode = "name-too-long";

// Create Winnie's body. With a Surprise (spec #655, #713) it carries the drawn list, and its name may be empty: the
// Winnie is then named after the hours. Without one the name is required, as ever.
const createWinnieBodySchema = insertWinnieSchema.extend({
  name: z.string().trim().max(MAX_WINNIE_NAME_LENGTH, NAME_TOO_LONG).optional(),
  discord: createDiscordSchema.optional(),
  surprise: surpriseCreateSchema.optional(),
})
  // A Standard Winnie takes no Lives of its own (spec #698): they belong to a Gauntlet
  .superRefine(refuseGauntletSettingOnStandard)
  .superRefine((body, context) => {
    if (!body.surprise && !body.name) {
      context.addIssue({
        code: "custom",
        path: ["name"],
        message: NAME_REQUIRED,
      });
    }
  });

export default defineAuthenticatedEventHandler(async (event) => {
  const result = await readValidatedBody(event, createWinnieBodySchema.safeParse);

  if (!result.success)
    throwValidationError(result.error);

  // The name and the Winnie settings (Track losses, #618; the Discord notifications, #623; the Game Mode and its Lives,
  // spec #698) are stored together, with a Surprise's Challenges (#713); the Quota is checked in the creation's own
  // transaction
  const { name, ...rest } = result.data;
  return createWinnie({ ...rest, name: name || null, ownerId: event.context.user.id });
});
