<script setup lang="ts">
// The dialog before switching a Gauntlet to Standard (spec #698 stories 8–10, frame 25b, 03-components.md Part 10): the
// Winnie settings dialog asks it only when the switch drops something (`switchDrops`). It says what goes, with this
// Winnie's numbers (`switchGoes`), and what stays. Its confirm is the plain control colour with the flag, as Give up's,
// since play is kept, and it is clicked, not held. On a phone it is a sheet. Presentational: the container switches and
// closes it at once, as the switch shows at once, so it is never busy.
defineProps<{
  /** The Winnie's name, in the title. */
  name: string;
  /** One line per thing that goes. */
  goes: readonly string[];
}>();

const emit = defineEmits<{
  /** Switch to Standard was pressed. */
  confirm: [];
}>();

const { t } = useI18n();
const modal = useTemplateRef("modal");

const STAYS = [
  "workspace.winnieSettings.switchToStandard.staysPlay",
  "workspace.winnieSettings.switchToStandard.staysCounters",
  "workspace.winnieSettings.switchToStandard.staysSettings",
] as const;

const LIST = "m-0 flex list-none flex-col gap-1.5 rounded-[22px] bg-surface-sunken px-4 pt-3 pb-3.5 text-sm leading-[1.35] [font-weight:var(--font-weight-strong)]";
const LIST_HEAD = "text-[12.5px] leading-[1.2] [font-weight:var(--font-weight-heavy)] tracking-[.04em] text-text-muted uppercase";

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
});
</script>

<template>
  <!-- Never busy, so the busy word is never shown: the action's own stands in for it. -->
  <UiModal
    ref="modal"
    :title="t('workspace.winnieSettings.switchToStandard.title', { name })"
    icon="flag"
    :action-label="t('workspace.winnieSettings.switchToStandard.action')"
    :busy-label="t('workspace.winnieSettings.switchToStandard.action')"
    mist
    sheet
    @action="emit('confirm')"
  >
    <div class="flex flex-col gap-4">
      <p class="m-0">
        {{ t("workspace.winnieSettings.switchToStandard.body") }}
      </p>
      <div class="grid grid-cols-2 gap-3 max-sm:grid-cols-1 max-sm:gap-2">
        <div data-goes :class="LIST">
          <span :class="LIST_HEAD">{{ t("workspace.winnieSettings.switchToStandard.goes") }}</span>
          <ul class="m-0 flex list-none flex-col gap-1.5 p-0">
            <li
              v-for="line in goes"
              :key="line"
              class="flex items-start gap-2"
            >
              <UiIcon
                name="remove"
                size="sm"
                fill
                :weight="600"
                class="mt-px flex-none"
              />
              {{ line }}
            </li>
          </ul>
        </div>
        <div data-stays :class="LIST">
          <span :class="LIST_HEAD">{{ t("workspace.winnieSettings.switchToStandard.stays") }}</span>
          <ul class="m-0 flex list-none flex-col gap-1.5 p-0">
            <li
              v-for="key in STAYS"
              :key="key"
              class="flex items-start gap-2"
            >
              <UiIcon
                name="check_circle"
                size="sm"
                fill
                :weight="600"
                class="mt-px flex-none"
              />
              {{ t(key) }}
            </li>
          </ul>
        </div>
      </div>
    </div>
  </UiModal>
</template>
