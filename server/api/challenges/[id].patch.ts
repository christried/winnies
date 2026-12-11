import { updateChallengeIn } from "~~/server/db/queries/challenge";
import { unwinChallengeIn, winWhenReached } from "~~/server/db/queries/completion";
import { playChallenge, playIfTargetWins, refusePinInOrder } from "~~/server/db/queries/in-order";
import { writeToRun } from "~~/server/db/queries/ownership";
import { discordEventsOf, postToDiscordAfter } from "~~/server/utils/discord-notifications";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);

  const result = await readValidatedBody(event, updateChallengeSchema.safeParse);
  if (!result.success)
    throwValidationError(result.error);
  const edit = result.data;

  // Another Owner's Challenge is refused, and so is one of a Given up Winnie, which stands still (spec #165).
  // Winning may complete the whole Winnie as well, also a win an edit makes by lowering the Target
  // In order (#739) a Won plays the Challenge, a Target that wins it too, and a Pin is refused; un-winning and edits
  // always go through
  const updatedChallenge = await writeToRun({ challengeId: id }, event.context.user.id, async (tx, winnieId) => {
    if (edit.status === "won") {
      await playChallenge(tx, winnieId, id);
      return winWhenReached(tx, id);
    }
    if (edit.status)
      return unwinChallengeIn(tx, id);
    if (edit.pinned)
      await refusePinInOrder(tx, winnieId);
    if (edit.target !== undefined)
      await playIfTargetWins(tx, winnieId, id, edit.target ?? 0);
    return updateChallengeIn(tx, id, edit);
  });

  if (!updatedChallenge)
    throw apiError("challenge-not-updated");

  // The write has committed: a new Won and a first Complete post to Discord after the answer (#624)
  const { answer, events } = discordEventsOf(updatedChallenge);
  postToDiscordAfter(event, updatedChallenge.winnieId, events);

  return answer;
});
