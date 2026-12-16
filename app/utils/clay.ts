// The clay of the handoff's pressable discs and pills: `UiButton` (`.w-btn`) and `UiWinToggle` (`.w-win`) read it from
// here, so the lip, the lift, the press and the cursors are written once (#326's review item). Each class reads two
// custom properties the component sets: `--lip`, the colour of the lip under it, and `--btn-lip`, the lip's depth (a
// button by its size, the Win toggle `--lip-md`). A state's selector matches the real pseudo-class or the component test's hook
// class (`is-hover`, `is-active`), so one definition serves both; a hover is `hovering:`, which main.css guards with
// `(hover: hover)`. A toggled-on button (`aria-pressed="true"`, #310) holds the press-down look, so it matches where
// `:active` does and never lifts.
// The class names are written out whole: Tailwind finds them by scanning the source, so a name built from a variable is
// never generated.

/**
 * Minimal has no clay (spec #653, the kit's "Minimal" block): the lip becomes a 1px line of the same colour, inside the
 * control's edge, so the focus ring needs no room for a lip.
 */
const MINIMAL_EDGE = "minimal:[box-shadow:inset_0_0_0_1px_var(--lip)] minimal:[--focus-lip:0px]";
/** Minimal's press: a darker fill, never a sink (03-components.md Part 15). */
const MINIMAL_PRESS = "minimal:[&:is(:active,.is-active,[aria-pressed=true])]:[filter:brightness(.92)]";

/**
 * The lip under the clay. A button's face also catches the light (`inset` highlight); the Win toggle's does not (`.w-win`).
 * Each also says how far the lip hangs below the box, so the focus ring Halo takes it in (`focus-halo`, #697).
 */
export const CLAY_LIP = {
  glossy: [
    "[box-shadow:0_var(--btn-lip)_0_-1px_var(--lip),inset_0_4px_6px_var(--color-highlight)] [--focus-lip:calc(var(--btn-lip)-1px)]",
    MINIMAL_EDGE,
  ].join(" "),
  matte: [
    "[box-shadow:0_var(--btn-lip)_0_-1px_var(--lip)] [--focus-lip:calc(var(--btn-lip)-1px)]",
    MINIMAL_EDGE,
  ].join(" "),
  /** A disabled control has no lift and a lip of 2px; in Minimal a 1px line in the border colour. */
  disabled: [
    "[box-shadow:0_2px_0_-1px_var(--lip)] [--focus-lip:1px]",
    "minimal:[box-shadow:inset_0_0_0_1px_var(--color-border)] minimal:[--focus-lip:0px]",
  ].join(" "),
} as const;

/**
 * What hover and press do to the clay, for a control that is neither busy nor disabled. R01: the lift is half of
 * `--hover-lift` (Workspace -2px, Showcase -4px and a tilt, Broadcast and reduced motion none, by the token), and the
 * lip grows as far as the control rises. R02: the press collapses the lip, at once. Both are Kawaii's: in Minimal (spec
 * #653) nothing lifts or sinks, and the press is a darker fill.
 */
export const CLAY_LIVELY = {
  glossy: [
    "kawaii:hovering:[&:not(:is(:active,.is-active,[aria-pressed=true]))]:[translate:0_calc(var(--hover-lift)/2)]",
    "kawaii:hovering:[&:not(:is(:active,.is-active,[aria-pressed=true]))]:[box-shadow:0_calc(var(--btn-lip)-var(--hover-lift)/2)_0_-1px_var(--lip),inset_0_4px_6px_var(--color-highlight)]",
    "showcase:hovering:[&:not(:is(:active,.is-active,[aria-pressed=true]))]:-rotate-1",
    "kawaii:[&:is(:active,.is-active,[aria-pressed=true])]:[translate:0_calc(var(--btn-lip)-1px)]",
    "kawaii:[&:is(:active,.is-active,[aria-pressed=true])]:[box-shadow:0_1px_0_-1px_var(--lip)]",
    "[&:is(:active,.is-active,[aria-pressed=true])]:[transition-duration:var(--dur-instant)]",
    MINIMAL_PRESS,
  ].join(" "),
  matte: [
    "kawaii:hovering:[&:not(:is(:active,.is-active,[aria-pressed=true]))]:[translate:0_calc(var(--hover-lift)/2)]",
    "kawaii:hovering:[&:not(:is(:active,.is-active,[aria-pressed=true]))]:[box-shadow:0_calc(var(--btn-lip)-var(--hover-lift)/2)_0_-1px_var(--lip)]",
    "showcase:hovering:[&:not(:is(:active,.is-active,[aria-pressed=true]))]:-rotate-1",
    "kawaii:[&:is(:active,.is-active,[aria-pressed=true])]:[translate:0_calc(var(--btn-lip)-1px)]",
    "kawaii:[&:is(:active,.is-active,[aria-pressed=true])]:[box-shadow:0_1px_0_-1px_var(--lip)]",
    "[&:is(:active,.is-active,[aria-pressed=true])]:[transition-duration:var(--dur-instant)]",
    MINIMAL_PRESS,
  ].join(" "),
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

/** Minimal's edge of a control that sits in a well (a radio, an off switch or chip): a 1px line, inside, in the lip's colour. */
export const CONTROL_EDGE = "minimal:shadow-[inset_0_0_0_1px_var(--color-control-lip)]";

/**
 * The radios of a pill group (the cog's theme, Look and language switches, `UiChoiceGroup`): the chosen one is a raised
 * pill on its lip, which Minimal draws as the 1px edge, with no lip for the focus ring to take in; the others sit flat
 * in the well.
 */
export const PILL_RADIO = {
  on: `bg-control text-text shadow-[0_var(--lip-sm)_0_-1px_var(--color-control-lip)] [--focus-lip:calc(var(--lip-sm)-1px)] ${CONTROL_EDGE} minimal:[--focus-lip:0px]`,
  off: "bg-transparent text-text-muted",
} as const;
