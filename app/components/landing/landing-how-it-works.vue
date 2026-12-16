<script lang="ts" setup>
import type { MessageKey } from "~/utils/translate";
import { MAX_COUNT } from "#shared/constants";
import { nextCount } from "#shared/utils/counter";
import { fatigueStage } from "#shared/utils/mood";
import { formatChallengeDuration } from "#shared/utils/timer";
import { exampleRunSample, exampleSampleChallenge } from "~/utils/example-run";
import { progressLine } from "~/utils/progress-bar";

// How it works (frame 19a, the prototype's `#lp-what`; spec #456, #461): the two words of the glossary, a Challenge and
// a Winnie, each as a card with a picture of the real part and a numbered legend. Copy follows #187, #189 and #191: no
// cap on a Winnie's Challenges, no "Idle". #528 took out the closing card that kept the two words apart.
//
// The Challenge's picture is the kit's own parts with a local state, so "Try the Counter" is true: a Counter and a Won
// toggle that work, and nothing is stored or fetched. The Winnie's picture is a still: hidden from assistive technology,
// since its legend says all of it.
//
// As they scroll into view the two cards slide in from their sides, the Challenge from the left and the Winnie from
// the right (#650, `useLandingEntrance`).

// The pictures' sample is the Example run's (#576), as an Owner would have typed it: what a Winnie holds is never
// translated, so it is the same in every language (spec #483, story 29). The Challenge's picture is its Fortnite with
// the Counter at 1 of 2, so one press of + wins it, and its Challenge Timer the sample's; the Winnie's is the sample
// Winnie, its Total Timer and Overwatch's time the sample's.
const SAMPLE_CHALLENGE = exampleSampleChallenge("fortnite");
const GAME = SAMPLE_CHALLENGE.game;
const WIN_CONDITION = SAMPLE_CHALLENGE.spec;
const WINNIE_NAME = exampleRunSample(0).winnie.name;
const TARGET = SAMPLE_CHALLENGE.target;

/** The Challenge's picture's Challenge Timer: the sample Fortnite's, 2:13:44. */
const CHALLENGE_TIME = formatChallengeDuration(SAMPLE_CHALLENGE.accumulatedSeconds, true);

const count = ref(SAMPLE_CHALLENGE.count);
const won = ref(false);

/**
 * A press of the Counter's `-` or `+`: reaching the Target wins the Challenge, and dropping below it un-wins it, as the
 * Workspace's Counter does.
 * @param delta the direction of the step
 */
function step(delta: 1 | -1) {
  setCount(nextCount({ count: count.value, target: TARGET }, delta));
}

/**
 * Takes a typed count, clamped to 0 and 9999: it may go past the Target, as the Workspace's Counter does (#621).
 * @param typed the whole number typed
 */
function setCount(typed: number) {
  count.value = Math.min(MAX_COUNT, Math.max(0, typed));
  won.value = count.value >= TARGET;
}

/**
 * A flip of the Won toggle, as the Workspace's: winning fills the Counter, and un-winning sets it one below its Target,
 * which the toggle's tooltip says.
 * @param next whether the Challenge is Won now
 */
function toggleWon(next: boolean) {
  setCount(next
    ? TARGET
    : TARGET - 1);
}

const { t } = useI18n();

// The legends' parts and what each is, as message keys.
const challengeLegend = [
  ["landing.howItWorks.challenge.parts.game", "landing.howItWorks.challenge.parts.gameWhat"],
  ["landing.howItWorks.challenge.parts.winCondition", "landing.howItWorks.challenge.parts.winConditionWhat"],
  ["landing.howItWorks.challenge.parts.counter", "landing.howItWorks.challenge.parts.counterWhat"],
  ["landing.howItWorks.challenge.parts.timer", "landing.howItWorks.challenge.parts.timerWhat"],
  ["landing.howItWorks.challenge.parts.wonToggle", "landing.howItWorks.challenge.parts.wonToggleWhat"],
] as const satisfies readonly (readonly [MessageKey, MessageKey])[];

const winnieLegend = [
  ["landing.howItWorks.winnie.parts.name", "landing.howItWorks.winnie.parts.nameWhat"],
  ["landing.howItWorks.winnie.parts.totalTimer", "landing.howItWorks.winnie.parts.totalTimerWhat"],
  ["landing.howItWorks.winnie.parts.progress", "landing.howItWorks.winnie.parts.progressWhat"],
  ["landing.howItWorks.winnie.parts.challenges", "landing.howItWorks.winnie.parts.challengesWhat"],
] as const satisfies readonly (readonly [MessageKey, MessageKey])[];

/** The Winnie's picture's progress: 3 of its 8 Challenges Won. */
const WINNIE_WON = 3;
const WINNIE_TOTAL = 8;

/** The Winnie's picture: three of the Example run's sample Challenges (#576), Overwatch's time as the sample has it. */
const winnieRows = [
  {
    game: "Overwatch",
    mood: fatigueStage(exampleSampleChallenge("overwatch").accumulatedSeconds),
    word: "Running" as const,
  },
  { game: "Pratfall", mood: "ready" as const, word: null },
  { game: "Counter-Strike 2", mood: "won" as const, word: "Won" as const },
];
</script>

<template>
  <section
    id="how-it-works"
    tabindex="-1"
    aria-labelledby="landing-what-heading"
    class="flex scroll-mt-(--landing-nav-clearance) flex-col gap-10 px-6 pt-22 pb-8 outline-none max-sm:px-0 max-sm:pt-16"
  >
    <LandingSectionHeading
      id="landing-what-heading"
      :title="t('nav.sections.howItWorks')"
    >
      {{ t("landing.howItWorks.lead") }}
    </LandingSectionHeading>

    <div class="grid grid-cols-[minmax(0,1.22fr)_minmax(0,1fr)] items-stretch gap-8 max-lg:grid-cols-1">
      <!-- A Challenge -->
      <article
        aria-labelledby="landing-challenge-heading"
        data-entrance="left"
        class="flex flex-col gap-6 rounded-(--card-radius) bg-surface px-11 pt-11 pb-10 shadow-raised-lg max-sm:px-5 max-sm:pt-8 max-sm:pb-8"
      >
        <div class="flex items-center gap-[18px]">
          <span
            aria-hidden="true"
            class="flex size-[68px] flex-none items-center justify-center rounded-round bg-accent text-on-accent shadow-[0_7px_0_-1px_var(--color-accent-lip),inset_0_4px_6px_rgba(255,220,235,.6)] max-sm:size-14"
          >
            <UiIcon
              name="sports_esports"
              fill
              class="text-[36px]!"
            />
          </span>
          <h3
            id="landing-challenge-heading"
            class="m-0 font-display text-[40px]/[1.3] [font-weight:var(--font-weight-display)] max-sm:text-[32px]/[1.3]"
          >
            {{ t("landing.howItWorks.challenge.title") }}
          </h3>
        </div>
        <p class="m-0 text-[19px]/[1.6] font-medium text-pretty max-sm:text-[17px]/[1.6]">
          {{ t("landing.howItWorks.challenge.body") }}
        </p>

        <div class="relative pt-[18px]">
          <div
            data-challenge-picture
            class="relative grid min-h-20 grid-cols-[56px_minmax(0,1fr)_auto_auto_48px] items-center gap-3 rounded-[40px] py-2.5 pr-3.5 pl-3 max-sm:flex max-sm:flex-wrap max-sm:gap-x-3 max-sm:gap-y-9 max-sm:pt-3 max-sm:pb-4"
            :class="won
              ? 'bg-won-surface shadow-[0_5px_0_-2px_var(--color-won-surface-lip)]'
              : 'bg-surface shadow-raised'"
          >
            <span class="relative flex">
              <UiFace
                :mood="won ? 'won' : 'snooze'"
                :size="56"
              />
              <LandingCallout
                :n="1"
                class="absolute -top-[26px] -left-2.5"
              />
            </span>
            <span class="relative flex min-w-0 flex-col gap-0.5 max-sm:grow max-sm:basis-0">
              <span class="font-display text-xl/[1.4] [font-weight:var(--font-weight-display)]">{{ GAME }}</span>
              <span class="relative self-start font-body text-[15px]/[1.35] font-bold text-text-muted">
                {{ WIN_CONDITION }}
                <LandingCallout
                  :n="2"
                  class="absolute -top-1 -right-8"
                />
              </span>
            </span>
            <span class="relative flex max-sm:order-1">
              <LandingCallout
                :n="3"
                class="absolute -top-[30px] left-1/2 -ml-[13px]"
              />
              <UiCounter
                :value="count"
                :target="TARGET"
                :subject="WIN_CONDITION"
                @step="step"
                @set="setCount"
              />
            </span>
            <span class="relative flex justify-end font-display text-[22px]/none [font-weight:var(--font-weight-display)]">
              <LandingCallout
                :n="4"
                class="absolute -top-[38px] left-1/2 -ml-[13px]"
              />
              {{ CHALLENGE_TIME }}
            </span>
            <span class="relative flex max-sm:order-2 max-sm:ms-auto">
              <LandingCallout
                :n="5"
                class="absolute -top-[38px] left-[11px]"
              />
              <UiWinToggle
                :won
                :subject="GAME"
                counter
                @toggle="toggleWon"
              />
            </span>
          </div>
        </div>

        <ol
          :aria-label="t('landing.howItWorks.challenge.partsLabel')"
          class="m-0 grid list-none grid-cols-2 gap-x-5 gap-y-3 p-0 font-body text-base/[1.45] font-bold max-sm:grid-cols-1"
        >
          <li
            v-for="([part, what], k) in challengeLegend"
            :key="part"
            class="flex items-start gap-2.5"
          >
            <LandingCallout :n="k + 1" />
            <span class="min-w-0"><strong class="font-[800]">{{ t(part) }}</strong> <span class="text-text-muted">{{ t(what) }}</span></span>
          </li>
        </ol>
      </article>

      <!-- A Winnie -->
      <article
        aria-labelledby="landing-winnie-heading"
        data-entrance="right"
        class="flex flex-col gap-6 rounded-(--card-radius) bg-surface px-11 pt-11 pb-10 shadow-raised-lg max-sm:px-5 max-sm:pt-8 max-sm:pb-8"
      >
        <div class="flex items-center gap-[18px]">
          <span
            aria-hidden="true"
            class="flex size-[68px] flex-none items-center justify-center rounded-round bg-pinned text-on-accent shadow-[0_7px_0_-1px_var(--color-pinned-lip),inset_0_4px_6px_rgba(255,255,255,.5)] max-sm:size-14"
          >
            <UiIcon
              name="format_list_numbered"
              fill
              class="text-[36px]!"
            />
          </span>
          <h3
            id="landing-winnie-heading"
            class="m-0 font-display text-[40px]/[1.3] [font-weight:var(--font-weight-display)] max-sm:text-[32px]/[1.3]"
          >
            {{ t("landing.howItWorks.winnie.title") }}
          </h3>
        </div>
        <p class="m-0 text-[19px]/[1.6] font-medium text-pretty max-sm:text-[17px]/[1.6]">
          {{ t("landing.howItWorks.winnie.body") }}
        </p>

        <div
          aria-hidden="true"
          class="flex flex-col gap-3 rounded-[40px] bg-surface-sunken px-[22px] pt-[22px] pb-5 shadow-well max-sm:rounded-[30px] max-sm:px-3.5"
        >
          <div class="flex items-center gap-3">
            <LandingCallout :n="1" />
            <span class="min-w-0 flex-1 font-display text-[26px]/[1.4] [font-weight:var(--font-weight-display)] [overflow-wrap:anywhere]">{{ WINNIE_NAME }}</span>
          </div>
          <div class="flex items-center gap-3">
            <LandingCallout :n="2" />
            <span class="flex h-[52px] flex-none items-center gap-2 rounded-[26px] bg-surface pr-5 pl-[9px] font-display text-[30px]/none [font-weight:var(--font-weight-display)] text-running-text shadow-[0_4px_0_-1px_var(--color-lip)]">
              <span class="flex size-9 items-center justify-center rounded-round bg-accent text-on-accent">
                <UiIcon
                  name="timer"
                  fill
                />
              </span>
              20:49:40
            </span>
          </div>
          <div class="flex items-center gap-3">
            <LandingCallout :n="3" />
            <div class="min-w-0 flex-1">
              <UiProgressBar
                :won="WINNIE_WON"
                :total="WINNIE_TOTAL"
                :label="t('landing.howItWorks.winnie.parts.progress')"
              />
            </div>
            <span class="flex-none font-display text-[17px]/[1.4] [font-weight:var(--font-weight-display)]">{{ progressLine(t, WINNIE_WON, WINNIE_TOTAL) }}</span>
          </div>
          <div class="flex items-start gap-3">
            <LandingCallout
              :n="4"
              class="mt-3.5"
            />
            <div class="flex min-w-0 flex-1 flex-col gap-2">
              <div
                v-for="row in winnieRows"
                :key="row.game"
                data-winnie-row
                class="flex min-h-[52px] items-center gap-2.5 rounded-[26px] py-[5px] pr-4 pl-1.5"
                :class="row.word === 'Running'
                  ? 'bg-running-surface shadow-[0_0_0_3px_var(--color-running-ring)]'
                  : row.word === 'Won'
                    ? 'bg-won-surface shadow-[0_4px_0_-1px_var(--color-won-surface-lip)]'
                    : 'bg-surface shadow-[0_4px_0_-1px_var(--color-lip)]'"
              >
                <UiFace
                  :mood="row.mood"
                  :size="40"
                />
                <UiClippedText
                  :text="row.game"
                  data-game
                  class="flex-1 font-display text-[17px]/[1.4] [font-weight:var(--font-weight-display)]"
                />
                <span
                  v-if="row.word"
                  class="flex flex-none items-center gap-1 font-body text-sm/none font-[800]"
                  :class="row.word === 'Running' ? 'text-running-text' : 'text-won-text'"
                >
                  <UiIcon
                    :name="row.word === 'Running' ? 'timer' : 'check_circle'"
                    size="sm"
                    fill
                  />{{ row.word === 'Running' ? t("landing.howItWorks.winnie.running") : t("landing.howItWorks.winnie.won") }}
                </span>
              </div>
              <span class="pl-2.5 font-body text-[15px]/[1.4] font-[800] text-text-muted">{{ t("landing.howItWorks.winnie.more", { count: WINNIE_TOTAL - winnieRows.length }, WINNIE_TOTAL - winnieRows.length) }}</span>
            </div>
          </div>
        </div>

        <ol
          :aria-label="t('landing.howItWorks.winnie.partsLabel')"
          class="m-0 grid list-none grid-cols-2 gap-x-5 gap-y-3 p-0 font-body text-base/[1.45] font-bold max-sm:grid-cols-1"
        >
          <li
            v-for="([part, what], k) in winnieLegend"
            :key="part"
            class="flex items-start gap-2.5"
          >
            <LandingCallout :n="k + 1" />
            <span class="min-w-0"><strong class="font-[800]">{{ t(part) }}</strong> <span class="text-text-muted">{{ t(what) }}</span></span>
          </li>
        </ol>
      </article>
    </div>
  </section>
</template>
