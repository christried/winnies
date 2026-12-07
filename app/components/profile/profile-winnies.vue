<script lang="ts" setup>
import type { Language } from "#shared/constants";
import type { WinnieState } from "#shared/utils/winnie-state";
import type { ProfileWinnie } from "~/utils/profile-winnies";
import type { TimerState } from "~/utils/total-timer";
import { openWinnieHref } from "~/utils/open-winnie";
import { profileDates, profileOrder, profileWinnieState } from "~/utils/profile-winnies";

// The Profile's first part (#612, spec #602 stories 49 to 53): the Owner's Winnies at a glance, each with its name, its
// Winnie state, "N / M won" with its bar, its Total Timer on the surface clock, and the days it was created and Last
// played; Last played first (`profileOrder`). A press opens the Winnie in the Workspace through its address (#490), a
// whole page load, so the Workspace selects it whether or not it has loaded before. Without Winnies the empty state
// offers Create Winnie. A drawing only: the page fetches and opens Create Winnie. The hand-off has no Profile; it is
// built from the kit in the Workspace's look (`docs/design-deviations.md`).
const props = defineProps<{
  /** The Owner's Winnies, in any order: the part sorts them. */
  winnies: readonly ProfileWinnie[];
}>();

defineEmits<{
  /** Create Winnie was pressed in the empty state. */
  create: [];
}>();

const { t, locale } = useI18n();
const clock = useSurfaceClock();

const STATE_WORDS = {
  "not-started": "profile.winnies.state.notStarted",
  "running": "profile.winnies.state.running",
  "paused": "profile.winnies.state.paused",
  "complete": "profile.winnies.state.complete",
} as const satisfies Record<WinnieState, string>;

const STATE_ICONS = {
  "not-started": "radio_button_unchecked",
  "running": "timer",
  "paused": "pause",
  "complete": "emoji_events",
} as const satisfies Record<WinnieState, string>;

// The state's ink: tokens only, so the themes come with them; the word and the icon say it, not the colour alone.
const STATE_INK = {
  "not-started": "text-text-muted",
  "running": "text-running-text",
  "paused": "text-text",
  "complete": "text-won-text",
} as const satisfies Record<WinnieState, string>;

const TIMER_STATES = {
  "not-started": "notStarted",
  "running": "running",
  "paused": "paused",
  "complete": "complete",
} as const satisfies Record<WinnieState, TimerState>;

const listed = computed(() => profileOrder(props.winnies).map((winnie) => {
  const state = profileWinnieState(winnie);
  return {
    winnie,
    state,
    href: openWinnieHref(winnie.id),
    timer: { accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince },
  };
}));

/**
 * A Winnie's two dates, read when the part draws it; "today" is the surface clock's (ADR-0003).
 * @param winnie one of the listed Winnies
 * @returns its created and Last played sentences
 */
function dates(winnie: ProfileWinnie) {
  return profileDates(t, locale.value as Language, winnie, new Date(clock.now.value));
}
</script>

<template>
  <section
    data-profile-part="winnies"
    aria-labelledby="profile-winnies-heading"
    class="flex flex-col gap-5 rounded-(--card-radius) bg-surface px-7 py-8 shadow-raised-lg max-sm:px-4"
  >
    <div class="flex flex-col gap-1.5 px-1">
      <h2
        id="profile-winnies-heading"
        class="m-0 [font-family:var(--font-display)] text-[28px] leading-(--leading-label) [font-weight:var(--font-weight-display)] text-text"
      >
        {{ $t("profile.winnies.heading") }}
      </h2>
      <p v-if="winnies.length > 0" class="m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted">
        {{ $t("profile.winnies.summary") }}
      </p>
    </div>

    <div
      v-if="winnies.length === 0"
      data-profile-empty
      class="flex flex-col items-center gap-3 rounded-[22px] bg-surface-sunken px-5 py-8 text-center"
    >
      <h3 class="m-0 [font-family:var(--font-display)] text-xl leading-(--leading-label) [font-weight:var(--font-weight-display)] text-text">
        {{ $t("profile.winnies.empty.title") }}
      </h3>
      <p class="m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted">
        {{ $t("profile.winnies.empty.body") }}
      </p>
      <UiButton
        variant="primary"
        icon="add"
        class="mt-1"
        @click="$emit('create')"
      >
        {{ $t("nav.createWinnie") }}
      </UiButton>
    </div>

    <ul
      v-else
      class="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-4 p-0"
    >
      <li
        v-for="{ winnie, state, href, timer } in listed"
        :key="winnie.id"
        data-profile-winnie
        :data-state="state"
        class="relative flex min-w-0 flex-col gap-3.5 rounded-[22px] bg-surface-raised px-5 py-4.5 shadow-raised transition-shadow duration-(--dur-fast) hover:shadow-raised-hover"
      >
        <div class="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
          <h3 class="m-0 min-w-0 flex-1 [font-family:var(--font-display)] text-xl leading-(--leading-label) [font-weight:var(--font-weight-display)] [overflow-wrap:anywhere] text-text">
            <!-- The press: the link's box covers the whole card, so a press anywhere on it opens the Winnie; its name
                 is the link's name. The ring is drawn round the card. -->
            <a
              :href
              class="text-text no-underline outline-none after:absolute after:inset-0 after:z-1 after:rounded-[22px] after:content-[''] hover:underline hover:decoration-2 hover:underline-offset-4 focus-visible:after:outline-[length:var(--focus-width)] focus-visible:after:outline-offset-[var(--focus-offset)] focus-visible:after:outline-focus focus-visible:after:outline-solid"
            >{{ winnie.name }}</a>
          </h3>
          <span
            data-state-word
            class="inline-flex flex-none items-center gap-1 text-sm leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap"
            :class="STATE_INK[state]"
          >
            <UiIcon
              :name="STATE_ICONS[state]"
              size="sm"
              fill
              :weight="600"
            />
            {{ $t(STATE_WORDS[state]) }}
          </span>
        </div>

        <div class="flex items-center gap-3">
          <UiProgressBar
            class="min-w-0 flex-1"
            :won="winnie.wonCount"
            :total="winnie.challengeCount"
            :label="$t('profile.winnies.progress', { name: winnie.name })"
            :running="state === 'running'"
          />
          <span
            data-won
            class="flex-none [font-family:var(--font-display)] text-base leading-none [font-weight:var(--font-weight-display)] whitespace-nowrap text-text"
          >{{ $t("profile.winnies.won", { won: winnie.wonCount, total: winnie.challengeCount }) }}</span>
        </div>

        <div class="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div class="flex flex-col gap-0.5 text-xs [font-weight:var(--font-weight-strong)] text-text-muted">
            <span data-created>{{ dates(winnie).created }}</span>
            <span data-played>{{ dates(winnie).played }}</span>
          </div>
          <UiTotalTimer
            variant="row"
            :timer
            :state="TIMER_STATES[state]"
            :label="$t('profile.winnies.timer', { name: winnie.name })"
          />
        </div>
      </li>
    </ul>
  </section>
</template>
