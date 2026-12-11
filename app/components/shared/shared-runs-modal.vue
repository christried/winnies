<script setup lang="ts">
// The container of the Shared View's Runs (#736, spec #698 story 78): a Gauntlet's Runs by its share code, read-only,
// loaded each time the dialog opens. `WinnieRunsDialog` draws, with "View only". The Shared View's Run chip opens it
// once the Shared View shows the Gauntlet (#737).
const props = defineProps<{
  /** The Shared View's share code. */
  code: string;
  /** The Winnie's name. */
  name: string;
}>();

const dialog = useTemplateRef("dialog");
const { runs, error, load } = useRuns(() => `/api/share/${props.code}/runs`);

defineExpose({
  /** Opens Runs and loads them. */
  open: () => {
    void dialog.value?.open();
    void load();
  },
});
</script>

<template>
  <WinnieRunsDialog
    ref="dialog"
    :name="name"
    :runs="runs"
    :error="error"
    view-only
    @retry="load()"
  />
</template>
