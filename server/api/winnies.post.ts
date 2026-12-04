import { createWinnie } from "../db/queries/winnie";
import { insertWinnieSchema } from "../db/schema";

export default defineAuthenticatedEventHandler(async (event) => {
  const result = await readValidatedBody(event, insertWinnieSchema.safeParse);

  if (!result.success)
    throwValidationError(result.error);

  // The Quota is checked in the creation's own transaction
  return createWinnie({ ...result.data, ownerId: event.context.user.id });
});
