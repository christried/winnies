// The clay of the handoff's pressable discs and pills: `UiButton` (`.w-btn`) and `UiWinToggle` (`.w-win`) read it from
// here, so the lip, the lift, the press and the cursors are written once (#326's review item). Each class reads two
// custom properties the component sets: `--lip`, the colour of the lip under it, and `--btn-lip`, the lip's depth (a
// button by its size, the Win toggle `--lip-md`). A state's selector matches the real pseudo-class or the story's hook
// class (`is-hover`, `is-active`), so one definition serves both; a hover is `hovering:`, which main.css guards with
// `(hover: hover)`. A toggled-on button (`aria-pressed="true"`, #310) holds the press-down look, so it matches where
// `:active` does and never lifts.
// The class names are written out whole: Tailwind finds them by scanning the source, so a name built from a variable is
// never generated.

/**
 * The lip under the clay. A button's face also catches the light (`inset` highlight); the Win toggle's does not (`.w-win`).
 * Each also says how far the lip hangs below the box, so the focus ring Halo takes it in (`focus-halo`, #697).
 */
export const CLAY_LIP = {
  glossy: "[box-shadow:0_var(--btn-lip)_0_-1px_var(--lip),inset_0_4px_6px_var(--color-highlight)] [--focus-lip:calc(var(--btn-lip)-1px)]",
  matte: "[box-shadow:0_var(--btn-lip)_0_-1px_var(--lip)] [--focus-lip:calc(var(--btn-lip)-1px)]",
  /** A disabled control has no lift and a lip of 2px. */
  disabled: "[box-shadow:0_2px_0_-1px_var(--lip)] [--focus-lip:1px]",
} as const;

/**
 * What hover and press do to the clay, for a control that is neither busy nor disabled. R01: the lift is half of
 * `--hover-lift` (Workspace -2px, Showcase -4px and a tilt, Broadcast and reduced motion none, by the token), and the
 * lip grows as far as the control rises. R02: the press collapses the lip, at once.
 */
export const CLAY_LIVELY = {
  glossy: "hovering:[&:not(:is(:active,.is-active,[aria-pressed=true]))]:[translate:0_calc(var(--hover-lift)/2)] "
    + "hovering:[&:not(:is(:active,.is-active,[aria-pressed=true]))]:[box-shadow:0_calc(var(--btn-lip)-var(--hover-lift)/2)_0_-1px_var(--lip),inset_0_4px_6px_var(--color-highlight)] "
    + "showcase:hovering:[&:not(:is(:active,.is-active,[aria-pressed=true]))]:-rotate-1 "
    + "[&:is(:active,.is-active,[aria-pressed=true])]:[translate:0_calc(var(--btn-lip)-1px)] "
    + "[&:is(:active,.is-active,[aria-pressed=true])]:[box-shadow:0_1px_0_-1px_var(--lip)] "
    + "[&:is(:active,.is-active,[aria-pressed=true])]:[transition-duration:var(--dur-instant)]",
  matte: "hovering:[&:not(:is(:active,.is-active,[aria-pressed=true]))]:[translate:0_calc(var(--hover-lift)/2)] "
    + "hovering:[&:not(:is(:active,.is-active,[aria-pressed=true]))]:[box-shadow:0_calc(var(--btn-lip)-var(--hover-lift)/2)_0_-1px_var(--lip)] "
    + "showcase:hovering:[&:not(:is(:active,.is-active,[aria-pressed=true]))]:-rotate-1 "
    + "[&:is(:active,.is-active,[aria-pressed=true])]:[translate:0_calc(var(--btn-lip)-1px)] "
    + "[&:is(:active,.is-active,[aria-pressed=true])]:[box-shadow:0_1px_0_-1px_var(--lip)] "
    + "[&:is(:active,.is-active,[aria-pressed=true])]:[transition-duration:var(--dur-instant)]",
} as const;

/**
 * A disabled control is dimmed, and a busy one says so with its cursor. The not-allowed cursor (#726) is for an off control
 * that says why it is off (its tooltip, its line), on the control and not its row: a control that keeps its focus for its
 * tooltip (`focusableWhenDisabled`) has it, and any other puts `cursor-not-allowed` on itself, as a Given up Winnie's
 * rows do. Any other disabled control keeps the arrow.
 */
export const CLAY_CURSOR = {
  disabled: "opacity-45",
  disabledSaysWhy: "cursor-not-allowed opacity-45",
  busy: "cursor-progress",
  idle: "cursor-pointer",
} as const;

/**
 * The cursor (and the dimming) of a clay control.
 * @param disabled whether it is disabled, which wins over busy
 * @param busy whether its action is running
 * @param saysWhy whether a disabled control says why it is off
 * @returns the classes of `CLAY_CURSOR` for that state
 */
export function clayCursor(disabled: boolean, busy: boolean, saysWhy = false): string {
  if (disabled) {
    return saysWhy
      ? CLAY_CURSOR.disabledSaysWhy
      : CLAY_CURSOR.disabled;
  }
  return busy
    ? CLAY_CURSOR.busy
    : CLAY_CURSOR.idle;
}
