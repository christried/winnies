import { copyWinnie, findCopySourceBySlug } from "~~/server/db/queries/winnie";

// Play this myself! (#489, spec #486): a Copy of the Winnie behind a Share Link, for whoever is signed in, its Owner
// included. The Share Link is the only key to the source: nothing of its Owner is read or answered.

export default defineAuthenticatedEventHandler(async (event) => {
  const { slug } = await getValidatedRouterParams(event, slugParamSchema.parse);
  const body = await readValidatedBody(event, copyBodySchema.safeParse);

  if (!body.success)
    throwValidationError(body.error, 400);

  // The source as it is now: Challenges the Owner added a moment ago come along
  const source = await findCopySourceBySlug(slug);

  if (!source)
    throw createError({ statusCode: 404, statusMessage: "That Winnie no longer exists." });

  if (source.challenges.length === 0) {
    throw createError({
      statusCode: 409,
      statusMessage: "That Winnie has no Challenges to copy.",
      data: { reason: "no-challenges" },
    });
  }

  // The Quotas are checked in the Copy's own transaction
  return copyWinnie({
    source,
    ownerId: event.context.user.id,
    name: body.data.name,
  });
});
