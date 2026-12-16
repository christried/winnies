<script setup lang="ts">
import type { OverlayBackground, OverlaySettings, OverlaySettingsPatch } from "#shared/schemas/overlay-settings";
import { OVERLAY_OPACITY } from "#shared/schemas/overlay-settings";

// Background (#692, frame 29a; spec #477 stories 41–44), a group of the Overlay settings: the light card, the dark card
// with its ring for dark games, or transparent with outlined text, as three tiles each with a mini screen; then the
// card's opacity, 50 to 100 %, a slider the preview follows while it is dragged and that writes where it is let go. Only
// the card's plate lets the game through, so transparent has no opacity: the slider is out of reach there.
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

const OPTIONS = computed(() => [
  {
    value: "light" as OverlayBackground,
    label: t("overlaySettings.background.light"),
  },
  {
    value: "dark" as OverlayBackground,
    label: t("overlaySettings.background.dark"),
    sub: t("overlaySettings.background.darkNote"),
  },
  {
    value: "transparent" as OverlayBackground,
    label: t("overlaySettings.background.transparent"),
    sub: t("overlaySettings.background.transparentNote"),
  },
]);

// The kit's mini screens (`mini`, `mini--dark`): bright footage under the light card and transparent, dark footage under
// the dark card; a small card in the bottom right, or for transparent two white lines where its text would be.
const SCREENS = {
  light: "bg-[linear-gradient(180deg,#5aa8f0_0,#ffd28a_49%,#3f8f3a_53%,#1f5a22_100%)]",
  dark: "bg-[linear-gradient(180deg,#0b0d12_0,#161a22_60%,#05060a_100%)]",
  transparent: "bg-[linear-gradient(180deg,#5aa8f0_0,#ffd28a_49%,#3f8f3a_53%,#1f5a22_100%)]",
} as const;
const CARDS = {
  light: "bottom-[10%] h-[48%] rounded-[4px] bg-[#FFF8FB] [box-shadow:0_0_0_1.5px_#4A2B3A]",
  dark: "bottom-[10%] h-[48%] rounded-[4px] bg-[#352230] [box-shadow:0_0_0_1.5px_#000,0_0_0_3px_#A07890]",
  transparent: "bottom-[22%] h-1 border-y-[3px] border-solid border-x-0 border-white",
} as const;

const percent = (value: number) => t("overlaySettings.background.opacityValue", { percent: value });
const percentSpoken = (value: number) => t("overlaySettings.background.opacitySpoken", { percent: value });
</script>

<template>
  <OverlaySettingsGroup
    data-overlay-settings="background"
    :title="t('overlaySettings.background.title')"
    :lead="t('overlaySettings.background.lead')"
  >
    <div class="flex flex-col gap-3.5">
      <UiChoiceTiles
        :model-value="settings.background"
        :options="OPTIONS"
        :label="t('overlaySettings.background.title')"
        @update:model-value="emit('update', { background: $event })"
      >
        <template #picture="{ option }">
          <span
            aria-hidden="true"
            data-mini
            class="relative block aspect-video overflow-hidden rounded-[14px]"
            :class="SCREENS[option.value]"
          >
            <i
              class="absolute right-[8%] w-[36%]"
              :class="CARDS[option.value]"
            />
          </span>
        </template>
      </UiChoiceTiles>
      <div class="flex flex-col gap-1.5 rounded-[26px] bg-surface-raised px-4.5 pt-3.5 pb-2.5 shadow-raised minimal:rounded-xl">
        <UiSlider
          :model-value="settings.opacity"
          :min="OVERLAY_OPACITY.min"
          :max="OVERLAY_OPACITY.max"
          :label="t('overlaySettings.background.opacity')"
          :format="percent"
          :spoken="percentSpoken"
          :disabled="settings.background === 'transparent'"
          @input="emit('preview', { opacity: $event })"
          @update:model-value="emit('update', { opacity: $event })"
        />
        <p class="m-0 pb-1.5 text-sm leading-normal font-semibold text-text-muted">
          {{ t("overlaySettings.background.opacityNote") }}
        </p>
      </div>
    </div>
  </OverlaySettingsGroup>
</template>
