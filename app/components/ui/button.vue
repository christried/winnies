<!-- app/components/ui/button.vue -->
<script setup lang="ts">
import type { MaterialIconName } from "~/utils/material-icons";
import { CLAY_LIP, CLAY_LIVELY, clayCursor } from "~/utils/clay";

const props = withDefaults(defineProps<{
  /**
   * The colour: `primary` for the one action of a surface, `secondary` for the rest, `ghost` for a quiet one such as Cancel.
   * `avatar` is the nav's account control (#568), icon-only: the slot draws the face, the button is the icon button's disc
   * (its size, its lip, its lift and press, #638) on its own Lilac lip, matte.
   * `discord` and `twitch` are the primary button in a sign-in provider's brand colour (#574): `SignInButton`, and the nav's busy Sign in (#575).
   * `heavy` is the kit's `btn--heavy` (frame 25f, #735): weightier than an action, not Delete's danger, for the confirm of
   * a Gauntlet's Reset.
   */
  variant?: "primary" | "secondary" | "won" | "pinned" | "danger" | "heavy" | "ghost" | "avatar" | "discord" | "twitch";
  /** Height: `sm` 38px, `md` 50px, `lg` 62px. */
  size?: "sm" | "md" | "lg";
  /** A leading icon. While `busy` the spinner takes its place. */
  icon?: MaterialIconName;
  /** A trailing icon, usually a caret. */
  trailingIcon?: MaterialIconName;
  /** The action is running: the spinner turns, presses are ignored, the button stays focusable. */
  busy?: boolean;
  /** The word shown while `busy`, e.g. "Creating…". Without it the label stays. */
  busyLabel?: string;
  /** Stops focus, click and Enter or Space. For `href` it is `aria-disabled` and the link goes nowhere. */
  disabled?: boolean;
  /** Renders a link (`<a>`) instead of a `<button>`. */
  href?: string;
  /** The button's `type`; a link has none. */
  type?: "button" | "submit" | "reset";
  /** A round button that draws one icon and no label; use `UiIconButton`, which makes the label required. */
  iconOnly?: boolean;
  /**
   * A disabled button that keeps its focus and its pointer events: `aria-disabled` instead of `disabled`, and the click
   * guard swallows a press. For a control whose tooltip says why it does not react (#510).
   */
  focusableWhenDisabled?: boolean;
}>(), {
  variant: "secondary",
  size: "md",
  icon: undefined,
  trailingIcon: undefined,
  busy: false,
  busyLabel: undefined,
  disabled: false,
  href: undefined,
  type: "button",
  iconOnly: false,
  focusableWhenDisabled: false,
});

const emit = defineEmits<{
  /** A press that took effect: never while `busy` or `disabled`. */
  click: [event: MouseEvent];
}>();

const vLoop = useLoopDirective();
const m = useWinniesMotion();
const root = useTemplateRef<HTMLElement>("root");

// The look of each variant and size, in one place so the icon-only form (#310) adds its cases beside them and does not copy them.
// Colours are tokens only: light, dark and the dialects come with them. `--lip` is the colour of the clay lip under
// the button; the shadows below read it. A state's selector matches the real pseudo-class or the story's hook class
// (`is-hover`, `is-active`), so one definition serves both. A hover is `hovering:`, which main.css guards with `(hover: hover)`.
const VARIANT_CLASSES = {
  primary: "bg-accent text-on-accent [--lip:var(--color-accent-lip)]",
  secondary: "bg-control text-text [--lip:var(--color-control-lip)]",
  won: "bg-won text-on-accent [--lip:var(--color-won-lip)]",
  pinned: "bg-pinned text-on-accent [--lip:var(--color-pinned-lip)]",
  danger: "bg-danger-surface text-danger-text [--lip:var(--color-danger)]",
  // The kit's `btn--heavy`: the text colour's fill, the surface's ink, a lip of the fill deepened
  heavy: "bg-text text-surface [--lip:color-mix(in_srgb,var(--color-text)_55%,#000)]",
  // No lip, no lift: the one variant whose hover and press change the colour instead.
  ghost: "bg-transparent text-text",
  // The face is the slot's (the picture, or the initial on Lilac); the button draws the lip under it.
  avatar: "bg-transparent text-on-accent [--lip:var(--color-pinned-lip)]",
  // A sign-in provider's own colour (#574, `docs/design-deviations.md`), the same in both themes: Discord's Blurple and
  // Twitch's purple, each on a lip of itself darkened, as the accent's lip is. The label and the mark are white, which
  // has 4.61:1 on Blurple and 4.64:1 on the purple; black would have 4.56:1 and 4.52:1, the on-accent cocoa under 3:1.
  discord: "bg-[#5865F2] text-(--p-white) [--lip:color-mix(in_oklab,#5865F2_72%,black)]",
  twitch: "bg-[#9146FF] text-(--p-white) [--lip:color-mix(in_oklab,#9146FF_72%,black)]",
} as const satisfies Record<NonNullable<typeof props.variant>, string>;

// The lip, the lift, the press and the cursors are the clay every pressable control shares: `utils/clay.ts`. A ghost
// button has no lip and no lift; its hover and press change the colour instead.
const GHOST_LIVELY = "hovering:[&:not(:is(:active,.is-active,[aria-pressed=true]))]:bg-[color-mix(in_oklab,var(--color-text)_9%,transparent)] "
  + "[&:is(:active,.is-active,[aria-pressed=true])]:bg-[color-mix(in_oklab,var(--color-text)_14%,transparent)] "
  + "[&:is(:active,.is-active,[aria-pressed=true])]:shadow-well";

const SIZE_CLASSES = {
  sm: "h-(--btn-h-sm) px-4 text-sm [--btn-lip:4px]",
  md: "h-(--btn-h) px-(--btn-pad-x) text-(length:--btn-text)",
  lg: "h-(--btn-h-lg) px-[30px] text-xl [--btn-lip:8px]",
} as const satisfies Record<NonNullable<typeof props.size>, string>;

// The round form: a square of the icon-button token with no padding, and `rounded-pill` on a square is the circle. It
// replaces SIZE_CLASSES and LEADING_CLASSES, so no class order decides between them. `lg` has no icon-only form and takes
// `md`'s.
const ICON_ONLY_CLASSES = {
  sm: "size-(--icon-btn-sm) p-0 [--btn-lip:4px]",
  md: "size-(--icon-btn) p-0",
  lg: "size-(--icon-btn) p-0",
} as const satisfies Record<NonNullable<typeof props.size>, string>;

// The clay's finish: glossy, with the face's highlight, but the avatar's, which is matte, as the Win toggle's is.
const CLAY_FINISH: Partial<Record<NonNullable<typeof props.variant>, keyof typeof CLAY_LIVELY>> = {
  avatar: "matte",
};

// A leading icon takes the left padding in: the reference's 16px at md, 22px at lg (sm is 16px already).
const LEADING_CLASSES = {
  sm: "",
  md: "pl-4",
  lg: "pl-[22px]",
} as const satisfies Record<NonNullable<typeof props.size>, string>;

// Inside a button the icons are the 700 weight, and the 600 cut stands in for it (#308).
const ICON_SIZE = { sm: "md", md: "md", lg: "xl" } as const satisfies Record<NonNullable<typeof props.size>, "md" | "xl">;

// The round form draws its icon at 600, which has its own cut: the handoff's `.w-btn--icon .w-ico`, 28px, 22px at sm.
const iconSize = computed(() => props.iconOnly
  ? (props.size === "sm"
      ? "md"
      : "lg")
  : ICON_SIZE[props.size]);
const iconWeight = computed(() => props.iconOnly ? 600 : 700);

const hasLeading = computed(() => !props.iconOnly && (props.busy || !!props.icon));

// A busy or disabled link is not clickable, and a busy button is not `disabled`, so it keeps its focus.
const inert = computed(() => props.busy || props.disabled);
// A link, and a disabled button that keeps its focus, say it with `aria-disabled`; the click guard does the rest.
const ariaDisabled = computed(() => !!props.href || (props.disabled && props.focusableWhenDisabled));
const cursor = computed(() => clayCursor(props.disabled, props.busy, props.focusableWhenDisabled));
const clay = computed(() => props.variant !== "ghost");
const clayFinish = computed(() => CLAY_FINISH[props.variant] ?? "glossy");
// The box: the text form by size, or the round form by size. The avatar's round form is the icon button's (#638).
const shape = computed(() => props.iconOnly
  ? ICON_ONLY_CLASSES[props.size]
  : SIZE_CLASSES[props.size]);
// What hover and press do, for a button that is neither busy nor disabled.
const lively = computed(() => inert.value
  ? ""
  : clay.value
    ? CLAY_LIVELY[clayFinish.value]
    : GHOST_LIVELY);

/**
 * A press. A busy or disabled button swallows it, and `preventDefault` is what stops a busy submit button from
 * submitting its form and a link from navigating; otherwise the jelly (R02) plays and the parent hears of it.
 * @param event The click, which Enter and Space on a button also make.
 */
function onClick(event: MouseEvent) {
  if (inert.value) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  m.release(root.value);
  emit("click", event);
}
</script>

<template>
  <component
    :is="href ? 'a' : 'button'"
    ref="root"
    :href="href"
    :type="href ? undefined : type"
    :disabled="ariaDisabled ? undefined : disabled"
    :aria-disabled="ariaDisabled && inert ? 'true' : undefined"
    :aria-busy="busy ? 'true' : undefined"
    class="relative inline-flex flex-none appearance-none items-center justify-center gap-2 rounded-pill border-0 [font-family:var(--btn-font)] leading-none [font-weight:var(--font-weight-display)] whitespace-nowrap no-underline [transition:translate_var(--dur-hover)_var(--ease-hover),rotate_var(--dur-hover)_var(--ease-hover),box-shadow_var(--dur-fast)_var(--ease-spring),background_var(--dur-fast)_var(--ease-standard)] [&:is(:focus-visible,.is-focus)]:outline-[length:var(--focus-width)] [&:is(:focus-visible,.is-focus)]:outline-offset-[var(--focus-offset)] [&:is(:focus-visible,.is-focus)]:outline-focus [&:is(:focus-visible,.is-focus)]:outline-solid"
    :class="[
      VARIANT_CLASSES[variant],
      clay ? (disabled ? CLAY_LIP.disabled : CLAY_LIP[clayFinish]) : '',
      lively,
      shape,
      hasLeading ? LEADING_CLASSES[size] : '',
      cursor,
    ]"
    @click="onClick"
  >
    <UiIcon
      v-if="busy"
      v-loop="'spin'"
      name="progress_activity"
      :size="iconSize"
      :weight="iconWeight"
    />
    <UiIcon
      v-else-if="icon"
      :name="icon"
      :size="iconSize"
      :weight="iconWeight"
    />
    <!-- An icon-only button has no busy word, and a slotted glyph must not sit beside the spinner. -->
    <template v-if="busy && busyLabel && !iconOnly">
      {{ busyLabel }}
    </template>
    <slot v-else-if="!(iconOnly && busy)" />
    <UiIcon
      v-if="trailingIcon && !iconOnly"
      :name="trailingIcon"
      :size="iconSize"
      :weight="iconWeight"
    />
  </component>
</template>
