<script lang="ts" setup>
import { nextCount } from "#shared/utils/counter";
import { fatigueStage } from "#shared/utils/mood";

// How it works (frame 19a, the prototype's `#lp-what`; spec #456, #461): the two words of the glossary, a Challenge and
// a Winnie, each as a card with a picture of the real part and a numbered legend, and the one sentence that keeps them
// apart. Copy follows #187, #189 and #191: no cap on a Winnie's Challenges, no "Idle".
//
// The Challenge's picture is the kit's own parts with a local state, so "Try the Counter" is true: a Counter and a Won
// toggle that work, and nothing is stored or fetched. The Winnie's picture is a still: hidden from assistive technology,
// since its legend says all of it.

const GAME = "Super Mario 64";
const TARGET = 120;

const count = ref(87);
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
 * Takes a typed count, clamped to 0 and the Target.
 * @param typed the whole number typed
 */
function setCount(typed: number) {
  count.value = Math.min(TARGET, Math.max(0, typed));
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

const challengeLegend = [
  ["Game", "Required. Any game, any length."],
  ["Win Condition", "Optional. What “done” means."],
  ["Counter", "Optional. Count / Target, typeable."],
  ["Challenge Timer", "Its own stopwatch."],
  ["Won toggle", "Flip it when you’ve done it."],
] as const;

const winnieLegend = [
  ["Name", "1 to 30 characters of pure intent."],
  ["Total Timer", "Runs while any Challenge runs."],
  ["Progress", "Won / total, as a percentage."],
  ["Challenges", "Pinned on top, Won sink down."],
] as const;

/** The Winnie's picture: three of its Challenges. */
const winnieRows = [
  {
    game: "Elden Ring",
    mood: fatigueStage(11564),
    word: "Running" as const,
  },
  { game: "Cuphead", mood: "ready" as const, word: null },
  { game: "Hades", mood: "won" as const, word: "Won" as const },
];
</script>

<template>
  <section
    aria-labelledby="landing-what-heading"
    class="flex flex-col gap-10 px-6 pt-22 pb-8 max-sm:px-0 max-sm:pt-16"
  >
    <LandingSectionHeading
      id="landing-what-heading"
      icon="menu_book"
      kicker="How it works"
      title="Two words. That’s the whole manual."
    >
      A Winnie is the run. A Challenge is one game in it. Everything else is timers, confetti and you yelling.
    </LandingSectionHeading>

    <div class="grid grid-cols-[minmax(0,1.22fr)_minmax(0,1fr)] items-stretch gap-8 max-lg:grid-cols-1">
      <!-- A Challenge -->
      <article
        aria-labelledby="landing-challenge-heading"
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
            A Challenge
          </h3>
        </div>
        <p class="m-0 text-[19px]/[1.6] font-medium text-pretty max-sm:text-[17px]/[1.6]">
          One game plus what winning it means. Add a Win Condition like “no hits” and a Counter like 87 / 120 stars. Each
          Challenge gets its own Challenge Timer. Try the Counter.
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
                All stars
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
                subject="All stars"
                @step="step"
                @set="setCount"
              />
            </span>
            <span class="relative flex justify-end font-display text-[22px]/none [font-weight:var(--font-weight-display)]">
              <LandingCallout
                :n="4"
                class="absolute -top-[38px] left-1/2 -ml-[13px]"
              />
              4:01:10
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
          aria-label="Parts of a Challenge"
          class="m-0 grid list-none grid-cols-2 gap-x-5 gap-y-3 p-0 font-body text-base/[1.45] font-bold max-sm:grid-cols-1"
        >
          <li
            v-for="([part, what], k) in challengeLegend"
            :key="part"
            class="flex items-start gap-2.5"
          >
            <LandingCallout :n="k + 1" />
            <span class="min-w-0"><strong class="font-[800]">{{ part }}</strong> <span class="text-text-muted">{{ what }}</span></span>
          </li>
        </ol>
      </article>

      <!-- A Winnie -->
      <article
        aria-labelledby="landing-winnie-heading"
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
            A Winnie
          </h3>
        </div>
        <p class="m-0 text-[19px]/[1.6] font-medium text-pretty max-sm:text-[17px]/[1.6]">
          Your whole run. A named list of Challenges with one Total Timer ticking over all of it. Start any Challenge and
          the Total Timer starts too.
        </p>

        <div
          aria-hidden="true"
          class="flex flex-col gap-3 rounded-[40px] bg-surface-sunken px-[22px] pt-[22px] pb-5 shadow-well max-sm:rounded-[30px] max-sm:px-3.5"
        >
          <div class="flex items-center gap-3">
            <LandingCallout :n="1" />
            <span class="min-w-0 flex-1 font-display text-[26px]/[1.4] [font-weight:var(--font-weight-display)] [overflow-wrap:anywhere]">Kitty vs. the world</span>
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
              14:32:07
            </span>
          </div>
          <div class="flex items-center gap-3">
            <LandingCallout :n="3" />
            <div class="min-w-0 flex-1">
              <UiProgressBar
                :won="3"
                :total="8"
                label="Progress"
              />
            </div>
            <span class="flex-none font-display text-[17px]/[1.4] [font-weight:var(--font-weight-display)]">3 / 8 won · 38%</span>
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
                <span class="min-w-0 flex-1 truncate font-display text-[17px]/[1.4] [font-weight:var(--font-weight-display)]">{{ row.game }}</span>
                <span
                  v-if="row.word"
                  class="flex flex-none items-center gap-1 font-body text-sm/none font-[800]"
                  :class="row.word === 'Running' ? 'text-running-text' : 'text-won-text'"
                >
                  <UiIcon
                    :name="row.word === 'Running' ? 'timer' : 'check_circle'"
                    size="sm"
                    fill
                  />{{ row.word }}
                </span>
              </div>
              <span class="pl-2.5 font-body text-[15px]/[1.4] font-[800] text-text-muted">+ 5 more Challenges</span>
            </div>
          </div>
        </div>

        <ol
          aria-label="Parts of a Winnie"
          class="m-0 grid list-none grid-cols-2 gap-x-5 gap-y-3 p-0 font-body text-base/[1.45] font-bold max-sm:grid-cols-1"
        >
          <li
            v-for="([part, what], k) in winnieLegend"
            :key="part"
            class="flex items-start gap-2.5"
          >
            <LandingCallout :n="k + 1" />
            <span class="min-w-0"><strong class="font-[800]">{{ part }}</strong> <span class="text-text-muted">{{ what }}</span></span>
          </li>
        </ol>
      </article>
    </div>

    <div class="flex flex-wrap items-center justify-center gap-[18px] self-center rounded-[44px] bg-surface py-[18px] pr-[30px] pl-[18px] shadow-raised max-sm:rounded-[36px] max-sm:px-[18px] max-sm:text-center">
      <span class="flex h-[50px] items-center gap-2 rounded-[25px] bg-won pr-5 pl-3 font-display text-[19px]/[1.4] [font-weight:var(--font-weight-display)] whitespace-nowrap text-on-accent shadow-[0_5px_0_-1px_var(--color-won-lip)]">
        <UiIcon
          name="check_circle"
          size="lg"
          fill
        />Challenges get Won
      </span>
      <span class="flex h-[50px] items-center gap-2 rounded-[25px] bg-complete pr-5 pl-3 font-display text-[19px]/[1.4] [font-weight:var(--font-weight-display)] whitespace-nowrap text-on-accent shadow-[0_5px_0_-1px_var(--color-complete-lip)]">
        <UiIcon
          name="emoji_events"
          size="lg"
          fill
        />Winnies get Complete
      </span>
      <span class="font-body text-[17px]/[1.45] font-[800] text-text-muted">Never the other way round. We will die on this hill.</span>
    </div>
  </section>
</template>
