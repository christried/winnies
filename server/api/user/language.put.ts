import { updateUserLanguage } from "~~/server/db/queries/user";

export default defineAuthenticatedEventHandler(async (event) => {
  const result = await readValidatedBody(event, languageBodySchema.safeParse);

  if (!result.success)
    throwValidationError(result.error);

  const saved = await updateUserLanguage(event.context.user.id, result.data.language);
  await refreshSessionCache(event);

  return saved;
});
