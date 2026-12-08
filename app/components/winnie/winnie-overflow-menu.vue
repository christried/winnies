<script setup lang="ts">
// The Winnie's overflow menu (#413, frame 08d, `03-components.md` `winnie-overflow`): Rename, Duplicate Winnie, Winnie
// settings… (#618, frame 01b) and Delete Winnie. The handoff's Reset all timers is cut (#177, `docs/design-deviations.md`).
// It only draws: the container `WorkspaceWinnieMenu` opens the rename, the Duplicate dialog (#508), the Winnie settings
// dialog and the Delete Winnie modal. The menu gives the
// focus back to its trigger before an item's handler runs, which is where the rename's close and the modals return it.
// While the Winnie's Discord notifications are paused (#624), a warning dot sits on the trigger and on Winnie settings…,
// in place of the handoff's sticky toast and tab badge (02f, 02g, `docs/design-deviations.md`); the words say it to a
// screen reader.

defineProps<{
  /** The Winnie's Discord notifications are paused: the warning dot shows. */
  attention?: boolean;
}>();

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
const attentionId = useId();
</script>

<template>
  <UiMenu>
    <template #trigger="{ trigger }">
      <span class="relative inline-flex flex-none">
        <UiIconButton
          v-bind="trigger"
          icon="more_horiz"
          :label="t('workspace.winnieMenu.trigger')"
          :aria-describedby="attention ? attentionId : undefined"
        />
        <template v-if="attention">
          <span
            data-attention-dot
            aria-hidden="true"
            class="pointer-events-none absolute -top-0.5 -right-0.5 size-3.5 rounded-full bg-danger shadow-[0_0_0_3px_var(--color-surface)]"
          />
          <span :id="attentionId" class="sr-only">{{ t("workspace.winnieMenu.attention") }}</span>
        </template>
      </span>
    </template>

    <UiMenuItem icon="edit" @click="emit('rename')">
      {{ t("workspace.winnieMenu.rename") }}
    </UiMenuItem>
    <UiMenuItem icon="control_point_duplicate" @click="emit('duplicate')">
      {{ t("workspace.winnieMenu.duplicate") }}
    </UiMenuItem>
    <UiMenuItem icon="settings" @click="emit('settings')">
      {{ t("workspace.winnieMenu.settings") }}
      <template v-if="attention">
        <span
          data-attention-dot
          aria-hidden="true"
          class="ml-1.5 inline-block size-2.5 rounded-full bg-danger align-middle"
        />
        <span class="sr-only">{{ t("workspace.winnieMenu.attention") }}</span>
      </template>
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
