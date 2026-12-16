<script setup lang="ts">
import type { OverlaySettings, OverlaySettingsPatch } from "#shared/schemas/overlay-settings";
import { OVERLAY_SIZES, OVERLAY_WIDTHS } from "#shared/schemas/overlay-settings";
import { SIZE_LETTERS, SIZE_NAMES, WIDTH_NAMES } from "~/utils/overlay-settings/describe";

// Size (#690, frame 29a), a group of the Overlay settings: S, M, L or XL, one segmented choice over the row, each named
// in full for a screen reader (Small to Extra large, story 58). The size scales the whole Overlay by one factor
// (`OVERLAY_SIZE_SCALE`), M as today. Under it the width, Narrow, Normal or Wide, which stood beside the placement until
// the placement went (spec #807, #826). A choice is an `update`, which the page shows and writes.
defineProps<{
  /** The settings in hand */
  settings: OverlaySettings;
}>();

const emit = defineEmits<{
  /** A change, to show and write */
  update: [patch: OverlaySettingsPatch];
  /** A change to show only: a slider while it is dragged */
  preview: [patch: OverlaySettingsPatch];
}>();

const { t } = useI18n();

const sizes = computed(() => OVERLAY_SIZES.map(value => ({
  value,
  label: SIZE_LETTERS[value],
  name: t(SIZE_NAMES[value]),
})));
const widths = computed(() => OVERLAY_WIDTHS.map(value => ({
  value,
  label: t(WIDTH_NAMES[value]),
})));
</script>

<template>
  <OverlaySettingsGroup
    data-overlay-settings="size"
    :title="t('overlaySettings.size.title')"
    :lead="t('overlaySettings.size.lead')"
  >
    <div class="flex flex-col gap-4">
      <UiSegmented
        :model-value="settings.size"
        :options="sizes"
        :label="t('overlaySettings.size.title')"
        block
        @update:model-value="emit('update', { size: $event })"
      />
      <div class="flex flex-col gap-2">
        <span
          aria-hidden="true"
          class="text-base leading-[1.3] [font-weight:var(--font-weight-heavy)] text-text"
        >{{ t("overlaySettings.width.label") }}</span>
        <UiSegmented
          :model-value="settings.width"
          :options="widths"
          :label="t('overlaySettings.width.label')"
          block
          @update:model-value="emit('update', { width: $event })"
        />
      </div>
    </div>
  </OverlaySettingsGroup>
</template>
