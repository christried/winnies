// The dialogs open on the page, in the order they opened (spec #698). `UiModal` and `UiSheet` take Esc and Tab on the
// window, so a dialog opened over another (the switch to Standard over the Winnie settings) would share every key with
// the one under it: only the top one takes them. Each dialog stands here under an id of its own while it is open.

const open: symbol[] = [];

/**
 * Puts a dialog on top: it opened, or opened again.
 * @param id the dialog's own id
 */
export function dialogOpened(id: symbol): void {
  dialogClosed(id);
  open.push(id);
}

/**
 * Takes a dialog off the stack, wherever it stands; one that is not on it is left as it is.
 * @param id the dialog's own id
 */
export function dialogClosed(id: symbol): void {
  const index = open.indexOf(id);
  if (index !== -1)
    open.splice(index, 1);
}

/**
 * Whether a dialog is the top one, which takes the keys.
 * @param id the dialog's own id
 * @returns true for the last dialog opened that is still open
 */
export function isTopDialog(id: symbol): boolean {
  return open.at(-1) === id;
}
