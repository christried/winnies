import { updateUserTheme } from "~~/server/db/queries/user";

export default defineAuthenticatedEventHandler(async (event) => {
  const result = await readValidatedBody(event, themeBodySchema.safeParse);

  if (!result.success)
    throwValidationError(result.error);

  const saved = await updateUserTheme(event.context.user.id, result.data.theme);
  await refreshSessionCache(event);

  return saved;
});
