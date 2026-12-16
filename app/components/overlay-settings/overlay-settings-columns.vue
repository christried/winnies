<script setup lang="ts">
// The Overlay settings page's two columns (#825, spec #807 stories 1–3; frames 29a and 29a-phone, wider): the page at
// the window's full width, the settings in a column of about 440px on the left and the preview taking the rest. The
// preview stays in view while the settings scroll: from `lg` on it sticks vertically centred in the viewport, below `lg`
// it comes first and sticks at the top. Its height is measured, so the sticky top centres it; until then, and when it
// is taller than the viewport, it sticks 24px from the top. On a very wide window its width stops where its height
// would leave the viewport.
defineSlots<{
  /** The preview */
  preview?: () => unknown;
  /** The settings' groups */
  default?: () => unknown;
}>();

const cell = useTemplateRef<HTMLElement>("cell");
const height = ref<number | null>(null);
let observer: ResizeObserver | undefined;
onMounted(() => {
  const el = cell.value;
  if (!el || typeof ResizeObserver === "undefined")
    return;
  const measure = () => {
    height.value = el.offsetHeight;
  };
  measure();
  observer = new ResizeObserver(measure);
  observer.observe(el);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div class="grid items-start gap-8 max-sm:gap-4 lg:grid-cols-[440px_minmax(0,1fr)]">
    <div
      ref="cell"
      data-preview-column
      class="sticky top-0 z-3 min-w-0 lg:top-[max(24px,calc(50dvh-var(--preview-height,100dvh)/2))] lg:order-last lg:max-w-[calc((100dvh-176px)*16/9+36px)]"
      :style="height === null ? undefined : { '--preview-height': `${height}px` }"
    >
      <slot name="preview" />
    </div>
    <div data-settings-column class="flex min-w-0 flex-col">
      <slot />
    </div>
  </div>
</template>
