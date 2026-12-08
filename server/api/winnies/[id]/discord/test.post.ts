import type { DiscordDelivery } from "~~/server/db/schema/discord";
import { findDiscordSummary, liftDiscordPause, openDiscordWebhook } from "~~/server/db/queries/discord";
import { winnieBelongsTo } from "~~/server/db/queries/ownership";

// Sends the test message to a Winnie's saved webhook (#623): whether Discord took it, and if not, what it answered. A
// test Discord takes lets a paused webhook post again. Refused while no webhook is saved.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);
  const owner = event.context.user;

  if (!await winnieBelongsTo(winnieId, owner.id))
    throw apiError("not-your-winnie");

  const saved = await openDiscordWebhook(winnieId);

  if (!saved)
    throw apiError("no-discord-webhook");

  // A webhook that no longer opens (the key changed) gets no answer from Discord, as an unreachable one
  const delivery: DiscordDelivery = saved.url
    ? await sendDiscordTestMessage(saved.url, owner.language ?? null, saved.winnieName)
    : noDiscordAnswer();

  const discord = delivery.delivered
    ? await liftDiscordPause(winnieId)
    : await findDiscordSummary(winnieId);

  return { delivery, discord };
});
