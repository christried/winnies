<script setup lang="ts">
import type WinnieCompleteArea from "~/components/winnie/winnie-complete-area.vue";
import type { WinnieWithChallenges } from "~/stores/winnies";
import { copyRefusedMessage } from "~/utils/clipboard-copy";
import {
  COPY_OVERLAY_LABEL,
  OVERLAY_COPIED_MESSAGE,
  RUN_IT_AGAIN_MESSAGE,
  SHARE_COPIED_MESSAGE,
} from "~/utils/complete-area";
import { shareLinks } from "~/utils/share-links";

// The container of the Complete area (#424): the store and the clock in, "Share the win"'s copy and "Run it again"'s
// Duplicate dialog out (#508). `WinnieCompleteArea` draws. It shows while the shown Winnie is Complete, also after a reload.

const { t } = useI18n();
const winnieStore = useWinnieStore();
const { currentWinnie, isComplete, wonCount } = storeToRefs(winnieStore);
const clock = useSurfaceClock();
const origin = useRequestURL().origin;
const duplicateWinnie = useTemplateRef("duplicateWinnie");
const area = useTemplateRef<InstanceType<typeof WinnieCompleteArea>>("area");

const totalSeconds = computed(() => currentWinnie.value
  ? elapsedSeconds({
      accumulatedSeconds: currentWinnie.value.totalAccumulatedSeconds,
      runningSince: currentWinnie.value.totalRunningSince,
    }, clock.now.value)
  : 0);

/**
 * Puts an address on the clipboard. A blocked clipboard says so in a sticky error toast; the area shows no address to
 * select, so it is not the Share menu's sentence.
 * @param url the address
 * @returns whether it was copied
 */
async function copy(url: string): Promise<boolean> {
  try {
    if (!navigator.clipboard)
      throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(url);
    return true;
  }
  catch {
    useToast().error(copyRefusedMessage(t));
    return false;
  }
}

/** "Share the win": copies the Shared View's address, the Share Link. */
async function share() {
  const winnie = currentWinnie.value;
  if (winnie && await copy(shareLinks(origin, winnie.shareSlug).view))
    useToast().success(t(SHARE_COPIED_MESSAGE));
}

/**
 * "Run it again" opened the Duplicate dialog (#508), which made the copy and selected it. The toast stays until it is
 * closed or used: OBS still shows the Complete Winnie, and its action copies the copy's Overlay address.
 * @param copied the copy
 */
function ranAgain(copied: WinnieWithChallenges) {
  const overlay = shareLinks(origin, copied.shareSlug).overlay;
  useToast().success(t(RUN_IT_AGAIN_MESSAGE), {
    label: t(COPY_OVERLAY_LABEL),
    run: () => copy(overlay),
    replaceWith: t(OVERLAY_COPIED_MESSAGE),
  }, { sticky: true });
}

defineExpose({
  /**
   * Puts the focus on "Share the win".
   * @returns nothing
   */
  focus: () => area.value?.focus(),
  /**
   * The area's element, for the first Complete's unfurl (C02, #425).
   * @returns the element, or null while the Winnie is not Complete
   */
  el: () => area.value?.el() ?? null,
});
</script>

<template>
  <WinnieCompleteArea
    v-if="currentWinnie && isComplete"
    ref="area"
    :won="wonCount"
    :total-seconds="totalSeconds"
    @share="share"
    @run-again="duplicateWinnie?.open()"
  />

  <WorkspaceDuplicateModal ref="duplicateWinnie" @duplicated="ranAgain" />
</template>
