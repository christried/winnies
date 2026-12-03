import type { InjectionKey } from "vue";
import type { ChallengeRow } from "~/stores/winnies";

/** Puts a Challenge's copy in the list below its original. */
export type ShowDuplicate = (copy: ChallengeRow, originalId: string) => void;

const SHOW_DUPLICATE_KEY: InjectionKey<ShowDuplicate> = Symbol("show-duplicate");

/**
 * The list hands the rows below it the way a copy enters it (#418): a row's menu makes the copy, the list slides it in
 * below its original (R15), on the same FLIP as its other moves.
 * @param show puts the copy in the list
 */
export function provideShowDuplicate(show: ShowDuplicate) {
  provide(SHOW_DUPLICATE_KEY, show);
}

/**
 * What a row's menu calls once the server made the copy: the list's slide-in.
 * @returns the function that puts the copy in the list; without a list above it, the store takes the copy as it is
 */
export function useShowDuplicate(): ShowDuplicate {
  const winnieStore = useWinnieStore();
  return inject(SHOW_DUPLICATE_KEY, copy => winnieStore.insertDuplicateChallenge(copy));
}
