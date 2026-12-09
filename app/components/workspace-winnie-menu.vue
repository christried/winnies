<script setup lang="ts">
import { DUPLICATED_MESSAGE } from "~/utils/duplicate-winnie";

// The container of the Winnie's overflow menu (#413): the store in, the rename, the Duplicate dialog, the Winnie settings
// dialog (#618) and the Delete Winnie modal out. `WinnieOverflowMenu` draws. Duplicate opens the dialog (#508), as the Complete area's "Run it
// again" does; once the copy is made and selected, the toast says so.

const winnieStore = useWinnieStore();
const deleteWinnie = useTemplateRef("deleteWinnie");
const duplicateWinnie = useTemplateRef("duplicateWinnie");
const winnieSettings = useTemplateRef("winnieSettings");
</script>

<template>
  <WinnieOverflowMenu
    :attention="Boolean(winnieStore.currentWinnie?.discord?.pausedAt)"
    :name="winnieStore.currentWinnie?.name"
    @rename="winnieStore.startRename()"
    @duplicate="duplicateWinnie?.open()"
    @settings="winnieSettings?.open()"
    @delete="deleteWinnie?.open()"
  />

  <WorkspaceDuplicateModal ref="duplicateWinnie" @duplicated="useToast().success($t(DUPLICATED_MESSAGE))" />

  <WorkspaceWinnieSettingsModal ref="winnieSettings" />

  <WorkspaceDeleteWinnieModal ref="deleteWinnie" @deleted="deleteWinnie?.close()" />
</template>
