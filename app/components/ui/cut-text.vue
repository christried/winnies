<script setup lang="ts">
import UiTooltip from "~/components/ui/tooltip.vue";

// A text that its box cuts with an ellipsis (#823, spec #806 stories 20 to 22), which then shows itself whole in the R2
// tooltip: on a resting mouse, on the keyboard's focus and on a finger's long press. Only while it is actually cut
// (#326, decision 9): a text that fits has no handler, no Tab stop and no bubble in the page, whose text would be there
// a second time.
//
// The text is in the DOM whole, so a screen reader reads it all and the bubble repeats it: it does not describe the line.
// It shows under the Broadcast Dialect too, which the Shared View speaks: a Viewer reads a cut text there.
//
// It is cut at the end of its one line, or after two lines (`lines`), at every width or from 640px up only
// (`wrapOnPhone`): below that it then wraps and shows whole, as the Shared View's rows and a dialog's subtitle do. One
// line is measured across, two lines down: there a font's glyphs can stand a pixel or two past the line box, while a
// hidden third line adds a whole line, so it is cut once more than half a line is hidden.
//
// A cut line is a Tab stop of its own, so that a keyboard user can bring the bubble up. Inside a control (a button, a
// link, a menu item) it is none: the control keeps the one Tab stop, and its keyboard focus brings the bubble up.
//
// A line that says what a click on it does (`hint`: the game on a Workspace row opens the edit card, #665) has the tooltip
// whether cut or not: the hint, under the whole text when the line is cut, in one bubble. It is for a mouse, whose click
// it explains, and shows on hover only. It brings no Tab stop and no long press of its own: the focus or the long press
// of a cut line shows the whole text alone.
//
// The root is the tooltip's fragment, so the caller's attributes (`class`, `data-*`, `@click`) go onto the line by hand.
defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{
  /** The line's text, which the bubble shows whole */
  text: string;
  /** What a click on the line does, under the text in the bubble, for a mouse (#665) */
  hint?: string;
  /** How many lines it shows before it is cut: one, or two. */
  lines?: 1 | 2;
  /** Below 640px it wraps and shows whole instead, and is cut from 640px up only. */
  wrapOnPhone?: boolean;
}>(), {
  hint: undefined,
  lines: 1,
  wrapOnPhone: false,
});

// Whole class names, so Tailwind finds them: one line or two, at every width or from 640px up.
const CUT_CLASSES = {
  1: { always: "block truncate", wide: "block sm:truncate" },
  2: { always: "line-clamp-2", wide: "sm:line-clamp-2" },
} as const;
const cutClass = computed(() => CUT_CLASSES[props.lines][props.wrapOnPhone ? "wide" : "always"]);

/** What takes the focus itself, so a cut text inside it takes none: a control or a link. */
const CONTROL = "a[href], button, summary, [tabindex]:not([tabindex^='-'])";

const line = useTemplateRef<HTMLElement>("line");
const tip = useTemplateRef<InstanceType<typeof UiTooltip>>("tip");
/** Whether the text is wider than its line, or taller than its two. Not known on the server, so false until the mount. */
const cut = ref(false);
/** Whether the line has a tooltip: when it is cut, or says what its click does. */
const hasTooltip = computed(() => cut.value || !!props.hint);
/** Whether a cut line is a Tab stop of its own: not inside a control. Known from the mount. */
const ownStop = ref(true);
/** The control the line sits in, whose focus brings the bubble up. */
let control: HTMLElement | null = null;

/** Measures the line against its text, now. */
function measure() {
  const el = line.value;
  if (!el) {
    cut.value = false;
    return;
  }
  if (props.lines === 1) {
    cut.value = el.scrollWidth > el.clientWidth;
    return;
  }
  const style = getComputedStyle(el);
  const lineHeight = Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) * 1.2;
  cut.value = el.scrollHeight - el.clientHeight > lineHeight / 2;
}

/** The control's focus: the keyboard's brings the bubble up while the text is cut. */
function onControlFocus() {
  if (cut.value)
    tip.value?.focusShows(control);
}

/** The control lost the focus. */
function onControlBlur() {
  tip.value?.hide();
}

// The line's width changes with its box (a resize, a panel opening) and its text's with the font, which loads after the
// first layout: the observer covers the first, the font's events the second.
let observer: ResizeObserver | undefined;
onMounted(() => {
  control = line.value?.parentElement?.closest<HTMLElement>(CONTROL) ?? null;
  ownStop.value = !control;
  control?.addEventListener("focus", onControlFocus);
  control?.addEventListener("blur", onControlBlur);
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
  document.fonts?.removeEventListener("loadingdone", measure);
  control?.removeEventListener("focus", onControlFocus);
  control?.removeEventListener("blur", onControlBlur);
});
onUpdated(measure);
</script>

<template>
  <UiTooltip
    ref="tip"
    :text="text"
    :describes="false"
    :enabled="hasTooltip"
    in-broadcast
    :long-press="cut"
  >
    <template #default="{ trigger }">
      <span
        ref="line"
        v-bind="{ ...(hasTooltip ? trigger : {}), ...$attrs }"
        :tabindex="cut && ownStop ? 0 : undefined"
        class="min-w-0"
        :class="cutClass"
      >{{ text }}</span>
    </template>
    <template #bubble="{ hovered }">
      <span v-if="cut" class="block">{{ text }}</span>
      <span v-if="hint && hovered" class="block">{{ hint }}</span>
    </template>
  </UiTooltip>
</template>
