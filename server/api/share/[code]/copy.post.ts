import { copyWinnie, findCopySourceByShareCode } from "~~/server/db/queries/winnie";
import { INVALID_BAD_REQUEST } from "~~/shared/utils/api-error";

// Play this myself! (#489, spec #486): a Copy of the Winnie behind a Share Link, for whoever is signed in, its Owner
// included. The Share Link is the only key to the source: nothing of its Owner is read or answered.

export default defineAuthenticatedEventHandler(async (event) => {
  const { code } = routeParams(event, shareCodeParamSchema);
  const body = await readValidatedBody(event, copyBodySchema.safeParse);

  if (!body.success)
    throwValidationError(body.error, INVALID_BAD_REQUEST);

  // The source is read and the Quotas are checked in the Copy's own transaction
  return copyWinnie({
    // The source as it is at that moment: Challenges the Owner added a moment ago come along
    readSource: async (tx) => {
      const source = await findCopySourceByShareCode(code, tx);

      if (source?.challenges.length === 0)
        throw apiError("no-challenges");

      return source;
    },
    ownerId: event.context.user.id,
    name: body.data.name,
  });
});
