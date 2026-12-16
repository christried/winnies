<script setup lang="ts">
import type { OverlaySettings, OverlaySettingsPatch } from "#shared/schemas/overlay-settings";
import {
  OVERLAY_SIZE,
  OVERLAY_SIZE_PRESETS,
  OVERLAY_WIDTH,
  OVERLAY_WIDTH_PRESETS,
} from "#shared/schemas/overlay-settings";
import { SIZE_LETTERS, SIZE_NAMES, WIDTH_NAMES } from "~/utils/overlay-settings/describe";
import { tileAt } from "~/utils/overlay-settings/size";

// Size (#690, frame 29a; spec #807 stories 8 to 12, #827), a group of the Overlay settings: everything about the
// Overlay's size in one place. The width in px, with its tiles Narrow, Normal and Wide and a slider from 540 to 800 in
// steps of 10 under them; then the size in percent, which scales the whole Overlay by one factor, with its tiles S, M, L
// and XL, each named in full for a screen reader (Small to Extra large, story 58), and a slider from 80 to 140 in steps
// of 5. A tile is marked exactly when its slider stands on it, and none between them. A tile or a slider let go is an
// `update`, which the page shows and writes; a slider being dragged is a `preview`, shown only.
const props = defineProps<{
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

// The tiles' values are their numbers as text, so the one the slider stands on is the one in force, and none between.
const widths = computed(() => (Object.keys(OVERLAY_WIDTH_PRESETS) as (keyof typeof OVERLAY_WIDTH_PRESETS)[]).map(tile => ({
  value: String(OVERLAY_WIDTH_PRESETS[tile]),
  label: t(WIDTH_NAMES[tile]),
})));
const sizes = computed(() => (Object.keys(OVERLAY_SIZE_PRESETS) as (keyof typeof OVERLAY_SIZE_PRESETS)[]).map(tile => ({
  value: String(OVERLAY_SIZE_PRESETS[tile]),
  label: SIZE_LETTERS[tile],
  name: t(SIZE_NAMES[tile]),
})));
const widthTile = computed(() => {
  const tile = tileAt(OVERLAY_WIDTH_PRESETS, props.settings.width);
  return tile
    ? String(OVERLAY_WIDTH_PRESETS[tile])
    : "";
});
const sizeTile = computed(() => {
  const tile = tileAt(OVERLAY_SIZE_PRESETS, props.settings.size);
  return tile
    ? String(OVERLAY_SIZE_PRESETS[tile])
    : "";
});

const px = (value: number) => t("overlaySettings.width.value", { px: value });
const pxSpoken = (value: number) => t("overlaySettings.width.spoken", { px: value });
const percent = (value: number) => t("overlaySettings.size.value", { percent: value });
const percentSpoken = (value: number) => t("overlaySettings.size.spoken", { percent: value });
</script>

<template>
  <OverlaySettingsGroup
    data-overlay-settings="size"
    :title="t('overlaySettings.size.title')"
    :lead="t('overlaySettings.size.lead')"
  >
    <div class="flex flex-col gap-5">
      <div data-size-part="width" class="flex flex-col gap-2">
        <span
          aria-hidden="true"
          class="text-base leading-[1.3] [font-weight:var(--font-weight-heavy)] text-text"
        >{{ t("overlaySettings.width.label") }}</span>
        <UiSegmented
          :model-value="widthTile"
          :options="widths"
          :label="t('overlaySettings.width.label')"
          block
          @update:model-value="emit('update', { width: Number($event) })"
        />
        <div class="rounded-[26px] bg-surface-raised px-4.5 pt-3.5 pb-2.5 shadow-raised minimal:rounded-xl">
          <UiSlider
            :model-value="settings.width"
            :min="OVERLAY_WIDTH.min"
            :max="OVERLAY_WIDTH.max"
            :step="OVERLAY_WIDTH.step"
            :label="t('overlaySettings.width.label')"
            :format="px"
            :spoken="pxSpoken"
            hide-label
            @input="emit('preview', { width: $event })"
            @update:model-value="emit('update', { width: $event })"
          />
        </div>
      </div>
      <div data-size-part="size" class="flex flex-col gap-2">
        <span
          aria-hidden="true"
          class="text-base leading-[1.3] [font-weight:var(--font-weight-heavy)] text-text"
        >{{ t("overlaySettings.size.title") }}</span>
        <UiSegmented
          :model-value="sizeTile"
          :options="sizes"
          :label="t('overlaySettings.size.title')"
          block
          @update:model-value="emit('update', { size: Number($event) })"
        />
        <div class="rounded-[26px] bg-surface-raised px-4.5 pt-3.5 pb-2.5 shadow-raised minimal:rounded-xl">
          <UiSlider
            :model-value="settings.size"
            :min="OVERLAY_SIZE.min"
            :max="OVERLAY_SIZE.max"
            :step="OVERLAY_SIZE.step"
            :label="t('overlaySettings.size.title')"
            :format="percent"
            :spoken="percentSpoken"
            hide-label
            @input="emit('preview', { size: $event })"
            @update:model-value="emit('update', { size: $event })"
          />
        </div>
      </div>
    </div>
  </OverlaySettingsGroup>
</template>
