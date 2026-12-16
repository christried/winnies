<script setup lang="ts">
import type { OverlayFont, OverlaySettings, OverlaySettingsPatch } from "#shared/schemas/overlay-settings";
import { OVERLAY_FONTS } from "#shared/schemas/overlay-settings";
import { OVERLAY_FONT_FACES } from "~/utils/overlay-look/font";

// Font (#691, frame 29a), a group of the Overlay settings: twelve picture tiles, each a sample, "Bär 1:24", in its font
// over the font's name and a line on its character. A sample names its font only once its tile has come into view, or
// for the chosen font, so the page downloads a font when its tile is seen or chosen, not all twelve on render; until then
// it is in the body face. A choice is an `update`, which the page shows and writes.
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

// A font's name is its own in every language, as a language's own name is: the family `fonts.css` declares.
const fonts = computed(() => OVERLAY_FONTS.map(value => ({
  value,
  label: OVERLAY_FONT_FACES[value].family,
  sub: t(`overlaySettings.font.note.${value}`),
})));

// The fonts whose tile has come into view: their samples keep their font from then on.
const seen = ref(new Set<OverlayFont>());
const tiles = useTemplateRef<HTMLElement>("tiles");
let watcher: IntersectionObserver | undefined;

onMounted(() => {
  watcher = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting)
        continue;
      const font = (entry.target as HTMLElement).dataset.fontSample as OverlayFont;
      seen.value = new Set([
        ...seen.value,
        font,
      ]);
      watcher?.unobserve(entry.target);
    }
  });
  for (const sample of tiles.value?.querySelectorAll<HTMLElement>("[data-font-sample]") ?? [])
    watcher.observe(sample);
});

onBeforeUnmount(() => watcher?.disconnect());

/**
 * The sample's face: its font at its one weight, and the body face for what it lacks; the body face alone until the
 * tile has been seen or its font chosen, so no font is downloaded for a tile nobody has seen.
 * @param font the tile's font
 * @returns the inline style
 */
function sampleFace(font: OverlayFont): Record<string, string> {
  const { family, weight } = OVERLAY_FONT_FACES[font];
  return {
    fontFamily: seen.value.has(font) || props.settings.font === font
      ? `'${family}', var(--font-body)`
      : "var(--font-body)",
    fontWeight: String(weight),
  };
}
</script>

<template>
  <OverlaySettingsGroup
    data-overlay-settings="font"
    :title="t('overlaySettings.font.title')"
    :lead="t('overlaySettings.font.lead')"
  >
    <div ref="tiles" class="contents">
      <UiChoiceTiles
        :model-value="settings.font"
        :options="fonts"
        :label="t('overlaySettings.font.title')"
        @update:model-value="emit('update', { font: $event })"
      >
        <template #picture="{ option }">
          <!-- The kit's `font-sample`: a sunken well with the sample in the tile's font. -->
          <span
            aria-hidden="true"
            :data-font-sample="option.value"
            class="flex h-14 items-center justify-center rounded-[14px] bg-surface-sunken text-[24px]/[1.2] text-text"
            :style="sampleFace(option.value)"
          >{{ t("overlaySettings.font.sample") }}</span>
        </template>
      </UiChoiceTiles>
    </div>
  </OverlaySettingsGroup>
</template>
