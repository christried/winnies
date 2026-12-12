import { winnieBelongsTo } from "~~/server/db/queries/ownership";
import { updateWinnie } from "~~/server/db/queries/winnie";
import { updateWinnieSchema } from "~~/server/db/schema";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  const requestBody = await readValidatedBody(event, updateWinnieSchema.safeParse);

  if (!requestBody.success)
    throwValidationError(requestBody.error);

  const ownsWinnie = await winnieBelongsTo(winnieId, event.context.user.id);

  if (!ownsWinnie)
    throw apiError("not-your-winnie");

  // A rename, Track losses (the Winnie settings dialog, #618), the Game Mode and its Lives (spec #698), the Briefing
  // (#740), or any of them. Not a run write: a Given up Winnie's settings change too.
  return updateWinnie(winnieId, requestBody.data);
});
