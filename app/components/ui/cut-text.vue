<script setup lang="ts">
import UiTooltip from "~/components/ui/tooltip.vue";
import { triggerAttrs } from "~/utils/tooltip";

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
// The line shows `text`, or what its slot draws: a menu item's label, a search's marks in an option. Without `text` the
// bubble shows the words the line reads.
//
// A cut line is a Tab stop of its own, so that a keyboard user can bring the bubble up; a dialog's first focus passes it
// by (`firstStop`). Inside a control (a button, a link, a menu item, a listbox's option) it is none: the control keeps
// the one Tab stop, and its keyboard focus brings the bubble up: one bubble, over its first cut line, which holds every
// cut line of the control (a menu item's label and detail). A listbox's option takes no focus, the field keeps it: the
// option the highlight is on (`active`) brings its bubble up instead. Inside a part hidden from a screen reader (a
// picture made of the app's parts, the Landing's) it is none either, and a mouse and a finger still read it.
//
// While a finger rests on a cut line it asks for no selection and no callout: iOS would start its own long press there
// and take the touch from the bubble's. Only then, so a Copy link's field can still be selected by hand.
//
// A line that says what a click on it does (`hint`: the game on a Workspace row opens the edit card, #665) has the tooltip
// whether cut or not: the hint, under the whole text when the line is cut, in one bubble. It is for a mouse, whose click
// it explains, and shows on hover only. It brings no Tab stop and no long press of its own: the focus or the long press
// of a cut line shows the whole text alone.
//
// The root is the tooltip's fragment, so the caller's attributes (`class`, `style`, `data-*`, `@click`) go onto the line
// by hand, merged with the trigger's: its anchor name and its own click handler stay.
defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{
  /** The line's text, which the bubble shows whole; absent, the line's slot draws it and the bubble shows its words */
  text?: string;
  /** What a click on the line does, under the text in the bubble, for a mouse (#665) */
  hint?: string;
  /** How many lines it shows before it is cut: one, or two. */
  lines?: 1 | 2;
  /** Below 640px it wraps and shows whole instead, and is cut from 640px up only. */
  wrapOnPhone?: boolean;
  /** The listbox's highlight is on the option that holds the line: the bubble shows while the line is cut. */
  active?: boolean;
}>(), {
  text: undefined,
  hint: undefined,
  lines: 1,
  wrapOnPhone: false,
  active: false,
});

// Whole class names, so Tailwind finds them: one line or two, at every width or from 640px up.
const CUT_CLASSES = {
  1: { always: "block truncate", wide: "block sm:truncate" },
  2: { always: "line-clamp-2", wide: "sm:line-clamp-2" },
} as const;
const cutClass = computed(() => CUT_CLASSES[props.lines][props.wrapOnPhone ? "wide" : "always"]);

/** What takes the focus itself, so a cut text inside it takes none: a control, a link or a listbox's option. */
const CONTROL = "a[href], button, summary, [role=option], [tabindex]:not([tabindex^='-'])";

const line = useTemplateRef<HTMLElement>("line");
const tip = useTemplateRef<InstanceType<typeof UiTooltip>>("tip");
/** Whether the text is wider than its line, or taller than its two. Not known on the server, so false until the mount. */
const cut = ref(false);
/** Whether the line has a tooltip: when it is cut, or says what its click does. */
const hasTooltip = computed(() => cut.value || !!props.hint);
/** Whether a cut line is a Tab stop of its own: not inside a control or a hidden part. Known from the mount. */
const ownStop = ref(true);
/** The words the line reads, for a line its slot draws. */
const read = ref("");
/** What the bubble shows. */
const whole = computed(() => props.text ?? read.value);
/** The control the line sits in, whose focus brings the bubble up. */
let control: HTMLElement | null = null;
/** What the bubble the control's focus brings up shows: the whole text of each cut line of the control. */
const together = ref<string[]>([]);

/** Measures the line against its text, now. */
function measure() {
  const el = line.value;
  if (!el) {
    cut.value = false;
    return;
  }
  if (props.text === undefined)
    read.value = el.textContent?.trim() ?? "";
  if (props.lines === 1) {
    cut.value = el.scrollWidth > el.clientWidth;
    return;
  }
  const style = getComputedStyle(el);
  const lineHeight = Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) * 1.2;
  cut.value = el.scrollHeight - el.clientHeight > lineHeight / 2;
}

/** The control's focus: the keyboard's brings one bubble up, the first cut line's, with every cut line's text in it. */
async function onControlFocus() {
  const cuts = [
    ...control?.querySelectorAll<HTMLElement>("[data-cut-text][data-cut]") ?? [],
  ];
  if (!cut.value || cuts[0] !== line.value)
    return;
  together.value = cuts.map(el => el.textContent?.trim() ?? "");
  // The bubble draws them first: where CSS cannot place it, it is measured as it shows.
  await nextTick();
  if (control && document.activeElement === control)
    tip.value?.focusShows(control, line.value);
}

/** The control lost the focus. */
function onControlBlur() {
  together.value = [];
  tip.value?.hide();
}

// A listbox's highlight, which moves without the focus: it shows the option's bubble, once the list has scrolled the
// option into sight (a scroll hides a bubble).
let shownByActive = false;
watch(() => props.active && cut.value, (on) => {
  if (!on) {
    if (shownByActive)
      tip.value?.hide();
    shownByActive = false;
    return;
  }
  requestAnimationFrame(() => {
    if (!props.active || !cut.value || !line.value)
      return;
    shownByActive = true;
    tip.value?.show(line.value, true);
  });
}, { flush: "post" });

// The line's width changes with its box (a resize, a panel opening) and its text's with the font, which loads after the
// first layout: the observer covers the first, the font's events the second.
let observer: ResizeObserver | undefined;
onMounted(() => {
  const parent = line.value?.parentElement;
  control = parent?.closest<HTMLElement>(CONTROL) ?? null;
  ownStop.value = !control && !parent?.closest("[aria-hidden='true']");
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

// The line itself, for a caller that selects its text: a Copy link's field (`useCopyLink`).
defineExpose({ el: line });
</script>

<template>
  <UiTooltip
    ref="tip"
    :text="whole"
    :describes="false"
    :enabled="hasTooltip"
    in-broadcast
    :long-press="cut"
  >
    <template #default="{ trigger }">
      <span
        ref="line"
        v-bind="hasTooltip ? triggerAttrs(trigger, $attrs) : $attrs"
        :tabindex="cut && ownStop ? 0 : undefined"
        data-cut-text
        :data-cut="cut || undefined"
        class="min-w-0 data-pressing:select-none data-pressing:[-webkit-touch-callout:none]"
        :class="cutClass"
      ><slot>{{ text }}</slot></span>
    </template>
    <!-- Never empty: a bubble slot that draws nothing falls back to the tooltip's `text`. A hint stays in it while the
         text is whole, the only time it is all the bubble says. -->
    <template #bubble="{ hovered }">
      <template v-if="cut">
        <span
          v-for="(each, index) in hovered || !together.length ? [whole] : together"
          :key="index"
          class="block"
        >{{ each }}</span>
      </template>
      <span v-if="hint && (hovered || !cut)" class="block">{{ hint }}</span>
    </template>
  </UiTooltip>
</template>
