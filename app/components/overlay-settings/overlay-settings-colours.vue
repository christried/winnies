<script setup lang="ts">
import type { OverlayPalette, OverlaySettings, OverlaySettingsPatch } from "#shared/schemas/overlay-settings";
import { OVERLAY_PALETTES } from "#shared/schemas/overlay-settings";
import { OVERLAY_ACCENT_SWATCH_NAMES, OVERLAY_ACCENT_SWATCHES } from "~/utils/overlay-look/accent";

// Colours (#692, frame 29a; spec #477 stories 45–47), a group of the Overlay settings: the six palettes as tiles, each
// with its swatch (the card, the running row, the ring, the progress and the ink of its light card, the token file's own
// `[data-ov-palette]` colours), then the Own accent switch. Switched on it holds the first swatch and opens the eight
// swatches and a hex field; switched off the palette's own ring and progress come back. The Overlay deepens the accent
// where text sits on it, so any colour is fine here.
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

// The swatches' names, which a screen reader hears for the colours (story 58).
const swatchNames = computed(() => OVERLAY_ACCENT_SWATCH_NAMES.map(name => t(`overlaySettings.colours.swatch.${name}`)));

const OPTIONS = computed(() => OVERLAY_PALETTES.map(palette => ({
  value: palette as OverlayPalette,
  label: t(`overlaySettings.colours.palette.${palette}`),
})));

/** The kit's `pal-sw` stripes: the palette's card, running row, ring, progress and ink. */
const STRIPES = [
  "--ov-card",
  "--ov-run",
  "--ov-ring",
  "--ov-prog",
  "--ov-ink",
];
</script>

<template>
  <OverlaySettingsGroup
    data-overlay-settings="colours"
    :title="t('overlaySettings.colours.title')"
    :lead="t('overlaySettings.colours.lead')"
  >
    <div class="flex flex-col gap-3.5">
      <UiChoiceTiles
        :model-value="settings.palette"
        :options="OPTIONS"
        :label="t('overlaySettings.colours.palettes')"
        @update:model-value="emit('update', { palette: $event })"
      >
        <template #picture="{ option }">
          <span
            aria-hidden="true"
            data-palette-swatch
            :data-ov-palette="option.value"
            data-theme="light"
            class="flex h-10 overflow-hidden rounded-[14px] [box-shadow:inset_0_0_0_2px_var(--color-border)]"
          >
            <i
              v-for="stripe in STRIPES"
              :key="stripe"
              class="flex-[1_1_0]"
              :style="{ background: `var(${stripe})` }"
            />
          </span>
        </template>
      </UiChoiceTiles>
      <WinnieSettingList>
        <WinnieSettingRow
          icon="tune"
          tone="plain"
          :title="t('overlaySettings.colours.accent')"
          :description="t('overlaySettings.colours.accentNote')"
          :model-value="settings.accent !== null"
          @update:model-value="emit('update', { accent: $event ? OVERLAY_ACCENT_SWATCHES[0] : null })"
        />
        <div
          v-if="settings.accent"
          data-accent-row
          class="px-1.5 pt-1 pb-3"
        >
          <UiColourSwatches
            :model-value="settings.accent"
            :colours="OVERLAY_ACCENT_SWATCHES"
            :names="swatchNames"
            :label="t('overlaySettings.colours.swatches')"
            :field-label="t('overlaySettings.colours.hex')"
            :invalid="t('overlaySettings.colours.hexInvalid')"
            @update:model-value="emit('update', { accent: $event })"
          />
        </div>
      </WinnieSettingList>
    </div>
  </OverlaySettingsGroup>
</template>
