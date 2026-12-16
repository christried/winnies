<!-- app/components/ui/clipped-text.vue -->
<script setup lang="ts">
import type { TooltipTrigger } from "~/utils/tooltip";
import UiTooltip from "~/components/ui/tooltip.vue";

// A text the app cuts (#823, spec #806 stories 20 to 22): one line cut with an ellipsis, or two (`lines`), and only when
// it is actually cut, the R2 tooltip shows the whole of it on hover, on the keyboard's focus and on a long press of a
// finger. Every text that can be cut is one (CODING_STANDARDS.md § Design). A text that fits has nothing: no handler, no
// Tab stop, and no bubble in the page, whose text would be there a second time. Born as the Challenge row's cut line
// (#427, #326 decision 9).
//
// On its own the cut line is a Tab stop, so that a keyboard user can bring the bubble up. Inside a control (a button, a
// link, a menu item, an option) it is not: the control has the focus, and its focus shows the bubble. Nor inside a block
// hidden from a screen reader (`aria-hidden`). The text is in the
// DOM whole, so a screen reader reads it all and the bubble repeats it: it does not describe the line.
//
// A line that says what a click on it does (`hint`: the game on a Workspace row opens the edit card, #665) has the tooltip
// whether cut or not: the hint, under the whole text when the line is cut, in one bubble. It is for a mouse, whose click
// it explains: the line shows the clay pencil (`data-edit`, `cursors.css`), and the hint shows on hover only. It brings
// no Tab stop of its own, and the focus or the long press of a cut line shows the whole text alone.
//
// The root is the tooltip's fragment, so the caller's attributes (`class`, `data-*`, `@click`) go onto the line by hand.
defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{
  /** The line's text, which the bubble shows whole. Absent, the slot draws the line and the bubble shows its text. */
  text?: string;
  /** What a click on the line does, under the text in the bubble (#665) */
  hint?: string;
  /** How many lines the text takes before it is cut. */
  lines?: 1 | 2;
  /** The bubble shows under the Broadcast Dialect too: a cut text of the Shared View, which a Viewer points at. */
  inBroadcast?: boolean;
  /**
   * Off, a cut line on its own is no Tab stop: for a text whose whole the keyboard reaches beside it, as the Share
   * dialog's addresses, which their Copy and Open buttons take, in the dialog's own order of focus.
   */
  tabStop?: boolean;
  /**
   * A text the reader copies by hand, where the clipboard refused (the Copy link's field, the Share dialog's addresses):
   * a held finger gets the browser's own menu (select, copy), not the bubble, which would cover it.
   */
  copyable?: boolean;
}>(), {
  text: undefined,
  hint: undefined,
  lines: 1,
  inBroadcast: false,
  tabStop: true,
  copyable: false,
});

defineSlots<{
  /** The line's content, where it is more than `text`. */
  default?: () => unknown;
}>();

// A control the line sits in takes the focus, never the line (a nested Tab stop would be a second stop for one thing).
const CONTROL = "button, a[href], [role=\"button\"], [role=\"link\"], [role^=\"menuitem\"], [role=\"option\"]";

const line = useTemplateRef<HTMLElement>("line");
const tip = useTemplateRef<InstanceType<typeof UiTooltip>>("tip");
/** Whether the text is longer than its lines. Not known on the server, so false until the mount. */
const cut = ref(false);
/** What the line says, for the bubble: `text`, or the slot's text as drawn. */
const whole = ref(props.text ?? "");
/** The control the line sits in, if any. */
const host = shallowRef<HTMLElement | null>(null);
/**
 * Whether the line sits in a block hidden from a screen reader (the landing page's drawn examples): a Tab stop there would
 * be one the screen reader does not have. An `inert` block needs nothing, as nothing in it takes the focus.
 */
const ariaHidden = ref(false);
/** Whether the line has a tooltip: when it is cut, or says what its click does. */
const hasTooltip = computed(() => cut.value || !!props.hint);

/** Measures the line against its text, now: its width for one line, its height for more. */
function measure() {
  const el = line.value;
  if (!el)
    return;
  whole.value = props.text ?? el.textContent?.trim() ?? "";
  cut.value = props.lines === 1
    ? el.scrollWidth > el.clientWidth
    : el.scrollHeight > el.clientHeight;
}

/**
 * The control's keyboard focus shows the whole of a cut line.
 * @param event the focus event of the control
 */
function onHostFocus(event: FocusEvent) {
  const el = line.value;
  if (cut.value && el && (event.currentTarget as HTMLElement).matches(":focus-visible"))
    tip.value?.show(el, true);
}
const onHostBlur = () => tip.value?.hide();

/**
 * The tooltip's binding as the line takes it: inside a control, without the focus, which the control has.
 * @param trigger what the tooltip hands its trigger
 * @returns the attributes for the line
 */
function bound(trigger: TooltipTrigger) {
  if (!host.value)
    return trigger;
  const { onFocus: _focus, onBlur: _blur, ...rest } = trigger;
  return rest;
}

// The line's width changes with the row (a resize, an edit card closing, a Counter appearing) and its text's with the
// font, which loads after the first layout: the observer covers the first, the font's events the second.
let observer: ResizeObserver | undefined;
onMounted(() => {
  host.value = line.value?.parentElement?.closest<HTMLElement>(CONTROL) ?? null;
  ariaHidden.value = !!line.value?.closest("[aria-hidden=\"true\"]");
  host.value?.addEventListener("focus", onHostFocus);
  host.value?.addEventListener("blur", onHostBlur);
  measure();
  if (line.value) {
    observer = new ResizeObserver(measure);
    observer.observe(line.value);
  }
  document.fonts?.addEventListener("loadingdone", measure);
  void document.fonts?.ready.then(measure);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  host.value?.removeEventListener("focus", onHostFocus);
  host.value?.removeEventListener("blur", onHostBlur);
  document.fonts?.removeEventListener("loadingdone", measure);
});

// The line itself, for a caller that selects its text (the Copy link's field, `useCopyLink`): the root is a fragment.
defineExpose({ el: line });

watch(() => props.text, async () => {
  await nextTick();
  measure();
});
</script>

<template>
  <UiTooltip
    ref="tip"
    :text="whole"
    :describes="false"
    :enabled="hasTooltip"
    :in-broadcast="inBroadcast"
    :long-press="cut && !copyable"
  >
    <template #default="{ trigger }">
      <span
        ref="line"
        v-bind="{ ...(hasTooltip ? bound(trigger) : {}), ...$attrs }"
        :tabindex="cut && tabStop && !host && !ariaHidden ? 0 : undefined"
        :data-edit="hint ? '' : undefined"
        :data-cut="cut ? '' : undefined"
        class="min-w-0"
        :class="lines === 1 ? 'block truncate' : 'line-clamp-2'"
      ><slot>{{ text }}</slot></span>
    </template>
    <template #bubble="{ focused, pressed }">
      <span v-if="cut" class="block">{{ whole }}</span>
      <span v-if="hint && !focused && !pressed" class="block">{{ hint }}</span>
    </template>
  </UiTooltip>
</template>
