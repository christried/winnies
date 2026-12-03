<script setup lang="ts">
// The Winnie's overflow menu (#413, frame 08d, `03-components.md` `winnie-overflow`): Rename, Duplicate Winnie and
// Delete Winnie. The handoff's Reset all timers is cut (#177, `docs/design-deviations.md`). It only draws: the container
// `WorkspaceWinnieMenu` opens the rename, sends the duplicate and opens the Delete Winnie modal. The menu gives the focus
// back to its trigger before an item's handler runs, which is where the rename's close and the modal return it.
withDefaults(defineProps<{
  /** A Duplicate Winnie is in flight: the trigger spins and takes no press, so the copy is asked for once. */
  duplicating?: boolean;
}>(), {
  duplicating: false,
});

const emit = defineEmits<{
  /** Rename was chosen. */
  rename: [];
  /** Duplicate Winnie was chosen. */
  duplicate: [];
  /** Delete Winnie was chosen. */
  delete: [];
}>();
</script>

<template>
  <UiMenu>
    <template #trigger="{ trigger }">
      <UiIconButton
        v-bind="trigger"
        icon="more_horiz"
        label="More Winnie options"
        :busy="duplicating"
      />
    </template>

    <UiMenuItem icon="edit" @click="emit('rename')">
      Rename
    </UiMenuItem>
    <UiMenuItem icon="control_point_duplicate" @click="emit('duplicate')">
      Duplicate Winnie
    </UiMenuItem>
    <UiMenuItem separator />
    <UiMenuItem
      icon="delete"
      danger
      @click="emit('delete')"
    >
      Delete Winnie
    </UiMenuItem>
  </UiMenu>
</template>
