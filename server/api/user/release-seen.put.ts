import { APP_VERSION } from "~~/server/constants";
import { markReleaseSeen } from "~~/server/db/queries/user";

// What's new (#631): the dialog's close marks the newest Release it showed as seen. Only raises, and never above this
// build's version.
export default defineAuthenticatedEventHandler(async (event) => {
  const result = await readValidatedBody(event, releaseSeenBodySchema.safeParse);

  if (!result.success)
    throwValidationError(result.error);

  const saved = await markReleaseSeen(event.context.user.id, result.data.version, APP_VERSION);
  await refreshSessionCache(event);

  return saved;
});
