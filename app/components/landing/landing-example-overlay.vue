<script setup lang="ts">
import type { ComponentPublicInstance } from "vue";
import type { Language } from "#shared/constants";
import type { OverlaySettings } from "#shared/schemas/overlay-settings";
import type { ExampleRunState } from "~/utils/example-run";
import { OVERLAY_SETTINGS_DEFAULTS } from "#shared/schemas/overlay-settings";
import { isWinnieComplete } from "#shared/utils/winnie-completion";
import { exampleOverlayCard } from "~/utils/example-run";
import { compareSnapshots } from "~/utils/snapshot-comparison";

// The example run's Overlay part (#462, frame 19a's `data-ovworld`): a 1920 × 1080 browser source with the Overlay's own
// corner card, its WON! stamp and its Complete banner, as
// `pages/s/[segment]/overlay.vue` lays them out. That page gets its snapshots from the poll; this part gets the
// example's state, and compares each new one with the one before exactly as the page does, so a Won gets its stamp and
// the first Complete its entrance. It fills the box it is put in, a `<DialectPart>` of 1920 × 1080 that speaks Broadcast
// in the light theme and is drawn scaled as one picture. It has no link field (#191). Its background is transparent, as
// the Overlay's is: the game footage behind it is the example run's (#531, #577).
const props = defineProps<{
  /** The example's state */
  state: ExampleRunState;
  /** How much the 1920 × 1080 box is scaled on the page */
  scale: number;
}>();

// The Overlay's card speaks the visitor's language here, the page's, where on the Overlay it speaks its Owner's (#545).
/**
 * The example's Overlay as the Landing has always shown it, not a new Streamer's defaults (spec #807, #826): Faces,
 * Losses and Players on, no Variants, no Pinned marker and no Winniebert. Its card sits at the bottom right
 * (`data-example-corner`, `overlay-look.css`), clear of the stage's LIVE pill.
 */
const EXAMPLE_SETTINGS: OverlaySettings = {
  ...OVERLAY_SETTINGS_DEFAULTS,
  showConditions: false,
  showLosses: true,
  showFaces: true,
  showPinned: false,
  showPlayers: true,
  showWinniebert: false,
};

const { locale } = useI18n();
const language = computed(() => locale.value as Language);

const winnie = computed(() => exampleOverlayCard(props.state));
const challenges = computed(() => winnie.value.challenges);

const { shown, rows, pages, page, turn, fill, stamp, entrance, won } = useOverlayPaging(challenges);

// A pre-flush watcher, as on the Overlay's page: the queue holds a Won row in its slot before the state renders.
watch(winnie, (now, before) => {
  const comparison = compareSnapshots(before, now);
  won(comparison.wons, comparison.firstCompletion);
});

const cardWinnie = computed(() => ({ ...winnie.value, challenges: shown.value }));
const complete = computed(() => !stamp.value && isWinnieComplete(shown.value));
const wonCount = computed(() => shown.value.filter(challenge => challenge.status === "won").length);
const stampGame = computed(() => challenges.value.find(challenge => challenge.id === stamp.value?.id)?.game ?? "");

const m = useWinniesMotion();
const card = useTemplateRef<ComponentPublicInstance>("card");

defineExpose({
  /** S06's part on the Overlay: the card's rows flip in (`pageFlipIn`), as the prototype's `reset` plays them. */
  enter: () => {
    m.pageFlipIn((card.value?.$el as HTMLElement | undefined)?.querySelectorAll<HTMLElement>("[data-row]") ?? []);
  },
});
</script>

<template>
  <OverlayCard
    ref="card"
    :winnie="cardWinnie"
    :language="language"
    :rows="rows"
    :pages="pages"
    :page="page"
    :turn="turn"
    :fill="fill"
    :won="stamp?.id ?? null"
    :complete="complete"
    :entrance="entrance"
    :scale="scale"
    :settings="EXAMPLE_SETTINGS"
    data-example-corner
  >
    <template #above>
      <OverlayCompleteBanner
        v-if="complete"
        :language="language"
        :won="wonCount"
        :total="shown.length"
      />
    </template>
    <template #over>
      <OverlayWonStamp
        v-if="stamp"
        :key="stamp.id"
        :language="language"
        :game="stampGame"
        :leaving="stamp.leaving"
      />
    </template>
  </OverlayCard>
</template>
