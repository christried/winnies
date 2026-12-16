<script lang="ts" setup>
import UiClippedText from "~/components/ui/clipped-text.vue";
// A release card's link to itself (#466, frame CL-a's copy button, R31): the round icon button "Copy link to <version>"
// at the card's top right copies the page's address with the release's anchor. It behaves as the Shared View's Copy
// link does (`useCopyLink`): "Copied!" in place for 2 s with the check, no toast; a clipboard that refuses shows the
// link in a field on a line of its own under the card's heading, selected, and says so (`refused`: the page shows the
// sticky error toast that names the key). The prototype's success toast is not here (#466). Its root is `contents`, so
// the button and the field are items of the card's heading row, which wraps the field below.
const props = defineProps<{
  /** The release's version, its anchor. */
  version: string;
}>();

const emit = defineEmits<{
  /** The clipboard refused: the link is selected, and the page tells the visitor which key to press */
  refused: [];
}>();

// The line in the field, which the clipboard's refusal selects: the cut text's own (#823).
const clip = useTemplateRef<InstanceType<typeof UiClippedText>>("field");
const field = computed(() => clip.value?.el ?? null);
const { copied, refused, copy } = useCopyLink(field);
const link = ref("");

/**
 * Copies the page's address with the release's anchor.
 * @param event the press, whose button plays R31
 */
async function copyLink(event: MouseEvent) {
  const url = new URL(window.location.href);
  url.hash = props.version;
  link.value = url.href;
  if (!await copy(link.value, event.currentTarget as HTMLElement | null))
    emit("refused");
}
</script>

<template>
  <div class="contents">
    <UiIconButton
      :icon="copied ? 'check' : 'link'"
      :label="copied ? $t('changelog.copyLink.copied') : $t('changelog.copyLink.label', { version })"
      :variant="copied ? 'won' : 'default'"
      class="mt-2.5 flex-none"
      @click="copyLink"
    />
    <span
      v-if="refused"
      data-release-link
      class="order-last block h-[50px] min-w-0 basis-full rounded-pill bg-surface-sunken px-[22px] text-base leading-[50px] font-bold shadow-[var(--shadow-well),0_0_0_3px_var(--color-focus)] select-all"
    ><UiClippedText
      ref="field"
      :text="link"
      copyable
    /></span>
  </div>
</template>
