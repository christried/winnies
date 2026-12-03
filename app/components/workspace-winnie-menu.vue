<script setup lang="ts">
import { DUPLICATED_MESSAGE } from "~/utils/duplicate-winnie";

// The container of the Winnie's overflow menu (#413): the store in, the rename, Duplicate Winnie and the Delete Winnie
// modal out. `WinnieOverflowMenu` draws. The duplicate's request is `useDuplicateWinnie`'s, which the Complete area's
// "Run it again" shares (#424).

const winnieStore = useWinnieStore();
const deleteWinnie = useTemplateRef("deleteWinnie");
const { duplicating, duplicate: duplicateWinnie } = useDuplicateWinnie();

/** Duplicate Winnie: the copy is selected and a toast says so. */
async function duplicate() {
  if (await duplicateWinnie())
    useToast().success(DUPLICATED_MESSAGE);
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
