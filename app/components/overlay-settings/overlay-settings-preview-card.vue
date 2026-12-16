<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { OverlaySettings } from "#shared/schemas/overlay-settings";
import type { PreviewWinnie } from "~/utils/overlay-settings/preview";
import { isWinnieComplete } from "#shared/utils/winnie-completion";
import { overlayPaging } from "~/utils/overlay-look/paging";
import { overlayShowsPlayers } from "~/utils/overlay-look/players";

// The Overlay inside the Overlay settings' preview (#688, spec #477 story 4): the real corner card, with the settings in
// hand, as `pages/s/[segment]/overlay.vue` draws it, its pages dealt and turned by them. It sits in the preview's
// 1920 × 1080 box, a `<DialectPart>` that speaks Broadcast in the light theme. It draws one snapshot, which it does not
// poll: no stamp plays, and the resting Complete shows when the Winnie is Complete, with its banner in Kawaii only (#720).

const props = defineProps<{
  /** The Winnie it shows, as the Overlay's snapshot carries it */
  winnie: PreviewWinnie;
  /** The settings in hand */
  settings: OverlaySettings;
  /** How much the 1920 × 1080 box is scaled on the page */
  scale: number;
}>();

// The card speaks the page's language here; on the Overlay it speaks its Owner's (#545), which is the same person's.
const { locale } = useI18n();
const language = computed(() => locale.value as Language);

const challenges = computed(() => props.winnie.challenges);
const { shown, rows, tallest, pages, page, turn, fill } = useOverlayPaging(
  challenges,
  () => overlayPaging(props.settings, {
    players: overlayShowsPlayers(props.winnie, props.settings),
  }),
);

// The Overlay's Look, which the preview's part holds (`DialectPart`, from the settings in hand).
const look = useLook();
const cardWinnie = computed(() => ({ ...props.winnie, challenges: shown.value }));
const complete = computed(() => isWinnieComplete(shown.value));
</script>

<template>
  <OverlayCard
    :winnie="cardWinnie"
    :language="language"
    :settings="settings"
    :rows="rows"
    :tallest="tallest"
    :pages="pages"
    :page="page"
    :turn="turn"
    :fill="fill"
    :complete="complete"
    :scale="scale"
  >
    <template #above>
      <OverlayCompleteBanner
        v-if="complete && look === 'kawaii'"
        :language="language"
        :won="shown.length"
        :total="shown.length"
      />
    </template>
  </OverlayCard>
</template>
