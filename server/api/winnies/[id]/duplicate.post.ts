import { winnieBelongsTo } from "~~/server/db/queries/ownership";
import { copyWinnie, findWinnieWithChallenges } from "~~/server/db/queries/winnie";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = await getValidatedRouterParams(event, idParamSchema.parse);
  const ownerId = event.context.user.id;

  const ownsWinnie = await winnieBelongsTo(winnieId, ownerId);

  if (!ownsWinnie)
    throw createError({ statusCode: 403, statusMessage: "Not your Winnie." });

  // The Duplicate dialog's name (#508), checked before the Copy's transaction, so a refused name claims no Quota. A
  // request with no body at all names the copy as before.
  const body = await readValidatedBody(event, sent => duplicateBodySchema.safeParse(sent ?? {}));

  if (!body.success)
    throwValidationError(body.error, 400);

  // The Winnie is read and the Quotas are checked in the Copy's own transaction: another tab that deleted the
  // Winnie midway gets the 404 from there
  return copyWinnie({
    readSource: tx => findWinnieWithChallenges(winnieId, tx),
    ownerId,
    name: body.data.name ?? (original => winnieCopyName(original.name)),
  });
});
