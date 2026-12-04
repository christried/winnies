import { copyWinnie, findCopySourceBySlug } from "~~/server/db/queries/winnie";

// Play this myself! (#489, spec #486): a Copy of the Winnie behind a Share Link, for whoever is signed in, its Owner
// included. The Share Link is the only key to the source: nothing of its Owner is read or answered.

export default defineAuthenticatedEventHandler(async (event) => {
  const { slug } = await getValidatedRouterParams(event, slugParamSchema.parse);
  const body = await readValidatedBody(event, copyBodySchema.safeParse);

  if (!body.success)
    throwValidationError(body.error, 400);

  // The source is read and the Quotas are checked in the Copy's own transaction
  return copyWinnie({
    // The source as it is at that moment: Challenges the Owner added a moment ago come along
    readSource: async (tx) => {
      const source = await findCopySourceBySlug(slug, tx);

      if (source?.challenges.length === 0) {
        throw createError({
          statusCode: 409,
          statusMessage: "That Winnie has no Challenges to copy.",
          data: { reason: "no-challenges" },
        });
      }

      return source;
    },
    ownerId: event.context.user.id,
    name: body.data.name,
  });
});
