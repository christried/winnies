import type { InjectionKey } from "vue";
import type { ChallengeRow, CompletionAnswer } from "~/stores/winnies";

/** What a Challenge's delete answered: its id, and what the delete did to the Winnie's first completed at. */
export type DeletedChallenge = { id: string } & CompletionAnswer;

/** Opens the Delete Challenge modal for a Challenge. */
export type AskDeleteChallenge = (challenge: ChallengeRow) => void;

const DELETE_CHALLENGE_KEY: InjectionKey<AskDeleteChallenge> = Symbol("delete-challenge");

/**
 * The list hands its one Delete Challenge modal to the rows below it (#423): a row's menu asks, the list's modal confirms.
 * @param ask opens the modal for a Challenge
 */
export function provideDeleteChallenge(ask: AskDeleteChallenge) {
  provide(DELETE_CHALLENGE_KEY, ask);
}

/**
 * What a row's menu calls on Delete: the list's Delete Challenge modal.
 * @returns the function that opens the modal; without a list above it, a no-op
 */
export function useDeleteChallenge(): AskDeleteChallenge {
  return inject(DELETE_CHALLENGE_KEY, () => {});
}
