<script setup lang="ts">
// The container of the Workspace's Runs (#736, spec #698): the shown Gauntlet's Runs, loaded each time the dialog
// opens, so the record is as the last Reset left it. `WinnieRunsDialog` draws.
const { currentWinnie } = storeToRefs(useWinnieStore());
const dialog = useTemplateRef("dialog");
const { runs, error, load, open } = useRuns(() => currentWinnie.value
  ? `/api/winnies/${currentWinnie.value.id}/runs`
  : null, dialog);

defineExpose({
  /** Opens Runs and loads them. */
  open,
});
</script>

<template>
  <WinnieRunsDialog
    ref="dialog"
    :name="currentWinnie?.name ?? ''"
    :runs="runs"
    :error="error"
    @retry="load()"
  />
</template>
