<script setup lang="ts">
// A line of a Challenge row that stays on one line and is cut with an ellipsis (#427, frame 12; 03-components.md
// `challenge-row`, "long content"). Only when it is actually cut does the R2 tooltip show the whole text, on hover and on
// focus (#326, decision 9: "only when cut" is the caller's check around `UiTooltip`; `WinniePickerItem` does the same for
// a name in the picker). A text that fits has nothing: no handler, no Tab stop, and no bubble in the page, whose text
// would be there a second time. A cut line keeps its bubble in the page, hidden, as every tooltip does.
//
// A cut line is a Tab stop so that a keyboard user can bring the bubble up: the Win Condition is plain text, and the
// game's click opens the edit card for a mouse only. The text is in the DOM whole, so a screen reader reads it all and
// the bubble repeats it: it does not describe the line.
//
// The root is the tooltip's fragment, so the caller's attributes (`class`, `data-*`, `@click`) go onto the line by hand.
defineOptions({ inheritAttrs: false });

const props = defineProps<{
  /** The line's text, which the bubble shows whole */
  text: string;
}>();

const line = useTemplateRef<HTMLElement>("line");
/** Whether the text is wider than its line. Not known on the server, so false until the mount. */
const cut = ref(false);

/** Measures the line against its text, now. */
function measure() {
  const el = line.value;
  cut.value = !!el && el.scrollWidth > el.clientWidth;
}

// The line's width changes with the row (a resize, an edit card closing, a Counter appearing) and its text's with the
// font, which loads after the first layout: the observer covers the first, the font's events the second.
let observer: ResizeObserver | undefined;
onMounted(() => {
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
});

watch(() => props.text, async () => {
  await nextTick();
  measure();
});
</script>

<template>
  <UiTooltip
    :text="text"
    :describes="false"
    :enabled="cut"
  >
    <template #default="{ trigger }">
      <span
        ref="line"
        v-bind="{ ...(cut ? trigger : {}), ...$attrs }"
        :tabindex="cut ? 0 : undefined"
        class="block min-w-0 truncate"
      >{{ text }}</span>
    </template>
  </UiTooltip>
</template>
