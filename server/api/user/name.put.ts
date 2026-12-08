import { updateUserName } from "~~/server/db/queries/user";

// The Owner's Display name (#613, spec #602): the one route that writes it, trimmed, 1 to 30 characters.
export default defineAuthenticatedEventHandler(async (event) => {
  const result = await readValidatedBody(event, displayNameBodySchema.safeParse);

  if (!result.success)
    throwValidationError(result.error);

  const saved = await updateUserName(event.context.user.id, result.data.name);
  // The session's cached copy holds the name: the account menu reads it on the next page load.
  await refreshSessionCache(event);

  return saved;
});
