<script setup lang="ts">
import type { OverlayPalette, OverlaySettings, OverlaySettingsPatch } from "#shared/schemas/overlay-settings";
import { OVERLAY_PALETTES } from "#shared/schemas/overlay-settings";
import { OVERLAY_OWN_SWATCH_NAMES, OVERLAY_OWN_SWATCHES, ownColour, ownPaletteStyle } from "~/utils/overlay-look/own-palette";

// Colours (#692, frame 29a; spec #477 stories 45–47; spec #807 stories 16–20, 25), a group of the Overlay settings: the
// seven palettes as tiles, each with its swatch (the card, the running row, the ring, the progress and the ink of its
// light card, the token file's own `[data-ov-palette]` colours). The seventh, Own (#829), is derived from the
// Streamer's colour, the first swatch until they pick one, and its swatch shows that palette. Pressing it opens the
// browser's colour picker; while Own is chosen the eight swatches stand under the tiles as quick picks, beside the
// colour input. The picker shows its colour while it moves and writes it where it is let go. Another palette keeps the
// colour for Own.
const props = defineProps<{
  /** The settings in hand */
  settings: OverlaySettings;
}>();

const emit = defineEmits<{
  /** A change, to show and write */
  update: [patch: OverlaySettingsPatch];
  /** A change to show only: the picker while it moves */
  preview: [patch: OverlaySettingsPatch];
}>();

const { t } = useI18n();

// The swatches' names, which a screen reader hears for the colours (story 58).
const swatchNames = computed(() => OVERLAY_OWN_SWATCH_NAMES.map(name => t(`overlaySettings.colours.swatch.${name}`)));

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

/** The colour Own is derived from. */
const colour = computed(() => ownColour(props.settings));
/** Own's light card, for its tile's swatch. */
const ownSwatch = computed(() => ownPaletteStyle(colour.value, "light"));

const swatches = useTemplateRef("swatches");

/**
 * Chooses a palette. Own takes its colour along when none was picked yet, so the Overlay is drawn from it.
 * @param palette the tile's palette
 */
function choose(palette: OverlayPalette) {
  emit("update", palette === "own" && props.settings.colour === null
    ? { palette, colour: colour.value }
    : { palette });
}

/**
 * A press of a tile: Own's opens the browser's colour picker, once its swatches stand under the tiles.
 * @param palette the tile's palette
 */
async function pressed(palette: OverlayPalette) {
  if (palette !== "own")
    return;
  await nextTick();
  swatches.value?.openPicker();
}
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
        @update:model-value="choose"
        @press="pressed"
      >
        <template #picture="{ option }">
          <span
            aria-hidden="true"
            data-palette-swatch
            :data-ov-palette="option.value"
            data-theme="light"
            class="flex h-10 overflow-hidden rounded-[14px] [box-shadow:inset_0_0_0_2px_var(--color-border)]"
            :style="option.value === 'own' ? ownSwatch : undefined"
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
      <div
        v-if="settings.palette === 'own'"
        data-own-colour
        class="px-1.5 pt-1 pb-3"
      >
        <UiColourSwatches
          ref="swatches"
          :model-value="colour"
          :colours="OVERLAY_OWN_SWATCHES"
          :names="swatchNames"
          :label="t('overlaySettings.colours.swatches')"
          :picker-label="t('overlaySettings.colours.picker')"
          @update:model-value="emit('update', { colour: $event })"
          @input="emit('preview', { colour: $event })"
        />
      </div>
    </div>
  </OverlaySettingsGroup>
</template>
