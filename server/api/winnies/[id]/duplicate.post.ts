import { winnieBelongsTo } from "~~/server/db/queries/ownership";
import { duplicateWinnie } from "~~/server/db/queries/winnie";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = await getValidatedRouterParams(event, idParamSchema.parse);
  const ownerId = event.context.user.id;

  const ownsWinnie = await winnieBelongsTo(winnieId, ownerId);

  if (!ownsWinnie)
    throw createError({ statusCode: 403, statusMessage: "Not your Winnie." });

  // The Quotas are checked in the copy's own transaction
  return duplicateWinnie(ownerId, winnieId);
});
