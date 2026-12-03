<script setup lang="ts">
import { DUPLICATED_MESSAGE, duplicateRefusal } from "~/utils/duplicate-winnie";

// The container of the Winnie's overflow menu (#413): the store in, the rename, Duplicate Winnie and the Delete Winnie
// modal out. `WinnieOverflowMenu` draws.

const winnieStore = useWinnieStore();
const { currentWinnie, totalCount } = storeToRefs(winnieStore);
const clock = useSurfaceClock();
const deleteWinnie = useTemplateRef("deleteWinnie");
const duplicating = ref(false);

/**
 * Duplicate Winnie (R3a's server action): the copy is selected and a toast says so. A Quota's refusal says which Quota in
 * an error toast and leaves the selection where it was; nothing was copied.
 */
async function duplicate() {
  const winnie = currentWinnie.value;
  if (!winnie || duplicating.value)
    return;
  const original = { name: winnie.name, challengeCount: totalCount.value };
  duplicating.value = true;
  try {
    const copy = await $fetch(`/api/winnies/${winnie.id}/duplicate`, { method: "POST" });
    winnieStore.addDuplicate(copy);
    useToast().success(DUPLICATED_MESSAGE);
  }
  catch (error) {
    const refusal = duplicateRefusal(error, original, clock.now.value);
    if (refusal)
      useToast().error(refusal);
    else
      toastApiError(error);
  }
  finally {
    duplicating.value = false;
  }
}
</script>

<template>
  <WinnieOverflowMenu
    :duplicating="duplicating"
    @rename="winnieStore.startRename()"
    @duplicate="duplicate"
    @delete="deleteWinnie?.open()"
  />

  <WorkspaceDeleteWinnieModal ref="deleteWinnie" @deleted="deleteWinnie?.close()" />
</template>
