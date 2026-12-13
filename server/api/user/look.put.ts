import { updateUserLook } from "~~/server/db/queries/user";

export default defineAuthenticatedEventHandler(async (event) => {
  const result = await readValidatedBody(event, lookBodySchema.safeParse);

  if (!result.success)
    throwValidationError(result.error);

  const saved = await updateUserLook(event.context.user.id, result.data.look);
  await refreshSessionCache(event);

  return saved;
});
