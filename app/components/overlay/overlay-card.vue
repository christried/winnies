<script setup lang="ts">
import type { StateWinnie } from "#shared/utils/winnie-state";
import type { OverlayRowChallenge } from "./overlay-row.vue";
import { winnieState } from "#shared/utils/winnie-state";
import { overlayTimerState, wonCountText } from "~/utils/overlay-card";

// The Overlay's corner card (#447, #184; the handoff's `overlay-card`, frames 18a, 18b and 18i, drawn on
// OverlayFrame.dc.html's corner, which wins over the reference CSS): 660px wide, bottom-right of the box it sits in (the
// page's, the size of the browser source) with the 48px safe margin, growing upward. Light only: the page sets the theme, the card reads no Preference. It holds the
// Winnie's name, the Total Timer, the "{won} / {n} won" pill and the rows of the page on show; with no Challenges, one
// muted "No Challenges yet" where the rows go (no frame: docs/design-deviations.md). No Owner name, no Winniebert, no
// controls, no hover. Presentational: the page hands it the Winnie and the page's rows.
//
// While the page has no data (`winnie` null) the card holds the skeleton of 18a, with a spinner and "Loading…" in the
// Total well. The card is the same element in both, so it enters once.
//
// B07: the card enters when it mounts (`m.cardEnter`), from the on-load pose of #169 (`data-pose="card-enter"`, the
// CSS in main.css), so the server's picture of it never shows at rest first. Under reduced motion the Overlay's surface
// plays B07's calm fade (`reducedIsCalm`, spec #432).
//
// Places kept for the tickets that build on the card: `#chip` beside the pill (the offline chip, #451), `#above` over
// the card (the Complete banner, #450) and `#over` on top of it (the WON! stamp, #449). The page dots below the rows are
// today's rotation, which #448 replaces.

/** What the card reads of the share payload's Winnie. */
export interface OverlayCardWinnie extends StateWinnie {
  /** The Winnie's name, up to two lines */
  name: string;
}

const props = withDefaults(defineProps<{
  /** The Winnie, or null while the page has none yet: the skeleton shows */
  winnie: OverlayCardWinnie | null;
  /** The rows of the page on show, in Workspace order */
  rows?: OverlayRowChallenge[];
  /** How many pages the rows run to */
  pages?: number;
  /** The page on show, from 0 */
  page?: number;
}>(), {
  rows: () => [],
  pages: 1,
  page: 0,
});

defineSlots<{
  /** Beside the won-count pill: the offline chip (#451) */
  chip?: () => unknown;
  /** Above the card: the Complete banner (#450) */
  above?: () => unknown;
  /** Over the card: the WON! stamp (#449) */
  over?: () => unknown;
}>();

const vLoop = useLoopDirective();
const m = useWinniesMotion();
const card = useTemplateRef<HTMLElement>("card");

/** The skeleton rows' bar widths, the prototype's `skel`. */
const SKELETON_ROWS = ["46%", "38%", "52%", "30%", "42%"];

const state = computed(() => winnieState(props.winnie ?? { totalAccumulatedSeconds: 0, totalRunningSince: null, challenges: [] }));
const totalTimer = computed(() => ({
  accumulatedSeconds: props.winnie?.totalAccumulatedSeconds ?? 0,
  runningSince: props.winnie?.totalRunningSince ?? null,
}));
const won = computed(() => props.winnie?.challenges.filter(c => c.status === "won").length ?? 0);
const total = computed(() => props.winnie?.challenges.length ?? 0);

onMounted(() => {
  m.cardEnter(card.value);
});
</script>

<template>
  <div
    data-overlay-card
    class="absolute right-(--overlay-safe) bottom-(--overlay-safe) w-(--overlay-card-w)"
  >
    <slot name="above" />
    <div
      ref="card"
      data-pose="card-enter"
      class="relative box-border flex flex-col gap-3.5 rounded-(--overlay-radius) bg-(--overlay-card) p-(--overlay-pad) text-text [box-shadow:var(--overlay-shadow)]"
    >
      <template v-if="!winnie">
        <div
          aria-hidden="true"
          class="flex h-10 items-center gap-3.5 pr-1 pl-2"
        >
          <WinnieSkeletonBlock class="h-[26px] w-[300px] rounded-[13px]" />
          <span class="flex-1" />
          <WinnieSkeletonBlock class="h-[42px] w-[150px] rounded-[21px]" />
        </div>
        <div
          role="status"
          aria-busy="true"
          class="flex h-(--timer-overlay-h) items-center justify-center gap-4 rounded-[48px] bg-surface-sunken font-display text-[36px]/[1.4] [font-weight:var(--font-weight-display)] shadow-well"
        >
          <UiIcon
            v-loop="'spin'"
            name="progress_activity"
            style="font-size: 44px"
          />Loading…
        </div>
        <div
          aria-hidden="true"
          class="flex flex-col gap-2.5"
        >
          <div
            v-for="width in SKELETON_ROWS"
            :key="width"
            class="box-border flex h-(--overlay-row-h) items-center gap-3.5 rounded-[33px] bg-surface-raised pr-[18px] pl-[9px] [box-shadow:0_4px_0_-1px_var(--color-lip),inset_0_0_0_2px_var(--color-border)]"
          >
            <WinnieSkeletonBlock class="size-12 flex-none rounded-round" />
            <WinnieSkeletonBlock
              class="h-6 rounded-xl"
              :style="{ width }"
            />
            <span class="flex-1" />
            <WinnieSkeletonBlock class="h-[26px] w-[104px] rounded-[13px]" />
          </div>
        </div>
      </template>

      <template v-else>
        <div class="flex items-center gap-3.5 pr-1 pl-2">
          <h1 class="line-clamp-2 min-w-0 flex-1 font-display text-(length:--overlay-title-size)/[1.38] [font-weight:var(--font-weight-display)] wrap-anywhere">
            {{ winnie.name }}
          </h1>
          <slot name="chip" />
          <span
            data-won-pill
            class="flex h-11 flex-none items-center gap-2 rounded-[22px] bg-won pr-[18px] pl-2.5 font-display text-[22px]/[1.4] [font-weight:var(--font-weight-display)] whitespace-nowrap text-on-accent [box-shadow:0_4px_0_-1px_var(--color-won-lip)]"
          >
            <UiIcon
              name="check_circle"
              fill
              style="font-size: 28px"
            />{{ wonCountText(won, total) }}
          </span>
        </div>

        <UiTotalTimer
          variant="overlay"
          :timer="totalTimer"
          :state="overlayTimerState(state)"
        />

        <div
          v-if="rows.length"
          role="list"
          aria-label="Challenges"
          class="flex flex-col gap-2.5 [perspective:900px]"
        >
          <OverlayRow
            v-for="row in rows"
            :key="row.id"
            :challenge="row"
            :winnie-state="state"
          />
        </div>
        <p
          v-else
          data-empty
          class="flex h-(--overlay-row-h) items-center justify-center font-display text-[22px] [font-weight:var(--font-weight-display)] text-text-muted"
        >
          No Challenges yet
        </p>

        <!-- Today's rotation until #448: a dot per page, the one on show wide and filled. -->
        <div
          v-if="pages > 1"
          data-page-dots
          aria-hidden="true"
          class="flex h-5 items-center justify-center gap-2.5"
        >
          <span
            v-for="index in pages"
            :key="index"
            class="h-3.5 rounded-[7px]"
            :class="index - 1 === page ? 'w-12 bg-text' : 'w-3.5 bg-control-lip'"
          />
        </div>
      </template>
    </div>
    <slot name="over" />
  </div>
</template>
