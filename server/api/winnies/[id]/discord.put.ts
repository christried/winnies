import { saveDiscordWebhook } from "~~/server/db/queries/discord";
import { winnieBelongsTo } from "~~/server/db/queries/ownership";

// Saves a Winnie's Discord webhook, or replaces the one it has (#623): the current one keeps working until this write.
// Answers what the Owner may see of it, never the webhook.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  const body = await readValidatedBody(event, discordWebhookBodySchema.safeParse);

  if (!body.success)
    throwValidationError(body.error);

  if (!await winnieBelongsTo(winnieId, event.context.user.id))
    throw apiError("not-your-winnie");

  return saveDiscordWebhook(winnieId, body.data.webhook);
});
