import { createWinnie } from "../db/queries/winnie";
import { insertWinnieSchema } from "../db/schema";

export default defineAuthenticatedEventHandler(async (event) => {
  const result = await readValidatedBody(event, insertWinnieSchema.extend({
    discord: createDiscordSchema.optional(),
  }).safeParse);

  if (!result.success)
    throwValidationError(result.error);

  // The name and the Winnie settings (Track losses, #618; the Discord notifications, #623) are stored together; the
  // Quota is checked in the creation's own transaction
  return createWinnie({ ...result.data, ownerId: event.context.user.id });
});
