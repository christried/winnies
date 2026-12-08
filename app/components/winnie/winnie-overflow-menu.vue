<script setup lang="ts">
// The Winnie's overflow menu (#413, frame 08d, `03-components.md` `winnie-overflow`): Rename, Duplicate Winnie, Winnie
// settings… (#618, frame 01b) and Delete Winnie. The handoff's Reset all timers is cut (#177, `docs/design-deviations.md`).
// It only draws: the container `WorkspaceWinnieMenu` opens the rename, the Duplicate dialog (#508), the Winnie settings
// dialog and the Delete Winnie modal. The menu gives the
// focus back to its trigger before an item's handler runs, which is where the rename's close and the modals return it.

const emit = defineEmits<{
  /** Rename was chosen. */
  rename: [];
  /** Duplicate Winnie was chosen. */
  duplicate: [];
  /** Winnie settings… was chosen. */
  settings: [];
  /** Delete Winnie was chosen. */
  delete: [];
}>();

const { t } = useI18n();
</script>

<template>
  <UiMenu>
    <template #trigger="{ trigger }">
      <UiIconButton
        v-bind="trigger"
        icon="more_horiz"
        :label="t('workspace.winnieMenu.trigger')"
      />
    </template>

    <UiMenuItem icon="edit" @click="emit('rename')">
      {{ t("workspace.winnieMenu.rename") }}
    </UiMenuItem>
    <UiMenuItem icon="control_point_duplicate" @click="emit('duplicate')">
      {{ t("workspace.winnieMenu.duplicate") }}
    </UiMenuItem>
    <UiMenuItem icon="settings" @click="emit('settings')">
      {{ t("workspace.winnieMenu.settings") }}
    </UiMenuItem>
    <UiMenuItem separator />
    <UiMenuItem
      icon="delete"
      danger
      @click="emit('delete')"
    >
      {{ t("workspace.winnieMenu.delete") }}
    </UiMenuItem>
  </UiMenu>
</template>
