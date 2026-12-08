import { removeAvatar } from "~~/server/db/queries/avatar";

// Remove picture (#614, spec #602): the Owner's uploaded picture is deleted, and their Avatar is the sign-in picture
// again.
export default defineAuthenticatedEventHandler(async (event) => {
  const saved = await removeAvatar(event.context.user.id);
  await refreshSessionCache(event);

  return saved;
});
