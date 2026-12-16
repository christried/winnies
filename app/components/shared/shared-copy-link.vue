<script setup lang="ts">
import UiClippedText from "~/components/ui/clipped-text.vue";
// The Shared View's Copy link (#442; frames 17f and 17g, R31): the header's button that copies the Share Link. A copy
// that worked turns the button Matcha with a check and "Copied!" for 2 s, its icon morphs and six sparks fly from it
// (the engine plays no spark under Reduce motion, so the button only changes); it shows no toast. A copy the clipboard
// refuses shows the link in a field beside the button, selected and ringed, and says so (`refused`: the page shows the
// sticky error toast that names the key to press), so the Viewer can copy it by hand. Where the frames draw the link and the button in the freshness bar,
// the spec puts Copy link in the header and the field appears only when it is needed (`docs/design-deviations.md`).
// On a phone the button is the header's 44px round icon button (17b-phone, #672).
const props = defineProps<{
  /** The absolute Share Link */
  url: string;
}>();

const emit = defineEmits<{
  /** The clipboard refused: the link is selected, and the page tells the Viewer which key to press */
  refused: [];
}>();

// The line in the field, which the clipboard's refusal selects: the cut text's own (#823).
const clip = useTemplateRef<InstanceType<typeof UiClippedText>>("field");
const field = computed(() => clip.value?.el ?? null);
// The behaviour is shared with the Changelog's link to a release (#466).
const { copied: isCopied, refused: isRefused, copy } = useCopyLink(field);

/**
 * Copies the Share Link. It worked: "Copied!" in place for 2 s, with R31's morph and sparks. It did not: the field
 * shows the link selected and ringed, and the page's sticky error toast names the key.
 * @param event the press, whose button plays R31
 */
async function copyLink(event: MouseEvent) {
  if (!await copy(props.url, event.currentTarget as HTMLElement | null))
    emit("refused");
}
</script>

<template>
  <div class="flex min-w-0 items-center gap-2">
    <span
      v-if="isRefused"
      data-share-link
      class="block h-[50px] min-w-0 rounded-pill bg-surface-sunken px-[22px] text-base leading-[50px] font-bold shadow-[var(--shadow-well),0_0_0_3px_var(--color-focus)] select-all"
    ><UiClippedText
      ref="field"
      :text="url"
      in-broadcast
      copyable
    /></span>
    <UiButton
      :variant="isCopied ? 'won' : 'primary'"
      :icon="isCopied ? 'check' : 'content_copy'"
      class="min-w-[170px] flex-none max-lg:min-w-0 max-sm:size-11 max-sm:p-0"
      @click="copyLink"
    >
      <span class="max-lg:sr-only">{{ isCopied ? $t("shared.copyLink.copied") : $t("shared.copyLink.copy") }}</span>
    </UiButton>
  </div>
</template>
