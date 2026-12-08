import { removeDiscordWebhook } from "~~/server/db/queries/discord";
import { winnieBelongsTo } from "~~/server/db/queries/ownership";

// Removes a Winnie's Discord webhook and its switches (#623): nothing posts from then on. Removing none is no error.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  if (!await winnieBelongsTo(winnieId, event.context.user.id))
    throw apiError("not-your-winnie");

  await removeDiscordWebhook(winnieId);

  setResponseStatus(event, 204);
  return null;
});
