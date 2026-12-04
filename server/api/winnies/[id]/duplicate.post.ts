import { winnieBelongsTo } from "~~/server/db/queries/ownership";
import { copyWinnie, findWinnieWithChallenges } from "~~/server/db/queries/winnie";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = await getValidatedRouterParams(event, idParamSchema.parse);
  const ownerId = event.context.user.id;

  const ownsWinnie = await winnieBelongsTo(winnieId, ownerId);

  if (!ownsWinnie)
    throw createError({ statusCode: 403, statusMessage: "Not your Winnie." });

  const original = await findWinnieWithChallenges(winnieId);

  // Edge case: another tab deleted the Winnie midway
  if (!original)
    throw createError({ statusCode: 404, statusMessage: "That Winnie no longer exists." });

  // The Quotas are checked in the Copy's own transaction
  return copyWinnie({
    source: original,
    ownerId,
    name: winnieCopyName(original.name),
  });
});
