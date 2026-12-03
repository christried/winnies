<script setup lang="ts">
// The Shared View's Copy link (#442; frames 17f and 17g, R31): the header's button that copies the Share Link. A copy
// that worked turns the button Matcha with a check and "Copied!" for 2 s, its icon morphs and six sparks fly from it
// (the engine plays no spark under Reduce motion, so the button only changes); it shows no toast. A copy the clipboard
// refuses shows the link in a field beside the button, selected and ringed, and says so (`refused`: the page shows the
// sticky error toast that names the key to press), so the Viewer can copy it by hand. Where the frames draw the link and the button in the freshness bar,
// the spec puts Copy link in the header and the field appears only when it is needed (`docs/design-deviations.md`).
const props = defineProps<{
  /** The absolute Share Link */
  url: string;
}>();

const emit = defineEmits<{
  /** The clipboard refused: the link is selected, and the page tells the Viewer which key to press */
  refused: [];
}>();

// How long the button reads "Copied!" (#187).
const COPIED_MS = 2000;

const isCopied = ref(false);
const isRefused = ref(false);
let copiedTimer: ReturnType<typeof setTimeout> | undefined;

const field = useTemplateRef<HTMLElement>("field");
const m = useWinniesMotion();

/** Selects the field's text, for the Viewer to copy by hand. */
function selectLink() {
  const selection = window.getSelection();
  if (!field.value || !selection)
    return;
  const range = document.createRange();
  range.selectNodeContents(field.value);
  selection.removeAllRanges();
  selection.addRange(range);
}

/**
 * Copies the Share Link. It worked: "Copied!" in place for 2 s, with R31's morph and sparks. It did not: the field
 * shows the link selected and ringed, and the page's sticky error toast names the key.
 * @param event the press, whose button plays R31
 */
async function copyLink(event: MouseEvent) {
  const button = event.currentTarget as HTMLElement | null;
  try {
    // Not available outside a secure context
    if (!navigator.clipboard)
      throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(props.url);
  }
  catch {
    isRefused.value = true;
    await nextTick();
    selectLink();
    m.shake(button);
    emit("refused");
    return;
  }
  isRefused.value = false;
  isCopied.value = true;
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => (isCopied.value = false), COPIED_MS);
  await nextTick();
  // The icon is an `<svg>`; the recipe only animates it, which an SVG element does as an HTML one does.
  m.morph(button?.querySelector("svg") as unknown as HTMLElement | null);
  m.burst("resp", button, {
    n: 6,
    shapes: ["spark"],
    colors: ["var(--p-butter-300)", "var(--p-white)", "var(--p-pink-150)"],
    size: 14,
    spread: 80,
    up: false,
    gravity: 0,
  });
}

onBeforeUnmount(() => clearTimeout(copiedTimer));
</script>

<template>
  <div class="flex min-w-0 items-center gap-2">
    <span
      v-if="isRefused"
      ref="field"
      data-share-link
      class="block h-[50px] min-w-0 truncate rounded-pill bg-surface-sunken px-[22px] text-base leading-[50px] font-bold shadow-[var(--shadow-well),0_0_0_3px_var(--color-focus)] select-all"
    >{{ url }}</span>
    <UiButton
      :variant="isCopied ? 'won' : 'primary'"
      :icon="isCopied ? 'check' : 'content_copy'"
      class="min-w-[170px] flex-none max-sm:min-w-0"
      @click="copyLink"
    >
      <span class="max-sm:sr-only">{{ isCopied ? "Copied!" : "Copy link" }}</span>
    </UiButton>
  </div>
</template>
