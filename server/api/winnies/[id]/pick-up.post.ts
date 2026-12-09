import { winnieBelongsTo } from "~~/server/db/queries/ownership";
import { pickUpWinnie } from "~~/server/db/queries/timer";
import { findWinnieWithChallenges } from "~~/server/db/queries/winnie";

// Pick up again (spec #165): a Given up Winnie is Paused again, with Last played and its timers as they were. Answered
// as the timer route answers.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  const ownsWinnie = await winnieBelongsTo(winnieId, event.context.user.id);
  if (!ownsWinnie)
    throw apiError("not-your-winnie");

  const [pickedUp] = await pickUpWinnie(winnieId);
  if (!pickedUp)
    throw apiError("not-given-up");

  return {
    changed: true,
    winnie: await findWinnieWithChallenges(winnieId),
    serverNow: await serverTimestamp(),
  };
});
