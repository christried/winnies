// Sends the test message to a webhook sent along (#623): the Create Winnie dialog's, before the Winnie exists. The
// webhook is used for this one post and stored nowhere.
export default defineAuthenticatedEventHandler(async (event) => {
  const body = await readValidatedBody(event, discordWebhookBodySchema.safeParse);

  if (!body.success)
    throwValidationError(body.error);

  return { delivery: await sendDiscordTestMessage(body.data.webhook.url, event.context.user.language ?? null) };
});
