<script setup lang="ts">
import type { MadeCopy } from "~/utils/play-myself-prompt";
import type { SharedWinnie } from "~/utils/shared-view";
import { playMyselfPrompt } from "~/utils/play-myself-prompt";

// The container of Play this myself! (#489): the prompt wired to the product, drawn by `SharedPlayMyselfPrompt`. It
// copies by the Share Link the page was opened with, never by anything of the source's Owner. The header's button opens
// it through `open()`, which starts it again with the original's name.

const props = defineProps<{
  /** The Share Link's slug, from the page's address. */
  slug: string;
  /** The snapshot the Shared View shows. */
  winnie: SharedWinnie;
}>();

const modal = useTemplateRef("modal");
const clock = useSurfaceClock();

const prompt = playMyselfPrompt({
  copy: async (name): Promise<MadeCopy> => {
    const copy = await $fetch(`/api/share/${props.slug}/copy`, {
      method: "POST",
      body: { name },
    });
    return { id: copy.id, name: copy.name, challengeCount: copy.challenges.length };
  },
  now: () => clock.now.value,
  challengeCount: () => props.winnie.challenges.length,
});

/** "Open my Winnie" (#490): the Workspace opens in a new tab; here the prompt closes and the toast says where it went. */
function onOpenWinnie() {
  modal.value?.close();
  useToast().info("Opening your Workspace in a new tab.");
}

defineExpose({
  open: () => {
    prompt.start(props.winnie.name);
    modal.value?.open();
  },
  close: () => modal.value?.close(),
});
</script>

<template>
  <SharedPlayMyselfPrompt
    ref="modal"
    :prompt
    :winnie-name="winnie.name"
    :source="winnie"
    @open-winnie="onOpenWinnie"
  />
</template>
