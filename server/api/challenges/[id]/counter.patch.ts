import { adjustChallengeCount, setChallengeCounter, setChallengeTarget } from "~~/server/db/queries/challenge";
import { playChallenge, playIfTargetWins } from "~~/server/db/queries/in-order";
import { writeToRun } from "~~/server/db/queries/ownership";
import { discordEventsOf, postToDiscordAfter } from "~~/server/utils/discord-notifications";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: challengeId } = routeParams(event, idParamSchema);

  const requestBody = await readValidatedBody(event, counterSchema.safeParse);
  if (!requestBody.success)
    throwValidationError(requestBody.error);
  const counter = requestBody.data;

  // Another Owner's Challenge is refused, and so is one of a Given up Winnie, which stands still (spec #165).
  // Reaching the Target wins the Challenge (and maybe the Winnie) in the same write
  // A Counter change plays the Challenge (In order, #739); a Target is an edit, unless it wins the Challenge
  const updatedChallenge = await writeToRun({ challengeId }, event.context.user.id, async (tx, winnieId) => {
    if (counter.op === "target") {
      await playIfTargetWins(tx, winnieId, challengeId, counter.target ?? 0);
      return setChallengeTarget(tx, challengeId, counter.target ?? 0);
    }
    await playChallenge(tx, winnieId, challengeId);
    return counter.op === "step"
      ? adjustChallengeCount(tx, challengeId, counter.delta)
      : setChallengeCounter(tx, challengeId, counter.count);
  });

  if (!updatedChallenge)
    throw apiError("challenge-not-updated");

  // The write has committed: a Counter reaching its Target posts its Won to Discord after the answer (#624)
  const { answer, events } = discordEventsOf(updatedChallenge);
  postToDiscordAfter(event, updatedChallenge.winnieId, events);

  return answer;
});
