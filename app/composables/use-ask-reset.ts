import type { InjectionKey } from "vue";

/** Opens the last-Life dialog for the Challenge whose Loss would take a Gauntlet's last Life (#735). */
export type AskReset = (challengeId: string) => void;

const ASK_RESET_KEY: InjectionKey<AskReset> = Symbol("ask-reset");

/**
 * The list hands its one last-Life dialog to the rows below it, as it does its Delete Challenge modal: a row's Loss
 * counter asks, the list's dialog confirms.
 * @param ask opens the dialog for a Challenge
 */
export function provideAskReset(ask: AskReset) {
  provide(ASK_RESET_KEY, ask);
}

/**
 * What a row's Loss counter calls for the Loss that would be the Reset: the list's last-Life dialog.
 * @returns the function that opens the dialog; without a list above it, a no-op
 */
export function useAskReset(): AskReset {
  return inject(ASK_RESET_KEY, () => {});
}
