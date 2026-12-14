<script setup lang="ts">
import type { ComponentPublicInstance } from "vue";
import type { WinniebertMood } from "#shared/utils/mood";
import type { TimerStatus } from "#shared/utils/timer";
import type { WinnieState } from "#shared/utils/winnie-state";
import type { GauntletLine } from "~/utils/lives";
import type { TimerState } from "~/utils/total-timer";
import { MAX_WINNIE_NAME_LENGTH } from "#shared/constants";
import { elapsedSeconds, formatDuration } from "#shared/utils/timer";
import { summarySigh } from "~/utils/give-up-moment";
import { progressLine } from "~/utils/progress-bar";
import { timerSpokenValue } from "~/utils/total-timer";

// The Winnie's summary (#412; frames 04, 05 and 06a; 03-components.md `winnie-summary`; WinniesWorkspace.dc.html's
// `data-hero` section): Winniebert with the Winnie's Mood, the name as an inline edit, the progress line, the Total
// Timer, Start or Pause Winnie and the Winnie's menu. No state pill and no "created" (#499): the Total Timer's spoken
// state and Winniebert say where the Winnie stands. A Given up Winnie (spec #165, frame 23c) is the exception: its pill
// sits before the progress line, and on a phone above Winniebert's row with the line that says it stands still, and
// Pick up again takes Start Winnie's place. It only draws: its props carry the Winnie and its emits ask for the
// rename and the start or pause. The Workspace's container is `WorkspaceWinnieSummary`.
//
// Winniebert is the button "Boop Winniebert" (#536), resting in the Winnie's Mood. The summary says when a moment of its
// own plays on him (a Won's Cheer, the Complete celebration), and a Boop does nothing then. With `togglesOnly` (the
// Landing's example run, where Start or Pause Winnie is the one control) he stays no button.
//
// On a phone (#673, frame 04-phone, 03-components.md December 2026 `winnie-summary`) the card is one column: Winniebert
// at 80px beside the name at 28px, the progress line at the full width, the Total Timer's well at the full width (84px,
// digits 50px), then Start or Pause Winnie (56px, the rest of the row) and the Winnie's menu (56px). While the name is
// renamed the Total Timer and the buttons step aside (frame 06a-phone), so the field and its Save stay above the keyboard.
//
// A Gauntlet's card (spec #698, frames 33a–33c, #801) is as compact as a Standard card. It carries a line under the
// name: the Gauntlet chip, the Run and the Lives (`WinnieGauntletLine`); on a phone in Kawaii the chips sit beside
// Winniebert under the name and the Lives take a line of their own, in Minimal the line wraps under the name. The well
// holds one big clock, the current Run's time ("This Run", written as a Challenge Timer, #735), with the Total Timer
// small under it ("Total 14:32:07", the kit's `well--g`). A Standard Winnie's card has neither.
//
// The `briefing` slot (#766, frame 31c) holds the Winnie's Briefing as a panel across the card's full width, under the
// Total Timer and its buttons; on a phone under Start Winnie.
//
// In Minimal (spec #653, frames 26b and 26b-phone) Winniebert and his Boop are not rendered: the card is the name, the
// progress line and the Total Timer with its buttons, and the Winnie state's pill says where the Winnie stands, before
// the progress bar on a desktop and on its own line under it on a phone. With no Challenges there is no pill.

const props = withDefaults(defineProps<{
  /** The Winnie's name, as the server keeps it */
  name: string;
  /** The Winnie state, from `winnieState` */
  state: WinnieState;
  /** Winniebert's Mood, from `winniebertMood`; a Cheer is asked for with `cheer()` */
  mood: WinniebertMood;
  /** The Total Timer */
  total: TimerStatus;
  /** Won Challenges */
  won: number;
  /** All Challenges */
  challengeCount: number;
  /** A Gauntlet's Run and Lives, for the line under the name (spec #698); none for a Standard Winnie */
  gauntlet?: GauntletLine;
  /** A Gauntlet's Run by the Total Timer, the well's big clock (#735, #801); none for a Standard Winnie */
  run?: TimerStatus;
  /** The rename's message: a refused name or a failed save */
  renameError?: string;
  /** The text the rename opens with when not the name: what a failed save had typed */
  renameDraft?: string;
  /** Start or Pause Winnie's request is in flight: the button is busy and takes no press, as a row's play toggle */
  toggling?: boolean;
  /**
   * Start or Pause Winnie is the one control (the Landing's example run, #463): the name is a plain third-level heading
   * under the section's own, with no rename, so the page keeps one `<h1>`.
   */
  togglesOnly?: boolean;
}>(), {
  gauntlet: undefined,
  run: undefined,
  renameError: undefined,
  renameDraft: undefined,
  toggling: false,
  togglesOnly: false,
});

const emit = defineEmits<{
  /** The rename asked to save this text, untrimmed rules aside: `renameOutcome` decides what it means */
  rename: [name: string];
  /** Start Winnie or Pause Winnie was pressed */
  toggle: [];
  /** Pick up again was pressed, on a Given up Winnie */
  pickUp: [];
  /** A Gauntlet's Run chip was pressed: Runs opens (#736) */
  runs: [];
}>();

/** Whether the rename is open. A single click on the name opens it, and so does the menu's Rename through the container. */
const renaming = defineModel<boolean>("renaming", { default: false });

const { t } = useI18n();
const m = useWinniesMotion();
const look = useLook();
/** Kawaii draws Winniebert; Minimal draws the state's pill in his place. */
const kawaii = computed(() => look.value === "kawaii");
/** What the summary plays on Winniebert, in either of his forms (`UiWinniebert`, `UiWinniebertButton`). */
interface SummaryWinniebert {
  /** The wrapper that hops and jumps. */
  el: HTMLElement | null;
  /** The Cheer for a Won. */
  cheer: () => Promise<void> | undefined;
  /** The Complete moment's double jump and burst. */
  celebrate: () => void;
  /** The give-up moment's part of him. */
  sigh: (delay: number) => Promise<void> | undefined;
}
const winniebert = useTemplateRef<SummaryWinniebert>("winniebert");
// The progress bar's track and the Total Timer's well are their components' roots.
const progress = useTemplateRef<ComponentPublicInstance>("progress");
// The Given up pills: the desktop's, and the phone's, of which one shows.
const givenUpPill = useTemplateRef<ComponentPublicInstance>("givenUpPill");
const givenUpPhonePill = useTemplateRef<ComponentPublicInstance>("givenUpPhonePill");
const givenUpPills = () => [givenUpPill.value?.$el as HTMLElement | undefined, givenUpPhonePill.value?.$el as HTMLElement | undefined];
const timer = useTemplateRef<ComponentPublicInstance>("timer");

const line = computed(() => progressLine(t, props.won, props.challengeCount));
const timerState = computed<TimerState>(() => ({
  "not-started": "notStarted",
  "running": "running",
  "paused": "paused",
  "given-up": "givenUp",
  "complete": "complete",
} as const)[props.state]);
const running = computed(() => props.state === "running");
const givenUp = computed(() => props.state === "given-up");
/**
 * A Gauntlet's chips beside Winniebert on a phone (frame 33a-phone): in Kawaii, while the name is not renamed across
 * the card.
 */
const chipsBeside = computed(() => kawaii.value && !(renaming.value && !props.togglesOnly));
// A Gauntlet's Total Timer, small under the Run's big clock: its time and what a screen reader hears of it.
const clock = useSurfaceClock();
const totalSeconds = computed(() => elapsedSeconds(props.total, clock.now.value));
const totalTime = computed(() => formatDuration(totalSeconds.value));
const totalSpoken = computed(() => timerSpokenValue(t, totalSeconds.value, timerState.value, "workspace"));
/** Minimal's state pill, for every state but Given up, whose pill is always there; none without Challenges. */
const statePill = computed(() => !kawaii.value && !givenUp.value && props.challengeCount > 0);

// The moments playing on Winniebert: while there is one, a Boop does nothing.
const moments = ref(0);
const moment = computed(() => moments.value > 0);

/**
 * Counts a moment for as long as it plays.
 * @param played resolves when the moment is over
 */
async function during(played: Promise<unknown> | undefined) {
  moments.value++;
  try {
    await played;
  }
  finally {
    moments.value--;
  }
}

/**
 * Winniebert's Cheer for a Won.
 * @returns when the Cheer is over
 */
function cheer() {
  return during(winniebert.value?.cheer());
}

/**
 * The summary's part of the Complete moment (C02): Winniebert's double jump and burst, the progress flash and the Total
 * Timer's jelly. The Complete area's unfurl and the rain are the caller's (`playCompleteBurst`).
 */
function celebrate() {
  winniebert.value?.celebrate();
  void during(m.wait(m.on("cel")
    ? m.T().D.celebrate
    : 0));
  m.flash(progress.value?.$el as HTMLElement | undefined);
  m.jelly("cel", timer.value?.$el as HTMLElement | undefined, 0.6);
}

/**
 * The summary's part of the give-up moment (C06, spec #763): the Given up pill pops and Winniebert sighs, `delay` ms from
 * now; a Boop does nothing until he has settled. Called in the render that shows the Winnie Given up. Under reduced
 * motion it creates nothing.
 * @param delay when the pill pops and Winniebert's breath starts, in ms from now
 */
function sigh(delay: number) {
  void during(summarySigh(m, {
    pills: givenUpPills(),
    winniebert: winniebert.value,
  }, delay));
}

/**
 * The summary's part of a change from another device (#671, B01 in the Workspace): the Total Timer's digits wave and the
 * progress flashes. The ring is the `highlight` slot's. Under reduced motion it creates nothing.
 */
function highlight() {
  const well = timer.value?.$el as HTMLElement | undefined;
  m.wave(well?.querySelectorAll<HTMLElement>("[data-digits] [data-pos]") ?? [], 1);
  m.flash(progress.value?.$el as HTMLElement | undefined);
}

defineExpose({
  /**
   * Winniebert's Cheer, for a Won.
   * @returns when the Cheer is over
   */
  cheer,
  celebrate,
  sigh,
  highlight,
  /**
   * Winniebert's element, for the Complete moment's burst.
   * @returns the element, or null before the mount
   */
  winniebert: () => winniebert.value?.el ?? null,
});
</script>

<template>
  <section
    data-stag
    data-hero
    class="@container relative z-3 flex flex-wrap items-center gap-x-7 gap-y-[22px] rounded-(--card-radius) bg-surface py-[26px] pr-[30px] pl-6 shadow-raised-lg max-sm:grid max-sm:grid-cols-[80px_minmax(0,1fr)] max-sm:gap-x-3 max-sm:gap-y-4 max-sm:rounded-[30px] max-sm:px-[18px] max-sm:pt-[18px] max-sm:pb-[22px]"
  >
    <!-- A Given up Winnie on a phone (frame 23c, 390): the pill above Winniebert's row, with the line that says why
         nothing reacts. The desktop has the pill alone, before the progress line. -->
    <div
      v-if="givenUp"
      data-given-up-line
      class="flex w-full items-center gap-2.5 max-sm:col-span-2 sm:hidden"
    >
      <UiStatePill ref="givenUpPhonePill" variant="given-up" />
      <p class="m-0 min-w-0 flex-1 font-body text-[13px] leading-normal font-semibold [text-wrap:pretty] text-text-muted">
        {{ t("workspace.summary.givenUpLine") }}
      </p>
    </div>

    <!-- On a phone Winniebert is drawn at 80px: the zoom keeps his own 180px drawing and its hit area together. -->
    <div
      v-if="kawaii"
      class="flex flex-none justify-center pt-3.5 max-sm:[zoom:0.4445] max-sm:pt-0"
      :class="gauntlet && chipsBeside ? 'max-sm:row-span-2' : undefined"
    >
      <UiWinniebert
        v-if="togglesOnly"
        ref="winniebert"
        :mood="mood"
        :size="180"
      />
      <UiWinniebertButton
        v-else
        ref="winniebert"
        :mood="mood"
        :size="180"
        :moment="moment"
      />
    </div>

    <!-- On a desktop (#525) the name's column and the controls' column sit on the line's bottom, and Start Winnie and
         the menu on their row's, so the progress row, Start Winnie and the menu share a bottom edge, also when the name
         is short or there are no Challenges. The handoff centres the columns. From 944px of the card's inner width the
         three columns share one line even with a Total Timer of hours (180 + 28 + 320 + 28 + the controls' 385px);
         narrower cards wrap and keep the handoff's centring. -->
    <div class="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5 max-sm:contents @min-[944px]:self-end">
      <div
        class="flex flex-col gap-1 max-sm:min-w-0"
        :class="[
          (renaming && !togglesOnly) || !kawaii ? 'max-sm:col-span-2' : undefined,
          gauntlet && chipsBeside ? 'max-sm:self-end' : undefined,
        ]"
      >
        <h3
          v-if="togglesOnly"
          data-name
          class="m-0 [font-family:var(--font-display)] text-[46px] leading-(--leading-label) [font-weight:var(--font-weight-display)] [overflow-wrap:anywhere] text-text max-sm:text-[28px]"
        >
          {{ name }}
        </h3>
        <UiInlineEdit
          v-else
          v-model:editing="renaming"
          :value="name"
          :label="t('workspace.summary.nameLabel')"
          as="h1"
          :soft-limit="MAX_WINNIE_NAME_LENGTH"
          :error="renameError"
          :draft="renameDraft"
          class="text-[46px] max-sm:text-[28px] max-sm:leading-[1.18] max-sm:text-balance"
          @save="emit('rename', $event)"
          @click="renaming = true"
        />
      </div>

      <WinnieGauntletLine
        v-if="gauntlet"
        v-bind="gauntlet"
        :beside-winniebert="chipsBeside"
        :class="chipsBeside ? undefined : 'max-sm:col-span-2'"
        @runs="emit('runs')"
      />

      <div class="flex flex-wrap items-center gap-3.5 max-sm:col-span-2 max-sm:flex-nowrap max-sm:gap-2.5">
        <UiStatePill
          v-if="givenUp"
          ref="givenUpPill"
          variant="given-up"
          class="max-sm:hidden"
        />
        <UiStatePill
          v-else-if="statePill"
          :variant="state"
          class="max-sm:hidden"
        />
        <UiProgressBar
          ref="progress"
          class="max-w-[360px] min-w-40 flex-1 max-sm:max-w-none max-sm:min-w-0"
          :won="won"
          :total="challengeCount"
          :label="t('workspace.summary.progress')"
          :running="running"
        />
        <span
          v-if="challengeCount > 0"
          data-progress-line
          class="[font-family:var(--font-display)] text-lg leading-[1.45] [font-weight:var(--font-weight-display)] whitespace-nowrap max-sm:font-body max-sm:text-[15px] max-sm:leading-none max-sm:font-[800]"
        >{{ line }}</span>
        <span v-else class="text-base font-bold text-text-muted">{{ line }}</span>
      </div>
      <!-- Minimal on a phone (frame 26b-phone): the state's pill on its own line under the progress line. -->
      <div v-if="statePill" class="flex max-sm:col-span-2 sm:hidden">
        <UiStatePill :variant="state" />
      </div>
    </div>

    <div
      class="ml-auto flex flex-none flex-col items-end gap-[18px] max-sm:col-span-2 max-sm:ml-0 max-sm:items-stretch max-sm:gap-4 @min-[944px]:self-end"
      :class="renaming && !togglesOnly ? 'max-sm:hidden' : undefined"
    >
      <!-- A Gauntlet's well (frame 33a, `well--g`): the Run's time is the big clock, the Total Timer small under it. -->
      <UiTotalTimer
        ref="timer"
        variant="workspace"
        :timer="run ?? total"
        :state="timerState"
        :label="run ? t('workspace.summary.gauntlet.thisRun') : undefined"
        :format="run ? 'challenge' : 'total'"
        class="max-sm:justify-center max-sm:[--timer-total-h:84px] max-sm:[--timer-total-pad-x:16px] max-sm:[--timer-total-size:50px]"
        :class="run ? 'gap-1.5 max-sm:gap-1' : undefined"
      >
        <template v-if="run" #under>
          <UiTimeTotal
            size="card"
            :time="totalTime"
            :label="t('ui.timer.total')"
            :spoken="totalSpoken"
          />
        </template>
      </UiTotalTimer>
      <div class="flex gap-3 max-sm:[--btn-h-lg:56px] max-sm:[--icon-btn:56px] @min-[944px]:items-end">
        <UiButton
          v-if="givenUp"
          variant="primary"
          size="lg"
          icon="play_arrow"
          class="max-sm:flex-1 max-sm:text-[17px]"
          @click="emit('pickUp')"
        >
          {{ t("workspace.summary.pickUp") }}
        </UiButton>
        <UiButton
          v-else-if="state !== 'complete'"
          class="max-sm:flex-1 max-sm:text-[17px]"
          variant="primary"
          size="lg"
          :icon="running ? 'pause' : 'play_arrow'"
          :disabled="challengeCount === 0"
          :busy="toggling"
          @click="emit('toggle')"
        >
          {{ running ? t("workspace.summary.pause") : t("workspace.summary.start") }}
        </UiButton>
        <slot name="menu" />
      </div>
    </div>

    <!-- The Briefing's panel (#766): its own row across the card. -->
    <slot name="briefing" />

    <!-- The change highlight of a change from another device (#671): its gold ring around the card. -->
    <slot name="highlight" />
  </section>
</template>
