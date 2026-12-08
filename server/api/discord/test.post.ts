// Sends the test message to a webhook sent along (#623): the Create Winnie dialog's, before the Winnie exists, named by
// the name typed so far when there is one (#633). The webhook is used for this one post and stored nowhere.
export default defineAuthenticatedEventHandler(async (event) => {
  const body = await readValidatedBody(event, discordTestAlongSchema.safeParse);

  if (!body.success)
    throwValidationError(body.error);

  return { delivery: await sendDiscordTestMessage(body.data.webhook.url, event.context.user.language ?? null, body.data.winnie ?? null) };
});
