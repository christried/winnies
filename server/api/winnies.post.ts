import { createWinnie } from "../db/queries/winnie";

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
