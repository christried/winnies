<script setup lang="ts">
import type { ComponentPublicInstance } from "vue";
import type { Language, Look, ThemePreference } from "~~/shared/constants";
import type SharedComplete from "~/components/shared/shared-complete.vue";
import type SharedSummary from "~/components/shared/shared-summary.vue";
import type { SharedWinnie } from "~/utils/shared-view";
import type { ResolvedTheme } from "~/utils/theme-switch";
import { winniebertMood } from "#shared/utils/mood";
import { sortChallenges } from "#shared/utils/sort-challenge";
import { GIVE_UP_LEAD } from "~/utils/give-up-moment";
import { isPhoneWidth } from "~/utils/phone-width";
import { resetBannerWords, resetLine, sharedResetPhase } from "~/utils/shared-reset";
import { sharedGauntlet, sharedSummary, sharedTeam, sharedWinners } from "~/utils/shared-view";

// The Shared View of a Winnie (#435, frame 17b; SharedView.dc.html), in the Broadcast Dialect: the header with the
// wordmark, "View only" and R3a's theme popover (#171, #397; `SharedHeader`, which Gone shares); the summary; the
// list's heading, alone (#572); and a read-only row per Challenge in the Workspace's order (`sortChallenges`). No Owner
// name (#184) and no control on any row. Winniebert sits in the summary (#537) in the Mood the shared rule reads off the
// snapshot on the surface clock (`winniebertMood`), so he shows what the Owner's Winnie card shows and follows each new
// snapshot. Presentational: the snapshot and the Preference in, the theme popover's picks out, so the
// full-screen component test renders it without the Nuxt app. The page (`pages/s/[segment]/index.vue`) is its container.
//
// Complete's card shows under the summary while the snapshot is Complete (#440, frame 17i), and `celebrate()` plays the
// first Complete (C05). With Players on (spec #481, #685; frame 30g) the legend of the team follows, and each row shows
// its chips or All, a Won row its Winners, faded (#799, #855, `sharedWinners`). A Winnie with no Challenges shows `SharedEmpty` where the rows go (#436, frame 17h); it is not
// Complete, as `winnieState` reads it. What later tickets of spec #432 add has its place here: the Reconnecting banner over the header
// (`banner`, #441), the change highlight on a row (`highlight`, #438, #439) and the freshness line (`footer`, #437).
//
// On a phone (17b-phone; #672) the rows stand 16px apart, but 26px while a change highlight's chip
// shows (17c-phone), so the chip on a row's top edge never touches the row above. The page's parts keep their 24px, where
// the frame has 16px: the header's and the summary's shadows end inside the gap below them (#498). The first Complete's rain is 28
// particles there (C05 on a phone), Broadcast's particle count once, where a desktop rains it twice.
//
// A Gauntlet (spec #698, #737; frame 25h) shows the Workspace card's chip, Run chip and Lives and the "This Run" well in
// the summary, and its rows the Run's numbers with their totals. The Run chip asks the page to open Runs, read-only
// (`runs`). For about 20 seconds after a Reset its banner shows under the summary (`SharedResetBanner`), dropping in
// and folding away (`resetBannerIn`, `resetBannerOut`); then its line stays in the summary until the next Run is played
// (`sharedResetPhase` on the surface clock). A Standard Winnie shows none of it.
//
// The Briefing (#766, spec #763; frame 31d) is a card directly under the summary, below a Reset's banner while it shows,
// and above the Challenges, open while the Winnie is Not started and folded once it has started, unless the Viewer
// opened or folded it (`useBriefingFold`). Without a Briefing there is no card. A changed or new one gets the change
// highlight with "Briefing updated", and `shared.update`'s cue. A removed one leaves with the list's exit (R14,
// `m.exitRow`) and the parts below it move up with the reorder motion (FLIP, `m.flip`); under reduced motion it goes at
// once (04-motion-and-sound.md Part 13).
const props = defineProps<{
  /** The snapshot's Winnie */
  winnie: SharedWinnie;
  /** The Share Link that Copy link in the header copies; without it the header has no Copy link */
  shareUrl?: string;
  /** The theme preference in force */
  themePreference: ThemePreference;
  /** What the system prefers, the theme System resolves to */
  systemTheme: ResolvedTheme;
  /** The Preference's Reduce motion, without the device's */
  reduceMotion: boolean;
  /** The device asks for reduced motion: the switch then shows on and locked */
  deviceReducesMotion: boolean;
  /** The language the page speaks */
  language: Language;
  /** The Look chosen in the Preference */
  look?: Look;
  /** The content is desaturated while Reconnecting (B02, #441) */
  muted?: boolean;
  /** The page offers Play this myself! (#489): the header shows its button while the Winnie has Challenges */
  playable?: boolean;
}>();

const emit = defineEmits<{
  /** A theme was chosen, inside the theme reveal */
  theme: [preference: ThemePreference];
  /** Reduce motion was flipped */
  motion: [reduceMotion: boolean];
  /** A language was chosen */
  language: [language: Language];
  /** A Look was chosen */
  look: [look: Look];
  /** Copy link: the clipboard refused */
  copyRefused: [];
  /** "Play this myself!" was pressed */
  play: [];
  /** A Gauntlet's Run chip was pressed: Runs opens, read-only (#737) */
  runs: [];
}>();

defineSlots<{
  /** The Reconnecting and Back live banner, over the header */
  banner?: () => unknown;
  /** What shows in place of the rows when the Winnie has no Challenges; by default "Nothing to watch yet" (#436) */
  empty?: () => unknown;
  /** A row's change highlight, laid over the row of that Challenge; by default the ring and chip of B01 (#438) */
  highlight?: (props: {
    /** The Challenge's id */
    id: string;
  }) => unknown;
  /** The freshness line, under the list */
  footer?: () => unknown;
}>();

const summary = computed(() => sharedSummary(props.winnie));
// Who plays what (spec #481, #685): null while Players is off or the team is nobody, and the page is as without Players.
const team = computed(() => sharedTeam(props.winnie));
// All's disc: the team's colours, in the order added (#798)
const teamColours = computed(() => team.value?.players.map(p => p.colour) ?? []);
const clock = useSurfaceClock();
const mood = computed(() => winniebertMood(props.winnie, clock.now.value));
const challenges = computed(() => sortChallenges(props.winnie.challenges));
// A Gauntlet's line, Run and rows (spec #698, #737); null for a Standard Winnie
const gauntlet = computed(() => sharedGauntlet(props.winnie));
const { t } = useI18n();
// The Reset's banner, then its line, by the surface clock
const resetPhase = computed(() => gauntlet.value && sharedResetPhase(gauntlet.value.reset, clock.now.value));
const lastReset = computed(() => gauntlet.value?.reset.lastReset ?? null);
const bannerWords = computed(() => lastReset.value && resetBannerWords(lastReset.value, t));
const shownResetLine = computed(() => resetPhase.value?.phase === "line" && lastReset.value
  ? resetLine(lastReset.value, clock.now.value, t)
  : undefined);
const bannerMotion = useMotionTransition({
  enter: (m, el) => m.resetBannerIn(el),
  leave: (m, el) => m.resetBannerOut(el),
});
// The change highlight and the rows' travel when a new snapshot comes in (B01, #438).
const root = useTemplateRef<HTMLElement>("root");
const { highlights, chipOf, faded, summary: summaryHighlight, summaryChip, summaryFaded, briefing: briefingHighlight, briefingFaded } = useSharedChanges({
  winnie: () => props.winnie,
  root: () => root.value,
});

const briefing = useBriefingFold(() => summary.value.state);

// B02 desaturates the summary and the list while Reconnecting, B03 gives them their colour back (#441).
const m = useWinniesMotion();
const content = useTemplateRef<HTMLElement>("content");
onMounted(() => {
  if (props.muted)
    m.mute(content.value, true);
});
watch(() => props.muted, muted => m.mute(content.value, muted), { flush: "post" });

// The Briefing the card shows: a removed one's text stays while the card leaves.
const briefingText = ref(props.winnie.briefing);
const briefingCard = useTemplateRef<ComponentPublicInstance>("briefingCard");
let leaves = 0;
let leaving = false;
watch(() => props.winnie.briefing, async (text) => {
  const id = ++leaves;
  const card = briefingCard.value?.$el as HTMLElement | undefined;
  if (text || !briefingText.value) {
    // A Briefing back while its card leaves: the card stays, its exit undone.
    if (leaving)
      card?.getAnimations().forEach(a => a.cancel());
    leaving = false;
    briefingText.value = text;
    return;
  }
  leaving = true;
  await m.exitRow(card);
  if (id !== leaves)
    return;
  leaving = false;
  // The parts below the card: what moves up into its place.
  const below = (): [string, HTMLElement][] => [
    ...content.value?.children ?? [],
  ]
    .filter(el => el instanceof HTMLElement && !el.hasAttribute("data-briefing"))
    .map((el, i) => [
      String(i),
      el as HTMLElement,
    ]);
  const before = m.capture(below());
  briefingText.value = null;
  await nextTick();
  m.flip(before, below());
});

const total = computed(() => ({
  accumulatedSeconds: props.winnie.totalAccumulatedSeconds,
  runningSince: props.winnie.totalRunningSince,
}));

const summaryPart = useTemplateRef<InstanceType<typeof SharedSummary>>("summaryPart");
// The Look in force; `look` is the Preference's, which the cog shows (`SettingsController`).
const lookInForce = useLook();
// The rows' Faces, for the give-up moment; Minimal renders none, so its moment is the summary's pill alone.
const faces = provideGiveUpFaces();
const completePart = useTemplateRef<InstanceType<typeof SharedComplete>>("completePart");

/**
 * The first Complete of the Winnie, as a snapshot showed it (C05, #440; SharedView.dc.html's `celebrate()`): the
 * Complete card unfurls, the confetti rains from the surface's particle layer, and the summary shows its gold ring while
 * the Total Timer's digits wave. Called after the render that shows the card. Under reduced motion it creates nothing:
 * the resting Complete is what shows. In Minimal (04-motion-and-sound.md Part 15, spec #653) the `done` card fades in and
 * rises 8px, and that is all: no confetti, no ring and no wave.
 */
function celebrate() {
  if (lookInForce.value === "minimal") {
    m.doneRise(completePart.value?.el());
    return;
  }
  m.unfurl(completePart.value?.el());
  m.rain("cel", {
    k: isPhoneWidth()
      ? 0.5
      : 1,
  });
  summaryPart.value?.celebrate();
}

/**
 * The give-up moment, as a snapshot showed it (C07, spec #763): the summary's ring and chip "Given up" come first, and
 * 300 ms in, once the ring is full, the pill pops, Winniebert sighs and the Faces in view droop and turn Glum. Called
 * after the render that shows the Winnie Given up. Under reduced motion it creates nothing: Glum is what shows.
 */
function sigh() {
  playGiveUpInView(m, faces, GIVE_UP_LEAD.elsewhere, summaryPart.value);
}

defineExpose({
  /** Plays the first Complete (C05). */
  celebrate,
  /** Plays the give-up moment (C07). */
  sigh,
});
</script>

<template>
  <div ref="root" class="relative flex flex-col gap-6">
    <slot name="banner" />

    <SharedHeader
      :share-url="shareUrl"
      :theme-preference="themePreference"
      :system-theme="systemTheme"
      :reduce-motion="reduceMotion"
      :device-reduces-motion="deviceReducesMotion"
      :language="language"
      :look="look"
      :playable="playable && winnie.challenges.length > 0"
      @theme="emit('theme', $event)"
      @motion="emit('motion', $event)"
      @language="emit('language', $event)"
      @look="emit('look', $event)"
      @copy-refused="emit('copyRefused')"
      @play="emit('play')"
    />

    <main ref="content" class="relative flex flex-col gap-6 pb-3 max-sm:pb-0">
      <SharedSummary
        ref="summaryPart"
        data-entrance="rise"
        :name="winnie.name"
        :state="summary.state"
        :total="total"
        :won="summary.won"
        :challenge-count="summary.count"
        :mood="mood"
        :gauntlet="gauntlet?.line"
        :run="gauntlet?.run"
        :reset-line="shownResetLine"
        @runs="emit('runs')"
      >
        <!-- A give up or a pick up again (spec #165, #723): the summary's ring with "Given up" or "Paused". -->
        <template #highlight>
          <SharedHighlight
            v-if="summaryHighlight"
            :key="summaryHighlight.key"
            place="summary"
            :chip="summaryChip()"
            :icon="summaryHighlight.chip.kind === 'run' ? 'restart_alt' : undefined"
            @done="summaryFaded(summaryHighlight.key)"
          />
        </template>
      </SharedSummary>

      <!-- A Gauntlet's Reset (#737, frame 25h): the banner for its first 20 seconds. -->
      <Transition
        :css="false"
        @enter="bannerMotion.onEnter"
        @leave="bannerMotion.onLeave"
        @enter-cancelled="bannerMotion.onEnterCancelled"
        @leave-cancelled="bannerMotion.onLeaveCancelled"
      >
        <SharedResetBanner
          v-if="resetPhase?.phase === 'banner' && bannerWords"
          :words="bannerWords"
          :left="resetPhase.left"
        />
      </Transition>

      <UiBriefing
        v-if="briefingText"
        ref="briefingCard"
        data-entrance="rise"
        :text="briefingText"
        :open="briefing.open.value"
        @toggle="briefing.toggle()"
      >
        <template #highlight>
          <SharedHighlight
            v-if="briefingHighlight !== null"
            :key="briefingHighlight"
            place="card"
            icon="sync"
            sound
            :chip="$t('shared.highlight.briefing')"
            @done="briefingFaded(briefingHighlight)"
          />
        </template>
      </UiBriefing>

      <SharedComplete
        v-if="summary.state === 'complete'"
        ref="completePart"
        data-entrance="rise"
        :won="summary.won"
        :total="total"
      />

      <!-- The legend of the team (#685, frame 30g): only while Players is on and the team is somebody. -->
      <SharedLegend
        v-if="team"
        data-entrance="rise"
        :players="team.players"
      />

      <!-- The heading stacks above the list (`z-1`), so the topmost Pinned row's tape never covers it (#500). -->
      <div data-entrance="drop" class="relative z-2 px-4 pt-1 max-sm:px-1">
        <h2 class="m-0 font-display text-[23px]/[1.45] max-sm:text-[22px]/[1.3]">
          {{ $t("shared.list.heading") }}
        </h2>
      </div>

      <slot v-if="!challenges.length" name="empty">
        <SharedEmpty data-entrance="rise" />
      </slot>

      <ul
        v-else
        :aria-label="$t('shared.list.heading')"
        class="relative z-1 m-0 flex list-none flex-col gap-[26px] p-0"
        :class="Object.keys(highlights).length ? '' : 'max-sm:gap-4'"
      >
        <li
          v-for="challenge in challenges"
          :key="challenge.id"
          :data-row="challenge.id"
        >
          <!-- The row inside its list item, which is what travels, comes in (#729, the page's entrance). -->
          <SharedChallengeRow
            data-entrance="rise"
            :challenge="challenge"
            :winnie-state="summary.state"
            :track-losses="winnie.trackLosses"
            :in-run="!!gauntlet"
            :lives="gauntlet?.rowLives(challenge.id)"
            :players="team?.chipsOn(challenge.id)"
            :all="team?.allOn(challenge.id)"
            :all-colours="teamColours"
            :winners="sharedWinners(winnie, challenge.id)"
          >
            <template #highlight>
              <slot :id="challenge.id" name="highlight">
                <SharedHighlight
                  v-if="highlights[challenge.id]"
                  :key="highlights[challenge.id]!.key"
                  :chip="chipOf(challenge.id)"
                  @done="faded(challenge.id, highlights[challenge.id]!.key)"
                />
              </slot>
            </template>
          </SharedChallengeRow>
        </li>
      </ul>
    </main>

    <slot name="footer" />
  </div>
</template>
