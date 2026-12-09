import { updateChallengeIn } from "~~/server/db/queries/challenge";
import { unwinChallengeIn, winWhenReached } from "~~/server/db/queries/completion";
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
  const updatedChallenge = await writeToRun({ challengeId: id }, event.context.user.id, tx => edit.status === "won"
    ? winWhenReached(tx, id)
    : edit.status
      ? unwinChallengeIn(tx, id)
      : updateChallengeIn(tx, id, edit));

  if (!updatedChallenge)
    throw apiError("challenge-not-updated");

  // The write has committed: a new Won and a first Complete post to Discord after the answer (#624)
  const { answer, events } = discordEventsOf(updatedChallenge);
  postToDiscordAfter(event, updatedChallenge.winnieId, events);

  return answer;
});
