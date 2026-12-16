<script setup lang="ts">
import { DUPLICATED_MESSAGE } from "~/utils/duplicate-winnie";

const emit = defineEmits<{
  /** Add Briefing or Edit Briefing was chosen. */
  briefing: [];
}>();
// The container of the Winnie's overflow menu (#413): the store in, the rename, the Duplicate dialog, the Winnie settings
// dialog (#618) and the Delete Winnie modal out. `WinnieOverflowMenu` draws. Duplicate opens the dialog (#508), as the Complete area's "Run it
// again" does; once the copy is made and selected, the toast says so. Give up opens its dialog, and Pick up again acts at
// once (spec #165). Add Briefing and Edit Briefing (#766) ask the summary for its Briefing dialog (`briefing`).

const winnieStore = useWinnieStore();
const deleteWinnie = useTemplateRef("deleteWinnie");
const duplicateWinnie = useTemplateRef("duplicateWinnie");
const winnieSettings = useTemplateRef("winnieSettings");
const giveUp = useTemplateRef("giveUp");
const openRuns = useOpenRuns();

const state = computed(() => winnieStore.currentWinnie
  ? winnieState(winnieStore.currentWinnie)
  : "not-started");
</script>

<template>
  <WinnieOverflowMenu
    :state="state"
    :attention="Boolean(winnieStore.currentWinnie?.discord?.pausedAt)"
    :name="winnieStore.currentWinnie?.name"
    :gauntlet="winnieStore.currentWinnie?.gameMode === 'gauntlet'"
    :briefed="Boolean(winnieStore.currentWinnie?.briefing)"
    @rename="winnieStore.startRename()"
    @briefing="emit('briefing')"
    @duplicate="duplicateWinnie?.open()"
    @settings="winnieSettings?.open()"
    @runs="openRuns()"
    @give-up="giveUp?.open()"
    @pick-up="winnieStore.pickUp()"
    @delete="deleteWinnie?.open()"
  />

  <WorkspaceDuplicateModal ref="duplicateWinnie" @duplicated="useToast().success($t(DUPLICATED_MESSAGE))" />

  <WorkspaceWinnieSettingsModal ref="winnieSettings" />

  <WorkspaceGiveUpModal ref="giveUp" />

  <WorkspaceDeleteWinnieModal ref="deleteWinnie" @deleted="deleteWinnie?.close()" />
</template>
