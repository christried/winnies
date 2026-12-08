import { chooseAvatar } from "~~/server/db/queries/avatar";

// An Owner chooses their Avatar (#614, spec #602): the sign-in picture, their uploaded picture or their initial.
export default defineAuthenticatedEventHandler(async (event) => {
  const result = await readValidatedBody(event, avatarChoiceBodySchema.safeParse);

  if (!result.success)
    throwValidationError(result.error);

  const saved = await chooseAvatar(event.context.user.id, result.data.avatar);
  await refreshSessionCache(event);

  return saved;
});
