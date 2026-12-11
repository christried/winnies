import { createWinnie } from "../db/queries/winnie";
import { insertWinnieSchema, refuseGauntletSettingOnStandard } from "../db/schema";

export default defineAuthenticatedEventHandler(async (event) => {
  // A Standard Winnie takes no Lives of its own (spec #698): they belong to a Gauntlet
  const result = await readValidatedBody(event, insertWinnieSchema.extend({
    discord: createDiscordSchema.optional(),
  }).superRefine(refuseGauntletSettingOnStandard).safeParse);

  if (!result.success)
    throwValidationError(result.error);

  // The name and the Winnie settings (Track losses, #618; the Discord notifications, #623; the Game Mode and its Lives,
  // spec #698) are stored together; the Quota is checked in the creation's own transaction
  return createWinnie({ ...result.data, ownerId: event.context.user.id });
});
