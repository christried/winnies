<script setup lang="ts">
import type { OverlaySettings } from "#shared/schemas/overlay-settings";
import type { PreviewChoice, PreviewWinnie } from "~/utils/overlay-settings/preview";
import { overlayInLook } from "~/utils/overlay-look/in-look";
import { overlayMotion } from "~/utils/overlay-look/motion";
import { COLOUR_DEMO_MS, colourDemo } from "~/utils/overlay-settings/colour-demo";
import { previewDescription } from "~/utils/overlay-settings/describe";

// The Overlay settings' preview (#688, spec #477 stories 4 to 8; frames 29a and 29a-phone, the kit's `pv`): the real
// Overlay with the settings in hand, in a 1920 × 1080 source scaled to the box's width over the Example run's game
// footage, the Winnie picker above it and a line under it. The page's columns (`overlay-settings-columns.vue`, #825) keep
// it in view while the settings scroll; on a phone it stands above them, the picker without its "Preview:". No "Live in OBS" chip (docs/design-deviations.md).
// Presentational: the page hands it the Winnie on show, which it picks by the picker's `pick`. The part that holds the
// Overlay carries the motion settings (#693), as the Overlay's <body> does: Calm and the confetti show here at once.
// The Overlay itself is inert and hidden from a screen reader; a sentence says its look instead (story 58).
// The page follows the Owner's Look; the Overlay in the preview shows the Overlay's own, the one in hand (spec #653,
// #719, #720), on the part that holds it, with its settings as that Look draws them (`overlayInLook`: no Faces, Winniebert
// or confetti in Minimal). In Minimal the box has the kit's 16px corners (`pv`).
// A change of palette or colour (#830, spec #807 stories 21 to 24) shows what it colours, which is what runs: for about
// three seconds the preview draws its Winnie Running, its first Open Challenge with it (`colourDemo`), then the snapshot
// again. Each further change starts the seconds again. It is the preview's own state: nothing is written. Under reduced
// motion the running state shows still, as every running row does there.
const props = defineProps<{
  /** The settings in hand */
  settings: OverlaySettings;
  /** The Owner's Winnies, which the picker offers */
  winnies: readonly PreviewChoice[];
  /** The one on show, or null for the Example run's sample */
  chosen: PreviewChoice | null;
  /** What the card draws: the chosen one's snapshot or the sample; null while it loads */
  winnie: PreviewWinnie | null;
}>();

const emit = defineEmits<{
  /** A Winnie picked in the picker, by its id */
  pick: [id: string];
}>();

const { t } = useI18n();

/** The Overlay's source is 1920 wide. */
const SOURCE_WIDTH = 1920;
const stage = useTemplateRef<HTMLElement>("stage");
// Until the first measure the box is drawn at the frame's width at 1440 (29a: 448px).
const scale = ref(448 / SOURCE_WIDTH);
let observer: ResizeObserver | undefined;
onMounted(() => {
  const el = stage.value;
  if (!el || typeof ResizeObserver === "undefined")
    return;
  const measure = () => {
    if (el.clientWidth > 0)
      scale.value = el.clientWidth / SOURCE_WIDTH;
  };
  measure();
  observer = new ResizeObserver(measure);
  observer.observe(el);
});
onBeforeUnmount(() => observer?.disconnect());

const clock = useSurfaceClock();
/** When the colour demo started, while it lasts; null otherwise. */
const demoAt = ref<Date | null>(null);
let demoEnd: ReturnType<typeof setTimeout> | undefined;
// Two sources, so a replaced settings object with the same palette and colour (any other change) starts no demo.
watch([
  () => props.settings.palette,
  () => props.settings.colour,
], () => {
  clearTimeout(demoEnd);
  demoAt.value = new Date(clock.now.value);
  demoEnd = setTimeout(() => {
    demoAt.value = null;
  }, COLOUR_DEMO_MS);
});
onBeforeUnmount(() => clearTimeout(demoEnd));
/** What the card draws: the Winnie on show, Running while the colour demo lasts. */
const drawnWinnie = computed(() => props.winnie && demoAt.value
  ? colourDemo(props.winnie, demoAt.value)
  : props.winnie);

/** The settings in hand as the Overlay's Look draws them. */
const drawn = computed(() => overlayInLook(props.settings));
const name = computed(() => props.winnie?.name ?? props.chosen?.name ?? "");
const description = computed(() => previewDescription(props.settings, t));
/**
 * Whether a menu's trigger has its menu open.
 * @param trigger what `UiMenu` hands its trigger
 * @returns true while open
 */
const isOpen = (trigger: Record<string, unknown>) => trigger["aria-expanded"] === "true";
</script>

<template>
  <aside
    data-overlay-preview
    :aria-label="t('overlaySettings.preview.picker', { winnie: name })"
    class="box-border flex min-w-0 flex-col gap-3.5 rounded-[38px] bg-surface px-4.5 pt-4.5 pb-5 shadow-raised max-sm:gap-2.5 max-sm:rounded-[28px] max-sm:px-3 max-sm:pt-3 max-sm:pb-3.5 minimal:rounded-2xl"
  >
    <div class="flex min-w-0 items-center gap-2.5">
      <UiMenu
        v-if="winnies.length"
        align="start"
        wide
        class="min-w-0"
        :sheet-title="t('overlaySettings.preview.picker', { winnie: name })"
      >
        <template #trigger="{ trigger }">
          <UiButton
            v-bind="trigger"
            variant="ghost"
            data-preview-picker
            :trailing-icon="isOpen(trigger) ? 'expand_less' : 'expand_more'"
            :aria-label="t('overlaySettings.preview.picker', { winnie: name })"
            class="h-11! max-w-full gap-1.5! rounded-pill! bg-surface-sunken! pr-3! pl-4! [font-family:var(--font-body)]! text-[15px]! font-bold! text-text!"
          >
            <UiClippedText :text="t('overlaySettings.preview.picker', { winnie: name })" class="max-sm:hidden" />
            <UiClippedText :text="name" class="sm:hidden" />
          </UiButton>
        </template>
        <UiMenuItem
          v-for="choice in winnies"
          :key="choice.id"
          radio
          :checked="choice.id === chosen?.id"
          @click="emit('pick', choice.id)"
        >
          {{ choice.name }}
        </UiMenuItem>
      </UiMenu>
      <!-- No Winnies yet: the preview shows the Example run's sample, and there is nothing to pick. -->
      <span
        v-else
        data-preview-picker
        class="flex h-11 min-w-0 items-center rounded-pill bg-surface-sunken px-4 text-[15px] font-bold text-text"
      >
        <UiClippedText :text="t('overlaySettings.preview.picker', { winnie: name })" class="max-sm:hidden" />
        <UiClippedText :text="name" class="sm:hidden" />
      </span>
    </div>

    <!-- The source, decorative: the settings are the controls, and this sentence says what it shows. -->
    <p data-preview-description class="sr-only">
      {{ description }}
    </p>
    <div
      ref="stage"
      data-preview-stage
      aria-hidden="true"
      inert
      class="relative aspect-[16/9] w-full overflow-hidden rounded-[14px] bg-surface-sunken [box-shadow:0_0_0_1px_rgba(74,43,58,.18),0_18px_30px_-18px_rgba(74,43,58,.45)]"
    >
      <LandingExampleFootage />
      <div
        class="absolute top-0 left-0 h-[1080px] w-[1920px] origin-top-left"
        :style="{ transform: `scale(${scale})` }"
      >
        <DialectPart
          dialect="broadcast"
          theme="light"
          :look="settings.look"
          v-bind="overlayMotion(drawn)"
          class="size-full font-body text-text"
        >
          <OverlaySettingsPreviewCard
            v-if="drawnWinnie"
            :key="chosen?.id ?? 'sample'"
            :winnie="drawnWinnie"
            :settings="drawn"
            :scale="scale"
          />
        </DialectPart>
      </div>
    </div>

    <p class="m-0 px-1 text-sm leading-normal font-semibold [text-wrap:pretty] text-text-muted max-sm:text-[13px]">
      {{ t("overlaySettings.preview.note") }}
    </p>
  </aside>
</template>
