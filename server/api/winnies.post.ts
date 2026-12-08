import { createWinnie } from "../db/queries/winnie";
import { insertWinnieSchema } from "../db/schema";

export default defineAuthenticatedEventHandler(async (event) => {
  const result = await readValidatedBody(event, insertWinnieSchema.safeParse);

  if (!result.success)
    throwValidationError(result.error);

  // The name and the Winnie settings (Track losses, #618) are stored together; the Quota is checked in the creation's
  // own transaction
  return createWinnie({ ...result.data, ownerId: event.context.user.id });
});
