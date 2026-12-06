import { winnieBelongsTo } from "~~/server/db/queries/ownership";
import { copyWinnie, findWinnieWithChallenges } from "~~/server/db/queries/winnie";
import { INVALID_BAD_REQUEST } from "~~/shared/utils/api-error";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);
  const ownerId = event.context.user.id;

  const ownsWinnie = await winnieBelongsTo(winnieId, ownerId);

  if (!ownsWinnie)
    throw apiError("not-your-winnie");

  // The Duplicate dialog's name (#508), checked before the Copy's transaction, so a refused name claims no Quota. A
  // request with no body at all names the copy as before.
  const body = await readValidatedBody(event, sent => duplicateBodySchema.safeParse(sent ?? {}));

  if (!body.success)
    throwValidationError(body.error, INVALID_BAD_REQUEST);

  // The Winnie is read and the Quotas are checked in the Copy's own transaction: another tab that deleted the
  // Winnie midway gets the 404 from there
  return copyWinnie({
    readSource: tx => findWinnieWithChallenges(winnieId, tx),
    ownerId,
    name: body.data.name ?? (original => winnieCopyName(original.name)),
  });
});
