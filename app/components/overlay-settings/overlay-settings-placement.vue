<script setup lang="ts">
import type { OverlayPlacement, OverlaySettings, OverlaySettingsPatch, OverlayWidth } from "#shared/schemas/overlay-settings";
import type { MessageKey } from "~/utils/translate";
import { OVERLAY_PLACEMENTS, OVERLAY_WIDTHS } from "#shared/schemas/overlay-settings";

// Placement (#690, frame 29a), a group of the Overlay settings: where the Overlay sits, six picture tiles (the four
// corners and the sidebar left and right), each a mini 16:9 screen with the card in its place; then its width, Narrow,
// Normal or Wide, as a segmented choice over the row. A choice is an `update`, which the page shows and writes. The
// group's line says the Owner's name is never on the Overlay, the sidebar included (spec #477 story 33).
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

/** A place's name, and where the card sits on its tile's mini screen. */
interface Place {
  /** Its name */
  label: MessageKey;
  /** The card's box on the mini screen, as CSS lengths */
  card: Record<string, string>;
}

/** Each place's name, and where the card sits on the tile's mini screen (frame 29a). */
const PLACES: Record<OverlayPlacement, Place> = {
  "bottom-right": {
    label: "overlaySettings.placement.bottomRight",
    card: {
      right: "6%",
      bottom: "8%",
      width: "34%",
      height: "46%",
    },
  },
  "bottom-left": {
    label: "overlaySettings.placement.bottomLeft",
    card: {
      left: "6%",
      bottom: "8%",
      width: "34%",
      height: "46%",
    },
  },
  "top-right": {
    label: "overlaySettings.placement.topRight",
    card: {
      right: "6%",
      top: "8%",
      width: "34%",
      height: "46%",
    },
  },
  "top-left": {
    label: "overlaySettings.placement.topLeft",
    card: {
      left: "6%",
      top: "8%",
      width: "34%",
      height: "46%",
    },
  },
  "sidebar-left": {
    label: "overlaySettings.placement.sidebarLeft",
    card: {
      left: "4%",
      top: "7%",
      bottom: "7%",
      width: "27%",
    },
  },
  "sidebar-right": {
    label: "overlaySettings.placement.sidebarRight",
    card: {
      right: "4%",
      top: "7%",
      bottom: "7%",
      width: "27%",
    },
  },
};

const WIDTHS: Record<OverlayWidth, MessageKey> = {
  narrow: "overlaySettings.width.narrow",
  normal: "overlaySettings.width.normal",
  wide: "overlaySettings.width.wide",
};

const placements = computed(() => OVERLAY_PLACEMENTS.map(value => ({
  value,
  label: t(PLACES[value].label),
})));
const widths = computed(() => OVERLAY_WIDTHS.map(value => ({
  value,
  label: t(WIDTHS[value]),
})));
</script>

<template>
  <OverlaySettingsGroup
    data-overlay-settings="placement"
    :title="t('overlaySettings.placement.title')"
    :lead="t('overlaySettings.placement.lead')"
  >
    <div class="flex flex-col gap-4">
      <UiChoiceTiles
        :model-value="settings.placement"
        :options="placements"
        :label="t('overlaySettings.placement.title')"
        @update:model-value="emit('update', { placement: $event })"
      >
        <template #picture="{ option }">
          <!-- The kit's `mini`: a 16:9 screen of daylight gameplay with the light card in its place. -->
          <span
            aria-hidden="true"
            class="relative block aspect-video overflow-hidden rounded-[14px] bg-[linear-gradient(180deg,#5aa8f0_0,#ffd28a_49%,#3f8f3a_53%,#1f5a22_100%)]"
          >
            <span
              class="absolute rounded-[4px] bg-[#FFF8FB] [box-shadow:0_0_0_1.5px_#4A2B3A]"
              :style="PLACES[option.value].card"
            />
          </span>
        </template>
      </UiChoiceTiles>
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
