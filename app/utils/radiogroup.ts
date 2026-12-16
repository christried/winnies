// The keys of the app's radiogroups (`UiThemeSwitch`, `UiLookSwitch`, `UiLanguageSwitch`, `UiChoiceGroup`, `UiSegmented`,
// `UiChoiceTiles`, `UiColourSwatches`, `UiModePicker`): one radio is a tab stop, and the arrows move the choice.

/**
 * The radio an arrow key moves to, wrapping at both ends. Home, End, Enter, Space and every other key are not steps:
 * Enter and Space are the button's own click, and the group handles no Home or End.
 * @param index the focused radio
 * @param key a `KeyboardEvent.key`
 * @param count how many radios there are
 * @returns the new index, or `null` when the key is not an arrow
 */
export function stepIndex(index: number, key: string, count: number): number | null {
  if (key === "ArrowRight" || key === "ArrowDown")
    return (index + 1) % count;
  if (key === "ArrowLeft" || key === "ArrowUp")
    return (index - 1 + count) % count;
  return null;
}
