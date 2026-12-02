/**
 * The one action a toast of any kind may carry (#392), such as Try again on an error or Copy Overlay link on a success.
 * Pressed, it runs `run` once; then the toast is dismissed, or, with `replaceWith`, its message becomes that text and the
 * button goes.
 */
export interface ToastAction {
  /** The button's text, e.g. "Try again". */
  label: string;
  /** The caller's action. It runs once, however often the button is pressed. */
  run: () => unknown;
  /** Left out, using the action dismisses the toast. Given, the toast stays and shows this text instead of its message. */
  replaceWith?: string;
}
