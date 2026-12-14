<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { OverlaySettings } from "#shared/schemas/overlay-settings";
import type { OverlayCardWinnie, OverlayRowChallenge } from "~/utils/overlay-card";
import type { PageFill } from "~/utils/overlay-paging";
import type { SharedGauntlet } from "~/utils/shared-view";
import { OVERLAY_SETTINGS_DEFAULTS } from "#shared/schemas/overlay-settings";
import { winnieState } from "#shared/utils/winnie-state";
import { GLOSS_BAND_WIDTH } from "~/utils/motion/loops";
import { overlayCompleteLine, overlayTimerState, wonCountText } from "~/utils/overlay-card";
import { overlayLook, overlayScale } from "~/utils/overlay-look";
import { overlayTeam } from "~/utils/overlay-look/players";
import { pageRowCount } from "~/utils/overlay-paging";
import { travelRows } from "~/utils/row-travel";

// The Overlay's corner card (#447, #184; the handoff's `overlay-card`, frames 18a, 18b and 18i, drawn on
// OverlayFrame.dc.html's corner, which wins over the reference CSS): 660px wide, bottom-right of the box it sits in (the
// page's, the size of the browser source) with the 48px safe margin, growing upward. Light only: the page sets the
// theme, the card reads no Preference. It holds the Winnie's name, the Total Timer, the "{won} / {n} won" pill and the rows of the page on show; with no Challenges, one
// muted "No Challenges yet" where the rows go (no frame: docs/design-deviations.md); with the Won ones hidden and all of them
// Won, no rows at all (frame 29e). No Owner name, no Winniebert
// unless the settings show him (#694), no controls, no hover. Presentational: the page hands it the Winnie and the page's rows.
//
// While the page has no data (`winnie` null) the card holds the skeleton of 18a, with a spinner and "Loading…" in the
// Total well, the offline chip in its header's `#chip` while the poll is Reconnecting for the first snapshot (spec #432
// "The poll"), and no live region: the Overlay announces nothing (spec #432). The card is the same element in both, so
// it enters once.
//
// B07: the card enters when it mounts (`m.cardEnter`), from the on-load pose of #169 (`data-pose="card-enter"`, the
// CSS in main.css), so the server's picture of it never shows at rest first. Under reduced motion the Overlay's surface
// plays B07's calm fade (`reducedIsCalm`, spec #432).
//
// Places kept for the tickets that build on the card: `#chip` beside the pill (the offline chip, #451), `#above` over
// the card (the Complete banner, #450) and `#over` on top of it (the WON! stamp, #449).
//
// Given up (spec #165, #723; frame 23e): the Total Timer's disc turns Mist with the flag and its digits Mist ink, and the
// header shows the Given up chip before the won-count pill, popping in as the offline chip does. Nothing else changes.
//
// Pages (#448, B04): the page hands the card the rows of the page on show, and `turn` counts up when the card is to flip
// to them. Then the rows on show flip out (`m.pageFlipOut`), the new page's rows take their place and flip in
// (`m.pageFlipIn`); under reduced motion the two crossfade. A page that changes without a turn (the page count changed)
// changes in place, as do rows that change while their page stays. The dots below the rows show for more than one page.
//
// A Won (#449, B05): `won` names the row under the WON! stamp, which the page puts in `#over`. When it is set the card
// hops and the row jellies with its fountain (`m.cardHop`, `m.won`'s Overlay variant); the page hands that row in the
// slot it had while open, and when `won` lets it go the rows travel to their new places (R17). The pill's count rolls
// when it grows. Under reduced motion nothing hops, jellies or travels.
//
// Overlay settings (#688, spec #477): `settings` are the Owner's, which the card applies through `overlayLook` (one
// module a group of the settings page, `~/utils/overlay-look`) as its frame's `data-*` attributes and custom properties.
// The placement and width set where the frame sits and how wide it is (#690, `overlay-look.css`): a corner, which it grows
// from, or the sidebar, which it runs the height of, never with its Owner's name.
// Its colours are the `--ov-*` names (`winnies-tokens.css`), which a palette sets on the frame; its plate is
// `--ov-plate` with its keyline, lip and rings, which the Background and the opacity set (#692, `overlay-look.css`).
// Its size is one factor,
// `--ov-scale`, the frame's `zoom`: every length grows together and the 48 px safe margin stays.
//
// Winniebert (#694, frame 29e): small in the header before the name while the settings show him
// (`overlay-winniebert.vue`), in the Winnie's Mood, Cheer under a WON! stamp, Party while Complete; still under Calm.
//
// What shows (#689, frame 29e): the name, the won-count pill and the Total Timer each leave the card when the settings
// turn them off, and leave no gap: a header with nothing in it is not drawn. The rows leave out their own parts
// (`overlay-row.vue`) and, without their Challenge Timers, sit 8px apart instead of 10. The skeleton stays as 18a.
//
// Players (#695, frame 29e): while the Winnie has Players on and the settings show them, each row on show gets its
// Players' chips or All under its game (`overlay-player-chips.vue`); a Won row none.
//
// Complete (#450, frames 18e and 18f): `complete` is the resting Complete, which the page sets once the Winnie is
// Complete and the last stamp has left. Then the card wears the gold keyline that breathes, four sparkles that twinkle
// and the gloss sweep (C04), and the pill turns Butter with the trophy; the Total Timer shows its trophy by the Winnie's
// state. The banner is the page's, in `#above`. `entrance` turns true when the page's paging begins the Complete entrance
// (C03): the card jellies, the banner drops, the keyline rings in, the Total's digits wave, two cannons fire from the
// card's top corners and confetti rains over the whole source from the surface's particle layer. Under reduced motion
// the Overlay's calm Complete shows: the banner fades in, the keyline stands, and there are no sparkles, no sweep and no
// particles.
//
// Motion (#693, Part 9): the Owner's Full or Calm, and the confetti, are the surface's (`overlayMotion` on the element
// that holds it), which the engine and the token file read. Under Calm the rows do not tick, the pages fade, the stamp
// fades in upright and the card does not hop; the Complete entrance fades in (the banner and the keyline, with no jelly,
// wave or morph), its keyline then stands, and there are no sparkles (`overlay-look.css`), no sweep and no particles.
// With the confetti off the motion is Full and no particle flies.
//
// A Gauntlet (spec #698, #737; frame 25i) gets its line under the header, the chip, the Run and the Lives
// (`OverlayGauntletLine`), whatever the Overlay settings say. Its rows, which the page hands in as they stand in the Run,
// always show their Losses, and Per Challenge each Open row its own Lives.
//
// Minimal (spec #653, #720; frame 26j, 04-motion-and-sound.md Part 15): the card's Look is the one in force
// (`useLook()`: the Overlay's own, from its settings; the preview's part's). A 2px keyline and no lip, flat rows with a
// 1px line (`overlay-look.css`, "Minimal"), no glow, sparkles or sweep. The page leaves out the stamp and the banner, and
// the settings in its Look have no Faces, Winniebert or confetti. A Won row wears a 3px green ring while the stamp's time
// runs, with no hop and no jelly. Complete: the pill reads "Complete!" and a line under the header says so, which fades
// in and rises on the entrance, with nothing else. Pages: the rows on show fade out and the next ones rise 12px and fade
// in (`m.pageRiseOut`, `m.pageRiseIn`); Calm fades.

const props = withDefaults(defineProps<{
  /** The Winnie, or null while the page has none yet: the skeleton shows */
  winnie: OverlayCardWinnie | null;
  /**
   * The language its words are in (#545): its Owner's on the Overlay, whose OBS has no Preference, and the visitor's in
   * the Landing's Example run. Its rows take it from the card; the page hands it to what it puts in the slots.
   */
  language: Language;
  /** The rows of the page on show, in Workspace order */
  rows?: OverlayRowChallenge[];
  /** How many pages the rows run to */
  pages?: number;
  /** The page on show, from 0 */
  page?: number;
  /** How many flips to a page the card has played: a new value flips to `rows` */
  turn?: number;
  /** How the active dot fills over the page's 10 s; null shows it full */
  fill?: PageFill | null;
  /** The id of the Won row under the WON! stamp, or null */
  won?: string | null;
  /** The resting Complete: the Winnie is Complete and no stamp is on */
  complete?: boolean;
  /** The Complete entrance plays (C03): a new true value plays it */
  entrance?: boolean;
  /**
   * How much the box the card sits in is scaled, 1 on the Overlay itself. The Landing's example run draws the whole
   * 1920 × 1080 source scaled down as one picture (#462): the rows' travel measures on screen and moves in the box.
   */
  scale?: number;
  /** The Owner's Overlay settings (#688); today's look by default */
  settings?: OverlaySettings;
  /** The rows of the fullest page, which the list is as tall as with more than one page; by today's pages of 5 if not given */
  tallest?: number;
  /** A Gauntlet's line and its rows' Lives (#737); null for a Standard Winnie */
  gauntlet?: SharedGauntlet | null;
}>(), {
  gauntlet: null,
  scale: 1,
  settings: () => OVERLAY_SETTINGS_DEFAULTS,
  tallest: undefined,
  won: null,
  complete: false,
  entrance: false,
  rows: () => [],
  pages: 1,
  page: 0,
  turn: 0,
  fill: null,
});

defineSlots<{
  /** Beside the won-count pill, or its skeleton block: the offline chip (#451) */
  chip?: () => unknown;
  /** Above the card: the Complete banner (#450) */
  above?: () => unknown;
  /** Over the card: the WON! stamp (#449) */
  over?: () => unknown;
}>();

const vLoop = useLoopDirective();
const m = useWinniesMotion();
const look = useLook();
const minimal = computed(() => look.value === "minimal");
const card = useTemplateRef<HTMLElement>("card");
const t = useTranslateIn(() => props.language);

/**
 * The four sparkles of the resting Complete (C04), the prototype's corner `sparkles`: left or right, top and loop delay.
 * The right-hand ones keep their place to the card's right edge at every width (#690): the prototype's 620 and 630 px
 * from the left of its 660 px card.
 */
const SPARKLES = [
  { left: "-24px", top: "-26px", delay: 0 },
  { right: "2px", top: "-30px", delay: 500 },
  { left: "-30px", top: "60%", delay: 900 },
  { right: "-8px", top: "72%", delay: 1300 },
];

/** The skeleton rows' bar widths, the prototype's `skel`. */
const SKELETON_ROWS = ["46%", "38%", "52%", "30%", "42%"];

const state = computed(() => winnieState(props.winnie ?? {
  totalAccumulatedSeconds: 0,
  totalRunningSince: null,
  givenUpAt: null,
  challenges: [],
}));
const totalTimer = computed(() => ({
  accumulatedSeconds: props.winnie?.totalAccumulatedSeconds ?? 0,
  runningSince: props.winnie?.totalRunningSince ?? null,
}));
/** The card's look by the Owner's settings: its frame's attributes and custom properties. */
const frameLook = computed(() => overlayLook(props.settings));
/** The frame's zoom: the rows' travel measures on screen and moves inside it. */
const zoom = computed(() => overlayScale(props.settings));
const won = computed(() => props.winnie?.challenges.filter(c => c.status === "won").length ?? 0);
const total = computed(() => props.winnie?.challenges.length ?? 0);
/**
 * One height on every page (#504): with more than one page the list is as tall as the fullest page's rows, and a page
 * with fewer keeps the free room below its rows, above the dots. One page hugs its rows.
 */
const listHeight = computed(() => {
  if (props.pages <= 1)
    return undefined;
  const rows = props.tallest ?? pageRowCount(total.value);
  return props.settings.showTimers
    ? `calc(${rows} * var(--overlay-row-h) + ${rows - 1} * var(--spacing) * 2.5)`
    : `${rows * 58 + (rows - 1) * 8}px`;
});

onMounted(() => {
  m.cardEnter(card.value);
});

/** What the card shows of the pages: the props, held back while the rows on show flip out. */
const shown = shallowRef({ rows: props.rows, page: props.page, fill: props.fill });
/** The rows' Players (#695): each row on show that has chips or All, by its id. */
const team = computed(() => overlayTeam(props.winnie, shown.value.rows, props.settings));
let flipping = false;
/**
 * The rows on show, as the flip finds them.
 * @returns their elements, in order
 */
function rowEls() {
  return [
    ...(card.value?.querySelectorAll<HTMLElement>("[data-row]") ?? []),
  ];
}

watch(() => [
  props.rows,
  props.page,
  props.fill,
  props.turn,
] as const, async ([rows, page, fill, turn], [, , , oldTurn]) => {
  if (turn === oldTurn) {
    if (!flipping)
      shown.value = { rows, page, fill };
    return;
  }
  if (flipping)
    return;
  flipping = true;
  const turnPage = minimal.value
    ? { out: m.pageRiseOut, in: m.pageRiseIn }
    : { out: m.pageFlipOut, in: m.pageFlipIn };
  await turnPage.out(rowEls());
  // The props as they stand now: a poll may have answered during the flip.
  shown.value = { rows: props.rows, page: props.page, fill: props.fill };
  await nextTick();
  turnPage.in(rowEls());
  flipping = false;
});

// B05 (#449): the stamp lands on a row, and lets it go.
const wonPill = useTemplateRef<HTMLElement>("wonPill");
const rowEl = (id: string) => card.value?.querySelector<HTMLElement>(`[data-row="${id}"]`) ?? null;

watch(() => props.won, (id) => {
  // Minimal's Won is the row's ring alone (`justWon`): nothing hops or jellies.
  if (!id || minimal.value)
    return;
  const row = rowEl(id);
  m.cardHop(card.value);
  m.won(row, row?.querySelector<HTMLElement>("[data-face]") ?? null, true);
}, { flush: "post" });

// A pre-flush watcher, so the rows' places are read before the let-go row has left its slot.
watch(() => props.won, async (_id, held) => {
  if (!held || flipping)
    return;
  const prev = m.capture(rowEls().map(el => [el.dataset.row!, el]));
  await nextTick();
  travelRows(m, prev, rowEls().map(el => [el.dataset.row!, el]), [
    {
      id: held,
      game: "",
      from: "open",
      to: "won",
    },
  ], props.scale * zoom.value);
});

// C03 (#450; OverlayFrame.dc.html's `celebrate()`): after the render that shows the resting Complete and its banner.
const frame = useTemplateRef<HTMLElement>("frame");
const glow = useTemplateRef<HTMLElement>("glow");
watch(() => props.entrance, (on) => {
  if (!on)
    return;
  // Minimal's Complete: the line under the header fades in and rises, and nothing else moves.
  if (minimal.value) {
    m.doneRise(frame.value?.querySelector<HTMLElement>("[data-complete-line]") ?? null);
    return;
  }
  const el = card.value;
  // Under Calm (#693) the entrance fades in: the banner and the keyline fade, and nothing jellies, waves or morphs.
  const calm = m.calm();
  if (!calm)
    m.jelly("cel", el);
  m.bannerDrop(frame.value?.querySelector<HTMLElement>("[data-complete-banner]") ?? null);
  m.ringIn(glow.value);
  if (!calm) {
    m.wave(el?.querySelectorAll<HTMLElement>("[data-digits] [data-pos]") ?? [], 1.4);
    m.morph(el?.querySelector<HTMLElement>("[data-disc]") ?? null);
  }
  m.burst("cel", el, {
    ox: 0,
    oy: 0,
    angle: -2.3,
    cone: 1.1,
    spread: 560,
    size: 30,
  });
  m.burst("cel", el, {
    ox: 1,
    oy: 0,
    angle: -0.85,
    cone: 1.1,
    spread: 560,
    size: 30,
  });
  m.rain("cel", { k: 1.5, size: 34 });
  m.cue("overlay.complete", "C03", m.T().D.land * 0.9);
}, { flush: "post" });

// The pill's count rolls when a Challenge is Won (18d); an un-win and the first data change it in place.
watch(() => [won.value, !!props.winnie] as const, ([now, loaded], [before, wasLoaded]) => {
  if (loaded && wasLoaded && now > before)
    m.roll(wonPill.value, 1);
}, { flush: "post" });
</script>

<template>
  <div
    ref="frame"
    data-overlay-card
    :data-complete="complete || undefined"
    v-bind="frameLook.attrs"
    class="absolute w-(--overlay-card-w) [zoom:var(--ov-scale,1)]"
    :style="frameLook.style"
  >
    <slot name="above" />
    <div
      ref="card"
      data-pose="card-enter"
      data-ov-plate
      class="relative box-border flex flex-col gap-3.5 rounded-(--overlay-radius) bg-(--ov-plate) p-(--overlay-pad) text-(--ov-ink) [box-shadow:var(--ov-plate-shadow)]"
    >
      <template v-if="complete && !minimal">
        <!-- C04: the gold keyline breathes, four sparkles twinkle (none under reduced motion). -->
        <span
          ref="glow"
          data-complete-glow
          aria-hidden="true"
          class="pointer-events-none absolute -inset-4 rounded-[60px]"
        >
          <span
            v-loop="'glow'"
            class="absolute inset-0 rounded-[inherit] [box-shadow:0_0_0_5px_var(--color-highlight-gold),0_0_44px_12px_var(--color-highlight-gold)]"
          />
        </span>
        <span
          v-for="sparkle in SPARKLES"
          :key="sparkle.delay"
          v-loop="{ name: 'twinkle', delay: sparkle.delay }"
          data-sparkle
          aria-hidden="true"
          class="pointer-events-none absolute z-2 size-[38px] bg-highlight-gold [clip-path:polygon(50%_0,62%_38%,100%_50%,62%_62%,50%_100%,38%_62%,0_50%,38%_38%)] motion-reduce:hidden reduced:hidden"
          :style="{ left: sparkle.left, right: sparkle.right, top: sparkle.top }"
        />
        <!-- The gloss sweep (A05), off under reduced motion. -->
        <span
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] motion-reduce:hidden reduced:hidden"
        >
          <span
            v-loop="{ name: 'shimmer', delay: 3000 }"
            class="absolute -top-[10%] -bottom-[10%] left-0"
            :style="{ width: `${GLOSS_BAND_WIDTH.complete}%` }"
            style="background: linear-gradient(100deg, transparent, rgba(255, 255, 255, .75), transparent); transform: translateX(-150%) skewX(-18deg)"
          />
        </span>
      </template>
      <template v-if="!winnie">
        <div class="flex h-10 items-center gap-3.5 pr-1 pl-2">
          <WinnieSkeletonBlock aria-hidden="true" class="h-[26px] w-[300px] rounded-[13px]" />
          <span class="flex-1" />
          <slot name="chip" />
          <WinnieSkeletonBlock aria-hidden="true" class="h-[42px] w-[150px] rounded-[21px]" />
        </div>
        <div
          class="flex h-(--timer-overlay-h) items-center justify-center gap-4 rounded-[48px] bg-(--ov-well) font-display text-[36px]/[1.4] [font-weight:var(--font-weight-display)] shadow-well"
        >
          <UiIcon
            v-loop="'spin'"
            name="progress_activity"
            style="font-size: 44px"
          />{{ t("overlay.loading") }}
        </div>
        <div
          aria-hidden="true"
          class="flex flex-col gap-2.5"
        >
          <div
            v-for="width in SKELETON_ROWS"
            :key="width"
            class="box-border flex h-(--overlay-row-h) items-center gap-3.5 rounded-[33px] bg-(--ov-row) pr-[18px] pl-[9px] [box-shadow:0_4px_0_-1px_var(--ov-row-lip),inset_0_0_0_2px_var(--ov-border)] minimal:rounded-[12px] minimal:[box-shadow:inset_0_0_0_1px_var(--ov-border)]"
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
        <!-- Empty (every part off, no chip) it is not drawn, so it leaves no gap. -->
        <div
          data-head
          class="flex items-center justify-end gap-3.5 pr-1 pl-2 empty:hidden"
        >
          <!-- Winniebert (#694, frame 29e): first in the header, and at its start also without the name. -->
          <template v-if="settings.showWinniebert">
            <OverlayWinniebert
              :winnie="winnie"
              :won="props.won"
            />
            <span
              v-if="!settings.showName"
              class="flex-1"
            />
          </template>
          <h1
            v-if="settings.showName"
            class="line-clamp-2 min-w-0 flex-1 font-display text-(length:--overlay-title-size)/[1.38] [font-weight:var(--font-weight-display)] wrap-anywhere"
          >
            {{ winnie.name }}
          </h1>
          <OverlayGivenUpChip
            v-if="state === 'given-up'"
            :language="language"
          />
          <slot name="chip" />
          <span
            v-if="settings.showProgress"
            data-won-pill
            class="flex h-11 flex-none items-center gap-2 rounded-[22px] pr-[18px] pl-2.5 font-display text-[22px]/[1.4] [font-weight:var(--font-weight-display)] whitespace-nowrap minimal:rounded-[10px]"
            :class="complete
              ? 'bg-complete text-on-accent [box-shadow:0_4px_0_-1px_var(--color-complete-lip)] minimal:[box-shadow:inset_0_0_0_1px_var(--color-complete-lip)]'
              : 'bg-(--ov-prog) text-(--ov-prog-ink) [box-shadow:0_4px_0_-1px_var(--ov-prog-lip)] minimal:shadow-none'"
          >
            <UiIcon
              :name="complete ? 'emoji_events' : 'check_circle'"
              fill
              style="font-size: 28px"
            /><span
              ref="wonPill"
              class="inline-block"
            >{{ complete && minimal ? t("overlay.complete.title") : wonCountText(t, won, total) }}</span>
          </span>
        </div>

        <!-- Minimal's Complete (frame 26j, the kit's `ov-done`): the banner's line under the header, in place of it. -->
        <p
          v-if="complete && minimal"
          data-complete-line
          class="m-0 flex items-center gap-2.5 rounded-[12px] bg-complete-surface px-3.5 py-2.5 font-display text-[20px]/[1.3] [font-weight:var(--font-weight-display)] text-(--ov-ink) [box-shadow:inset_0_0_0_1px_var(--color-complete-lip)]"
        >
          <UiIcon
            name="emoji_events"
            fill
            style="font-size: 24px"
          />{{ overlayCompleteLine(t, won, total) }}
        </p>

        <!-- A Gauntlet's line (#737, frame 25i): not one of the settings' switches. -->
        <OverlayGauntletLine
          v-if="gauntlet"
          :line="gauntlet.line"
          :language="language"
        />

        <UiTotalTimer
          v-if="settings.showTotal"
          variant="overlay"
          :timer="totalTimer"
          :state="overlayTimerState(state)"
          :label="t('overlay.totalTimer')"
        />

        <div
          v-if="shown.rows.length"
          role="list"
          :aria-label="t('overlay.challenges')"
          data-rows
          class="flex flex-col [perspective:900px]"
          :class="settings.showTimers ? 'gap-2.5' : 'gap-2'"
          :style="{ minHeight: listHeight }"
        >
          <OverlayRow
            v-for="row in shown.rows"
            :key="row.id"
            :challenge="row"
            :winnie-state="state"
            :language="language"
            :track-losses="(winnie.trackLosses ?? false) || !!gauntlet"
            :lives="row.status === 'won' ? undefined : gauntlet?.rowLives(row.id)"
            :settings="settings"
            :team="team.get(row.id) ?? null"
            :just-won="minimal && props.won === row.id"
          />
        </div>
        <p
          v-else-if="!total"
          data-empty
          class="flex h-(--overlay-row-h) items-center justify-center font-display text-[22px] [font-weight:var(--font-weight-display)] text-text-muted"
        >
          {{ t("overlay.noChallenges") }}
        </p>

        <OverlayPageDots
          v-if="pages > 1"
          :pages="pages"
          :page="Math.min(shown.page, pages - 1)"
          :fill="shown.fill"
        />
      </template>
    </div>
    <slot name="over" />
  </div>
</template>
