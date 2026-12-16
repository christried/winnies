<script setup lang="ts">
import type { OverlaySettings, OverlaySettingsPatch, OverlayWon } from "#shared/schemas/overlay-settings";
import { shownSwitches } from "~/utils/overlay-settings/shows";

// What shows (#688, frame 29a): one switch a part of the card, then where the Won Challenges go. The switches are
// `SHOW_SWITCHES` (`~/utils/overlay-settings/shows.ts`): the card's parts (#689), the Players (#695) and Winniebert
// (#694); this group draws whatever it holds. The Won Challenges' choice is
// #688's: at the end, as today, or hidden from the pages. With the Overlay's Look on Minimal (#720) the Faces' and
// Winniebert's switches are hidden, not disabled, and keep their values (`shownSwitches`).
defineProps<{
  /** The settings in hand */
  settings: OverlaySettings;
}>();

const emit = defineEmits<{
  /** A change, to show and write */
  update: [patch: OverlaySettingsPatch];
}>();

const { t } = useI18n();

const WON_OPTIONS = computed(() => [
  {
    value: "end" as OverlayWon,
    label: t("overlaySettings.shows.wonEnd"),
  },
  {
    value: "hidden" as OverlayWon,
    label: t("overlaySettings.shows.wonHidden"),
  },
]);
</script>

<template>
  <OverlaySettingsGroup
    data-overlay-settings="shows"
    :title="t('overlaySettings.shows.title')"
    :lead="t('overlaySettings.shows.lead')"
  >
    <WinnieSettingList>
      <WinnieSettingRow
        v-for="part in shownSwitches(settings.look)"
        :key="part.field"
        :icon="part.icon"
        tone="plain"
        :title="t(part.title)"
        :description="part.note && t(part.note)"
        :model-value="settings[part.field]"
        @update:model-value="emit('update', { [part.field]: $event })"
      />
      <div data-won-row class="flex min-h-16 flex-wrap items-center gap-x-3.5 gap-y-2.5 px-1.5 py-2.5 max-sm:gap-x-3">
        <span
          aria-hidden="true"
          class="flex size-10 flex-none items-center justify-center rounded-full bg-won text-on-accent"
        >
          <UiIcon
            name="check"
            fill
            :weight="600"
          />
        </span>
        <span class="min-w-0 flex-1 text-base leading-[1.3] font-extrabold text-text">{{ t("overlaySettings.shows.won") }}</span>
        <UiSegmented
          :model-value="settings.won"
          :options="WON_OPTIONS"
          :label="t('overlaySettings.shows.won')"
          @update:model-value="emit('update', { won: $event })"
        />
      </div>
    </WinnieSettingList>
  </OverlaySettingsGroup>
</template>
