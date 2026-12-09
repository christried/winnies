import { winnieBelongsTo } from "~~/server/db/queries/ownership";
import { giveUpWinnie } from "~~/server/db/queries/timer";
import { findWinnieWithChallenges } from "~~/server/db/queries/winnie";
import { postToDiscordAfter } from "~~/server/utils/discord-notifications";

// Give up (spec #165): the Owner gives up a Running or Paused Winnie. Every timer stops, Last played is set, and the
// Winnie stands still until it is picked up again (`pick-up.post.ts`). Answered as the timer route answers. The give up posts
// to Discord after the answer (#724); picking up again posts nothing.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  const ownsWinnie = await winnieBelongsTo(winnieId, event.context.user.id);
  if (!ownsWinnie)
    throw apiError("not-your-winnie");

  const givenUp = await giveUpWinnie(winnieId);
  if (!givenUp)
    throw apiError("cannot-give-up");

  postToDiscordAfter(event, winnieId, { firstCompleted: false, givenUp: true });

  return {
    changed: true,
    winnie: await findWinnieWithChallenges(winnieId),
    serverNow: await serverTimestamp(),
  };
});
