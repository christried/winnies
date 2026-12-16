<script lang="ts" setup>
import type { Language } from "#shared/constants";
import type { WinnieState } from "#shared/utils/winnie-state";
import type { ProfileView } from "~/utils/profile-view";
import type { ProfileWinnie } from "~/utils/profile-winnies";
import type { TimerState } from "~/utils/total-timer";
import { openWinnieHref } from "~/utils/open-winnie";
import { clampPage, listPageCount, pageHolding, pageSlice } from "~/utils/pages";
import { filterProfileWinnies, PROFILE_FILTER_STATES, profilePageSize, sortProfileWinnies, toggleProfileState } from "~/utils/profile-view";
import { profileDates, profileWinnieState } from "~/utils/profile-winnies";

// The Profile's first part (#612, spec #602 stories 49 to 53): the Owner's Winnies at a glance, each with its name, its
// Winnie state, "N / M won" with its bar, its Total Timer on the surface clock, and the days it was created and Last
// played. Above them (#725, frames 21d and 21d-phone) the sort button, the filter chips and how many show, all held by
// the page in the address (`ProfileView`); when the chips leave nothing, "No Winnies match" with Show all. A Given up
// Winnie's card is Mist with a 2px Mist ring and no lip, since it stands still (frame 23f). A press opens the Winnie in the Workspace through its address (#490), a
// whole page load, so the Workspace selects it whether or not it has loaded before. Without Winnies the empty state
// offers Create Winnie. A drawing only: the page fetches and opens Create Winnie. The hand-off draws the Profile only on a phone (21a-phone to 21c-phone, #675); on the desktop it is
// built from the kit in the Workspace's look (`docs/design-deviations.md`). In Minimal (spec #653, frames 26d and
// 26d-phone) the cards take 16px corners and "No Winnies match" the empty state's icon in place of Winniebert asleep.
// The list comes in pages of four rows (#824, spec #806 stories 23 to 28): 12 Winnies at three columns, 8 at two, 4 at
// one, the column count read off the grid as it lays out; the page controls under it once there is more than one page.
// A sort or a chip goes back to page 1; a resize that changes the column count keeps the page that holds the first
// Winnie shown. The page is the view's, so the address holds it beside the sort and the chips.
const props = defineProps<{
  /** The Owner's Winnies, in any order: the part sorts them. */
  winnies: readonly ProfileWinnie[];
  /** The sort and the chips that are on. The page holds them, in the address. */
  view: ProfileView;
}>();

const emit = defineEmits<{
  /** Create Winnie was pressed in the empty state. */
  "create": [];
  /**
   * The sort, the chips or the page changed. `replace` when the Owner did not ask for it: a resize moved the page, which
   * the page writes over the address's entry instead of adding one.
   */
  "update:view": [view: ProfileView, how?: "replace"];
}>();

const { t, locale } = useI18n();
const clock = useSurfaceClock();

const STATE_WORDS = {
  "not-started": "profile.winnies.state.notStarted",
  "running": "profile.winnies.state.running",
  "paused": "profile.winnies.state.paused",
  "given-up": "profile.winnies.state.givenUp",
  "complete": "profile.winnies.state.complete",
} as const satisfies Record<WinnieState, string>;

const STATE_ICONS = {
  "not-started": "radio_button_unchecked",
  "running": "timer",
  "paused": "pause",
  "given-up": "flag",
  "complete": "emoji_events",
} as const satisfies Record<WinnieState, string>;

// The state's ink: tokens only, so the themes come with them; the word and the icon say it, not the colour alone.
const STATE_INK = {
  "not-started": "text-text-muted",
  "running": "text-running-text",
  "paused": "text-text",
  "given-up": "text-gone-text",
  "complete": "text-won-text",
} as const satisfies Record<WinnieState, string>;

const TIMER_STATES = {
  "not-started": "notStarted",
  "running": "running",
  "paused": "paused",
  "given-up": "givenUp",
  "complete": "complete",
} as const satisfies Record<WinnieState, TimerState>;

// The grid's column count, read off its laid-out tracks once it is on screen; until then (the server, the first paint)
// the desktop's three.
const DEFAULT_COLUMNS = 3;
const columns = ref<number | null>(null);
const pageSize = computed(() => profilePageSize(columns.value ?? DEFAULT_COLUMNS));

const listed = computed(() => filterProfileWinnies(sortProfileWinnies(props.winnies, props.view.sort), props.view.states));
const pages = computed(() => listPageCount(listed.value.length, pageSize.value));
// The page shown: an address's page past the end shows the last one.
const page = computed(() => clampPage(props.view.page, pages.value));

const shown = computed(() => pageSlice(listed.value, page.value, pageSize.value).map((winnie) => {
  const state = profileWinnieState(winnie);
  return {
    winnie,
    state,
    href: openWinnieHref(winnie.id),
    timer: { accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince },
  };
}));

const chips = computed(() => PROFILE_FILTER_STATES.map(state => ({
  value: state,
  label: t(STATE_WORDS[state]),
  icon: STATE_ICONS[state],
})));

/**
 * Turns a chip on or off.
 * @param state the chip's Winnie state
 */
function toggle(state: WinnieState) {
  emit("update:view", {
    ...props.view,
    states: toggleProfileState(props.view.states, state),
    page: 1,
  });
}

/** All, and Show all: every chip off, the sort kept, back to page 1. */
function showAll() {
  emit("update:view", { ...props.view, states: [], page: 1 });
}

/**
 * A press in the page controls.
 * @param next the page asked for
 */
function showPage(next: number) {
  emit("update:view", { ...props.view, page: next });
}

// The cards that stay glide to their new place when the sort or the chips change, the list's reorder (FLIP, R13–R21):
// their places are taken before the DOM changes, and the move plays after it.
const look = useLook();
const m = useWinniesMotion();
const list = useTemplateRef<HTMLElement>("list");
/**
 * The cards on screen, each with its Winnie's id.
 * @returns the pairs the FLIP reads
 */
function cards(): [string, HTMLElement][] {
  return [
    ...list.value?.querySelectorAll<HTMLElement>("[data-profile-winnie]") ?? [],
  ].map(el => [el.dataset.id!, el]);
}
watch(() => shown.value.map(l => l.winnie.id).join(), async () => {
  const prev = m.capture(cards());
  await nextTick();
  m.flip(prev, cards());
}, { flush: "pre" });

// The first Winnie the Owner saw on the page they chose, counted from 0, and the page a resize moved to for it: a run
// of resizes (a window dragged through two columns to one and back) keeps that Winnie on the page, not the first one
// of each page in between. A page, a sort or a chip the Owner chooses lets it go.
/** The first Winnie a run of resizes keeps on the page. */
interface Anchor {
  /** Its place in the listed Winnies, counted from 0. */
  index: number;
  /** The page the last resize moved to for it. */
  page: number;
}
let anchor: Anchor | null = null;
watch(() => `${props.view.sort}?${props.view.states.join()}`, () => {
  anchor = null;
});
watch(() => props.view.page, (now) => {
  if (anchor && now !== anchor.page)
    anchor = null;
});

/**
 * Reads the grid's column count. A change from one known before keeps the page that holds the first Winnie the page
 * showed (spec #806 story 26); the first reading only takes the count, so a reload keeps the address's page.
 */
function measureColumns() {
  const el = list.value;
  if (!el)
    return;
  // The laid-out tracks, each a length; before the grid is laid out the value is `none`, which is no reading.
  const now = getComputedStyle(el).gridTemplateColumns.match(/[\d.]+px/g)?.length ?? 0;
  const before = columns.value;
  if (now === 0 || now === before)
    return;
  // The first Winnie shown, read before the new count changes the page size.
  const index = anchor?.index ?? (page.value - 1) * pageSize.value;
  columns.value = now;
  if (before === null)
    return;
  const next = pageHolding(index, profilePageSize(now));
  anchor = { index, page: next };
  if (next !== props.view.page)
    emit("update:view", { ...props.view, page: next }, "replace");
}

// The list comes and goes with the chips ("No Winnies match"), so the observer follows the element.
let observer: ResizeObserver | undefined;
watch(list, (el) => {
  observer?.disconnect();
  if (!el)
    return;
  observer ??= new ResizeObserver(measureColumns);
  observer.observe(el);
  measureColumns();
}, { flush: "post" });
onBeforeUnmount(() => observer?.disconnect());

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
    class="flex flex-col gap-5 rounded-(--card-radius) bg-surface px-7 py-8 shadow-raised-lg max-sm:gap-3.5 max-sm:px-[18px] max-sm:pt-5 max-sm:pb-[22px]"
  >
    <!-- Desktop: the heading, the count and the sort on one line, the chips under it. Phone: the heading, the chips,
         the sort at full width, the count. -->
    <div class="flex flex-wrap items-center gap-x-3.5 gap-y-3 px-1">
      <h2
        id="profile-winnies-heading"
        class="m-0 min-w-0 flex-1 [font-family:var(--font-display)] text-[28px] leading-(--leading-label) [font-weight:var(--font-weight-display)] text-text max-sm:basis-full max-sm:text-[24px]"
      >
        {{ $t("profile.winnies.heading") }}
      </h2>
      <template v-if="winnies.length > 0">
        <!-- A polite live region, so every chip's result is heard. Hidden when nothing matches, where it says so. -->
        <p
          data-profile-count
          aria-live="polite"
          class="m-0 text-sm leading-[1.3] [font-weight:var(--font-weight-strong)] text-text-muted max-sm:order-4 max-sm:basis-full"
          :class="listed.length === 0 ? 'sr-only' : ''"
        >
          {{ listed.length === 0
            ? $t("profile.winnies.noMatch.title")
            : $t("profile.winnies.count", { shown: listed.length, total: winnies.length }) }}
        </p>
        <ProfileSort
          class="max-sm:order-3 max-sm:basis-full"
          :model-value="view.sort"
          @update:model-value="emit('update:view', { ...view, sort: $event, page: 1 })"
        />
        <div class="flex basis-full max-sm:order-2">
          <UiFilterChips
            :model-value="view.states"
            :options="chips"
            :label="$t('profile.winnies.filter.label')"
            :all-label="$t('profile.winnies.filter.all')"
            @toggle="toggle"
            @clear="showAll"
          />
        </div>
      </template>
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

    <div
      v-else-if="listed.length === 0"
      data-profile-no-match
      class="flex flex-col items-center gap-2.5 px-5 pt-7.5 pb-8.5 text-center"
    >
      <UiWinniebert
        v-if="look === 'kawaii'"
        mood="snooze"
        :size="110"
      />
      <UiEmptyIcon v-else icon="filter_alt_off" />
      <h3 class="m-0 mt-1 [font-family:var(--font-display)] text-[22px] leading-(--leading-label) [font-weight:var(--font-weight-display)] text-text">
        {{ $t("profile.winnies.noMatch.title") }}
      </h3>
      <p class="m-0 max-w-[420px] text-[15px] leading-[1.5] [font-weight:var(--font-weight-strong)] text-balance text-text-muted">
        {{ $t("profile.winnies.noMatch.body") }}
      </p>
      <UiButton
        icon="filter_alt_off"
        class="mt-1.5"
        @click="showAll"
      >
        {{ $t("profile.winnies.noMatch.showAll") }}
      </UiButton>
    </div>

    <ul
      v-else
      ref="list"
      class="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-4 p-0"
    >
      <li
        v-for="{ winnie, state, href, timer } in shown"
        :key="winnie.id"
        data-profile-winnie
        :data-id="winnie.id"
        :data-state="state"
        class="relative flex min-w-0 flex-col gap-3.5 rounded-[22px] px-5 py-4.5 max-sm:gap-3 max-sm:rounded-[26px] max-sm:px-4 max-sm:pt-4 max-sm:pb-4.5 minimal:rounded-2xl"
        :class="state === 'given-up'
          ? 'bg-gone-surface shadow-[inset_0_0_0_2px_var(--color-gone-border)]'
          : 'bg-surface-raised shadow-raised transition-shadow duration-(--dur-fast) hover:shadow-raised-hover'"
      >
        <!-- A phone's top line (#675, frame 21a-phone): the state pill and a chevron, above the name. The desktop keeps
             the word beside the name; each form is hidden at the other's width. -->
        <div data-card-top class="flex items-center gap-2.5 sm:hidden">
          <UiStatePill :variant="state" size="sm" />
          <span class="min-w-0 flex-1" />
          <UiIcon
            data-chevron
            name="chevron_right"
            :weight="700"
            class="text-text-muted"
          />
        </div>

        <div class="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
          <h3 class="m-0 min-w-0 flex-1 [font-family:var(--font-display)] text-xl leading-(--leading-label) [font-weight:var(--font-weight-display)] [overflow-wrap:anywhere] text-text">
            <!-- The press: the link's box covers the whole card, so a press anywhere on it opens the Winnie; its name
                 is the link's name. The ring is drawn round the card. -->
            <a
              :href
              class="text-text no-underline outline-none after:absolute after:inset-0 after:z-1 after:rounded-[22px] after:content-[''] hover:underline hover:decoration-2 hover:underline-offset-4 focus-visible:after:shadow-[0_0_0_var(--focus-offset)_var(--focus-halo)] focus-visible:after:outline-[length:var(--focus-width)] focus-visible:after:outline-offset-[var(--focus-offset)] focus-visible:after:[outline-color:var(--focus-ring)] focus-visible:after:outline-solid minimal:after:rounded-2xl"
            >{{ winnie.name }}</a>
          </h3>
          <span
            data-state-word
            class="inline-flex flex-none items-center gap-1 text-sm leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap max-sm:hidden"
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

    <UiPageControls
      v-if="listed.length > 0 && pages > 1"
      :page
      :page-count="pages"
      :label="$t('profile.winnies.pages')"
      @update:page="showPage"
    />
  </section>
</template>
