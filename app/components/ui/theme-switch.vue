<script setup lang="ts">
import type { ThemePreference } from "~~/shared/constants";
import type { ResolvedTheme } from "~/utils/theme-switch";
import { resolveTheme, stepIndex, THEME_OPTIONS, themeShown } from "~/utils/theme-switch";

// The three-way theme radiogroup (#324): Light, Dark and System (#568). A choice plays the theme reveal (#506) from the
// chosen radio, and the caller swaps `data-theme` inside it: this component never sets the theme, and it holds no
// state of its own. R3 places it in the account popover.
const props = defineProps<{
  /** What the person chose. The parent holds it: the switch only emits, so `aria-checked` stays until it takes the value. */
  modelValue: ThemePreference;
  /** What the system prefers: the theme System resolves to. A prop, so the component reads no `matchMedia`. */
  systemTheme: ResolvedTheme;
  /**
   * Called with the resolved theme when the page should swap: inside the reveal, a frame after the choice, or at once
   * when none plays (reduced motion, or a choice that leaves the resolved theme as it is). A prop and not an event:
   * the reveal outlives this component, and a Vue emit after unmount is dropped, so a popover that closes on choose
   * would leave the stored theme changed and the page unswapped.
   */
  swap: (theme: ResolvedTheme) => void;
}>();

const emit = defineEmits<{
  /** The chosen preference, at once, on a click or an arrow key that picks another radio. */
  "update:modelValue": [value: ThemePreference];
}>();

const m = useWinniesMotion();
const radios = useTemplateRef<HTMLElement[]>("radios");

/**
 * Chooses a radio: emits the preference and plays the reveal, or swaps at once when the page stays as it is.
 * @param value the preference of the radio
 * @param radio the radio's button, whose centre the reveal grows from
 */
function choose(value: ThemePreference, radio: HTMLElement) {
  // The checked radio does nothing.
  if (value === props.modelValue)
    return;
  const current = resolveTheme(props.modelValue, props.systemTheme);
  const next = resolveTheme(value, props.systemTheme);
  emit("update:modelValue", value);
  // A choice that leaves the showing theme as it is plays nothing.
  if (next === current) {
    props.swap(next);
    return;
  }
  const html = radio.ownerDocument.documentElement;
  const rect = radio.getBoundingClientRect();
  // Props stay readable after unmount, so `swap` is read when the reveal calls, not now. The reveal takes its new
  // picture once the returned promise resolves: when <html> shows the theme.
  m.themeReveal(rect.left + rect.width / 2, rect.top + rect.height / 2, () => {
    props.swap(next);
    return themeShown(html, next);
  });
}

// The move is relative to the focused radio, not to `modelValue`: the parent may not have taken the last value yet.
/**
 * Arrow keys move focus to the next or previous radio and choose it.
 * @param event the key press
 * @param index the focused radio's position
 */
function onKeydown(event: KeyboardEvent, index: number) {
  const to = stepIndex(index, event.key, THEME_OPTIONS.length);
  const radio = to === null
    ? undefined
    : radios.value?.[to];
  if (to === null || !radio)
    return;
  event.preventDefault();
  radio.focus();
  choose(THEME_OPTIONS[to]!.value, radio);
}
</script>

<template>
  <!-- No transition and no animation on any state (R32): the checked fill and the focus ring change instantly. -->
  <div
    role="radiogroup"
    :aria-label="$t('settings.theme.label')"
    class="inline-flex gap-1 rounded-pill bg-surface-sunken p-1 shadow-well"
  >
    <button
      v-for="(option, index) in THEME_OPTIONS"
      :key="option.value"
      ref="radios"
      type="button"
      role="radio"
      :aria-checked="modelValue === option.value ? 'true' : 'false'"
      :tabindex="modelValue === option.value ? 0 : -1"
      class="focus-halo relative inline-flex h-[42px] cursor-pointer appearance-none items-center gap-1.5 rounded-pill border-0 pr-3.5 pl-2.5 text-xs leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap"
      :class="modelValue === option.value
        ? 'bg-control text-text shadow-[0_var(--lip-sm)_0_-1px_var(--color-control-lip)] [--focus-lip:calc(var(--lip-sm)-1px)] minimal:shadow-[inset_0_0_0_1px_var(--color-control-lip)] minimal:[--focus-lip:0px]'
        : 'bg-transparent text-text-muted'"
      @click="choose(option.value, $event.currentTarget as HTMLElement)"
      @keydown="onKeydown($event, index)"
    >
      <UiIcon
        v-if="option.icon.set === 'material'"
        :name="option.icon.name"
        size="sm"
        fill
      />
      <!-- System's monitor is a tabler icon (#568): the Material cut's size, `--icon-sm`. -->
      <UiTablerIcon
        v-else
        :name="option.icon.name"
        size="var(--icon-sm)"
      />
      {{ $t(option.label) }}
    </button>
  </div>
</template>
