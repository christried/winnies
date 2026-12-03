/**
 * The one action a toast of any kind may carry (#392), such as Try again on an error or Copy Overlay link on a success.
 * Pressed, it runs `run` once; then the toast is dismissed, or, with `replaceWith`, its message becomes that text and the
 * button goes, once `run` took (`actionTook`).
 */
export interface ToastAction {
  /** The button's text, e.g. "Try again". */
  label: string;
  /**
   * The caller's action. It runs once, however often the button is pressed, unless it did not take: with `replaceWith` it
   * may answer `false` (or a promise of it) or fail, and the toast then keeps its text and the button, for another try.
   */
  run: () => unknown;
  /** Left out, using the action dismisses the toast. Given, the toast stays and shows this text instead of its message. */
  replaceWith?: string;
}

/**
 * Runs an action and says whether it took: it did unless it answered `false`, resolved to it, or failed.
 * @param action the toast's action
 * @returns false for an action that did not take
 */
export async function actionTook(action: Pick<ToastAction, "run">): Promise<boolean> {
  try {
    return await action.run() !== false;
  }
  catch {
    return false;
  }
}
