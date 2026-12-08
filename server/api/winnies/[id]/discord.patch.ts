import { setDiscordSwitches } from "~~/server/db/queries/discord";
import { winnieBelongsTo } from "~~/server/db/queries/ownership";

// Sets the switches of a Winnie's Discord notifications (#623): what posts. Refused while no webhook is saved.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  const body = await readValidatedBody(event, discordSwitchesSchema.safeParse);

  if (!body.success)
    throwValidationError(body.error);

  if (!await winnieBelongsTo(winnieId, event.context.user.id))
    throw apiError("not-your-winnie");

  const updated = await setDiscordSwitches(winnieId, body.data);

  if (!updated)
    throw apiError("no-discord-webhook");

  return updated;
});
