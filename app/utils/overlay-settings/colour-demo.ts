import type { PreviewWinnie } from "./preview";
import { sortChallenges } from "../../../shared/utils/sort-challenge";

// The preview's colour demo (#830, spec #807 stories 21 to 24): a change of palette or colour shows what it colours,
// which is what runs. For a few seconds the preview draws its Winnie Running, its first Open Challenge with it, then
// its snapshot again. The demo is the preview's own: nothing is written, and the real Overlay is not touched.

/** How long the preview shows the demo after a change of colour, in milliseconds: about three seconds. */
export const COLOUR_DEMO_MS = 3000;

/**
 * The Winnie the preview draws during the colour demo: Running, with its first Open Challenge running, or, when it is
 * Complete, its first Challenge, open again and running. The first is the one the Overlay shows first. Its timers go on
 * from where they stand. A Winnie without Challenges is drawn as it is.
 * @param winnie the Winnie on show: the chosen one's snapshot or the Example run's sample
 * @param at when the demo started: the Total Timer and the Challenge's run from there
 * @returns the Winnie to draw while the demo lasts
 */
export function colourDemo(winnie: PreviewWinnie, at: Date): PreviewWinnie {
  const order = sortChallenges([...winnie.challenges]);
  const first = order.find(challenge => challenge.status !== "won") ?? order[0];
  if (!first)
    return winnie;
  const since = at.toISOString();
  return {
    ...winnie,
    givenUpAt: null,
    totalRunningSince: winnie.totalRunningSince ?? since,
    challenges: winnie.challenges.map(challenge => challenge.id === first.id
      ? {
          ...challenge,
          status: "active",
          runningSince: challenge.status !== "won" && challenge.runningSince !== null
            ? challenge.runningSince
            : since,
        }
      : challenge),
  };
}
