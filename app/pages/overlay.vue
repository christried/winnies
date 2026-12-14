<script setup lang="ts">
import type { ShareSnapshot } from "~/composables/use-share-address";
import type { PreviewChoice } from "~/utils/overlay-settings/preview";
import { currentWinnieIdOf } from "#shared/utils/cookie-value";
import { exampleOverlayCard, exampleRunSample } from "~/utils/example-run";
import { previewWinnie } from "~/utils/overlay-settings/preview";

// Overlay settings (#688, spec #477; frames 29a and 29a-phone): the signed-in Owner's page where they set, once, how
// their Overlay looks for every Winnie. Behind the Workspace's guard: signed out it sends to the Landing, where the
// sign-in is, which comes back here once signed in (story 13, docs/design-deviations.md). It is the Profile's surface: no Dialect, the nav of an Owner without a current
// Winnie. Its title and line, then the settings in nine groups, the Overlay's Look first (#720), with Reset to default
// under them, and the preview beside them; on a phone the preview stands above them.
//
// A group is a component of its own under `app/components/overlay-settings/`, which reads the settings in hand and
// reports a change: `update` is shown and written at once, `preview` only shown (a slider while it is dragged). The
// groups' own tickets (#689 to #695) fill their components and this page does not change for them.
definePageMeta({
  layout: "profile",
  middleware: "auth",
  signInReturns: true,
});

const { t } = useI18n();
const { brand } = useAppConfig();
useHead({
  title: () => t("overlaySettings.tabTitle", { brand: brand.name }),
});

const { settings, show, write, reset } = await useOverlaySettings();

// The preview's Winnie (stories 5 to 7): picked here, else the one this device's Workspace had open last, else the most
// recently played, else the Example run's sample. Picking changes only the preview: the settings are the Owner's.
const { data: list } = await useFetch<PreviewChoice[]>("/api/winnies");
const winnies = computed(() => list.value ?? []);
const current = useCookie<string | null>("winnies:current-id", {
  decode: currentWinnieIdOf,
  default: () => null,
  readonly: true,
});
const picked = ref<string | null>(null);
const chosen = computed(() => previewWinnie(winnies.value, current.value, picked.value));

// The chosen Winnie as its Overlay draws it: its Share Link's snapshot, the Shared View's, which carries no settings.
const { data: snapshot } = await useAsyncData(
  () => `overlay-preview:${chosen.value?.shareCode ?? "sample"}`,
  () => chosen.value
    ? $fetch<ShareSnapshot<"view">>(`/api/share/${chosen.value.shareCode}`)
    : Promise.resolve(null),
);
const clock = useSurfaceClock();
const sample = exampleOverlayCard(exampleRunSample(clock.now.value));
const previewed = computed(() => chosen.value
  ? snapshot.value?.winnie ?? null
  : sample);

const resetModal = useTemplateRef("resetModal");

/** Reset to default was confirmed: every setting goes back at once, and the dialog closes. */
function confirmReset() {
  resetModal.value?.close();
  void reset();
}
</script>

<template>
  <div class="flex flex-col gap-6 pt-4">
    <div class="flex flex-wrap items-end gap-4 px-2 pt-1">
      <div class="flex min-w-0 flex-1 flex-col gap-1.5">
        <h1 class="m-0 [font-family:var(--font-display)] text-[40px] leading-[1.2] [font-weight:var(--font-weight-display)] text-text max-sm:text-[34px]">
          {{ t("overlaySettings.title") }}
        </h1>
        <p class="m-0 text-base leading-normal font-semibold [text-wrap:pretty] text-text-muted">
          {{ t("overlaySettings.lead") }}
        </p>
      </div>
      <UiButton
        href="/"
        icon="arrow_back"
        data-overlay-settings-back
      >
        {{ t("overlaySettings.back") }}
      </UiButton>
    </div>

    <div class="grid items-start gap-8 max-sm:gap-4 lg:grid-cols-[600px_minmax(0,1fr)]">
      <OverlaySettingsPreview
        class="lg:order-last"
        :settings="settings"
        :winnies="winnies"
        :chosen="chosen"
        :winnie="previewed"
        @pick="picked = $event"
      />

      <div class="flex min-w-0 flex-col">
        <OverlaySettingsLook :settings="settings" @update="write" />
        <OverlaySettingsShows :settings="settings" @update="write" />
        <OverlaySettingsPlacement
          :settings="settings"
          @update="write"
          @preview="show"
        />
        <OverlaySettingsFont
          :settings="settings"
          @update="write"
          @preview="show"
        />
        <OverlaySettingsSize
          :settings="settings"
          @update="write"
          @preview="show"
        />
        <OverlaySettingsPaging
          :settings="settings"
          @update="write"
          @preview="show"
        />
        <OverlaySettingsBackground
          :settings="settings"
          @update="write"
          @preview="show"
        />
        <OverlaySettingsColours
          :settings="settings"
          @update="write"
          @preview="show"
        />
        <OverlaySettingsMotion
          :settings="settings"
          @update="write"
          @preview="show"
        />

        <div class="pt-4.5 pb-2">
          <UiButton
            icon="restart_alt"
            data-overlay-settings-reset
            @click="resetModal?.open()"
          >
            {{ t("overlaySettings.reset.button") }}
          </UiButton>
        </div>
      </div>
    </div>

    <!-- Nothing is lost that a few presses would not bring back: a plain click, no hold. -->
    <UiModal
      ref="resetModal"
      :title="t('overlaySettings.reset.title')"
      icon="restart_alt"
      :action-label="t('overlaySettings.reset.confirm')"
      :busy-label="t('overlaySettings.reset.confirm')"
      sheet
      @action="confirmReset"
    >
      <p class="m-0">
        {{ t("overlaySettings.reset.body") }}
      </p>
    </UiModal>
  </div>
</template>
