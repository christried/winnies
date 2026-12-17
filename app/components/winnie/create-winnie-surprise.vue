<script setup lang="ts">
import type { SurpriseForm, SurprisePick } from "~/utils/surprise-form";
import { MAX_SURPRISE_HOURS, MIN_SURPRISE_HOURS } from "#shared/utils/surprise";
import { SURPRISE_PICK_WORDS, SURPRISE_PICKS } from "~/utils/surprise-form";

// Surprise me in Create Winnie (spec #655, #714; frames 27a–27g, 03-components.md Part 11): under the name, "Or let
// Winnies surprise you", beside the die of Surprise me (#795, #858), opens the Surprise in place: the hours (the stepper and the three quick
// picks), the Genres, Surprise me, then the drawn list headed "for about 12 h" with Reroll all, and the short or
// nothing-found notice. The Genres are a fold of their own, closed at first, whose header says what applies: how many
// are chosen, or the colourful mix (#795); they are the list's with Games to draw from (ADR 0014), in the Genre picker's
// bands (#858), named in the modal's language. It only draws: the state is the form's (`surpriseForm`), handed in by the
// modal. No time anywhere.
// The list's header sticks under the modal's header while the rows scroll (the modal's body scrolls, `scrolls`). A
// removed row's focus goes to the next row's reroll, the previous one's at the end, Reroll all when none is left.
// Every change is said in the panel's own polite region: the modal makes the page's region inert.
// An empty Winnie's Surprise (#859) draws the same panel, `unfolded`, in a dialog of its own without the name.
const props = defineProps<{
  /** The Surprise's state and actions, the form's. */
  surprise: SurpriseForm;
  /** Create Winnie's request is on its way: nothing takes a press. */
  disabled: boolean;
  /**
   * Open without its disclosure (an empty Winnie's Surprise, #859): the dialog is the Surprise, so there is nothing to
   * fold.
   */
  unfolded?: boolean;
}>();

const { t } = useI18n();
const look = useLook();
const m = useWinniesMotion();
const { open, hours, pick, list: genreList, genres, drawing, drawn, draws, rolling, replaced, error, announcement } = props.surprise;

const panelId = useId();
const hoursId = useId();
const genresId = useId();
const genresPanelId = useId();
const genresSummaryId = useId();
/** The Genres' fold is open; closed whenever the Surprise opens anew. */
const genresOpen = ref(false);
watch(open, (now) => {
  if (now)
    genresOpen.value = false;
});
const headId = useId();
const list = useTemplateRef<HTMLElement>("list");
const notice = useTemplateRef<HTMLElement>("notice");
/** What a component's template ref holds: its root element. */
interface Mounted {
  /** The root element. */
  $el?: Element;
}
const rerollAllButton = useTemplateRef<Mounted>("rerollAllButton");

const choicesOff = computed(() => props.disabled || drawing.value);

const picks = computed(() => SURPRISE_PICKS.map(one => ({
  value: one.key,
  label: t(SURPRISE_PICK_WORDS[one.key]),
  detail: t("workspace.createModal.surprise.unit", { hours: one.hours }),
})));

/**
 * Sets the hours of a quick pick.
 * @param key the pick's key, or none
 */
function choosePick(key: SurprisePick | "") {
  const chosen = SURPRISE_PICKS.find(one => one.key === key);
  if (chosen)
    props.surprise.setHours(chosen.hours);
}

// The panel's own region, emptied first and filled a moment later, so the same words said twice are said twice.
const said = ref("");
let refill: ReturnType<typeof setTimeout> | undefined;
watch(announcement, (sentences) => {
  clearTimeout(refill);
  said.value = "";
  refill = setTimeout(() => {
    said.value = sentences.join(" ");
  }, 50);
});
onBeforeUnmount(() => clearTimeout(refill));

/** Opens or closes the Surprise. */
function toggle() {
  open.value = !open.value;
}

/**
 * The gold ring of a rerolled row has gone.
 * @param id the row's Challenge
 */
function settle(id: string) {
  if (replaced.value === id)
    replaced.value = null;
}

/**
 * The list's items, in order.
 * @returns the `<li>`s
 */
function items(): HTMLElement[] {
  return [
    ...list.value?.querySelectorAll<HTMLElement>(":scope > li") ?? [],
  ];
}

// A new draw rises in, and its notice fades in.
watch(draws, async () => {
  await nextTick();
  m.surpriseEnter(items());
  m.surpriseNotice(notice.value);
});

/**
 * Puts the focus on a row's reroll, or on Reroll all.
 * @param id the row's Challenge, or null for Reroll all
 */
function focusAfterRemove(id: string | null) {
  const target = id
    ? list.value?.querySelector<HTMLElement>(`li[data-entry="${id}"] [data-reroll]`)
    : rerollAllButton.value?.$el;
  if (target instanceof HTMLElement)
    target.focus();
}

/**
 * Removes a row: it slides out, the rows below close the gap, and the focus moves on.
 * @param id the row's Challenge
 */
async function remove(id: string) {
  const entries = drawn.value?.entries ?? [];
  const at = entries.findIndex(one => one.id === id);
  const next = entries[at + 1]?.id ?? entries[at - 1]?.id ?? null;
  const rows = items();
  const leaving = rows[at];
  await m.surpriseLeave(leaving);
  const below = rows.slice(at + 1).map(row => [row, row.getBoundingClientRect().top] as const);
  props.surprise.remove(id);
  await nextTick();
  for (const [row, before] of below)
    m.surpriseCloseGap(row, before - row.getBoundingClientRect().top);
  focusAfterRemove(next);
}
</script>

<template>
  <div class="flex flex-col items-start">
    <UiButton
      v-if="!unfolded"
      variant="ghost"
      size="sm"
      icon="casino"
      :trailing-icon="open ? 'expand_less' : 'expand_more'"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-controls="panelId"
      @click="toggle"
    >
      {{ t("workspace.createModal.surprise.toggle") }}
    </UiButton>
    <p v-if="!open && !unfolded" class="m-0 px-2 text-sm leading-normal font-semibold text-text-muted">
      {{ t("workspace.createModal.surprise.toggleHelp") }}
    </p>
    <section
      v-show="open || unfolded"
      :id="panelId"
      data-surprise
      :aria-label="t('workspace.createModal.surprise.toggle')"
      class="box-border flex w-full flex-col gap-[18px] rounded-[34px] bg-surface-raised px-5 pt-5 pb-[22px] text-text shadow-[0_4px_0_-1px_var(--color-lip),inset_0_0_0_2px_var(--color-border)] max-sm:gap-4 max-sm:rounded-[28px] max-sm:px-3 max-sm:py-4"
      :class="{ 'mt-3': !unfolded }"
    >
      <div class="flex min-w-0 flex-col gap-2.5">
        <span :id="hoursId" class="px-1.5 font-body text-[14px] leading-[1.3] font-[800]">
          {{ t("workspace.createModal.surprise.hours") }}
        </span>
        <div role="group" :aria-label="t('workspace.createModal.surprise.hoursName')">
          <UiHoursStepper
            :model-value="hours"
            :min="MIN_SURPRISE_HOURS"
            :max="MAX_SURPRISE_HOURS"
            :label="t('workspace.createModal.surprise.hoursName')"
            :value-text="t('workspace.createModal.surprise.unit', { hours })"
            :unit="t('workspace.createModal.surprise.unitShort')"
            :fewer-label="t('workspace.createModal.surprise.fewer')"
            :more-label="t('workspace.createModal.surprise.more')"
            :disabled="choicesOff"
            @update:model-value="surprise.setHours"
          />
        </div>
        <UiSegmented
          :model-value="pick ?? ''"
          :options="picks"
          :label="t('workspace.createModal.surprise.hours')"
          block
          :disabled="choicesOff"
          @update:model-value="choosePick"
        />
      </div>
      <div class="flex min-w-0 flex-col items-start gap-2.5">
        <!-- The fold's header: its button, and what applies after it, under it where the row is too narrow. -->
        <div class="flex flex-wrap items-center gap-x-1">
          <!-- 44px on a phone, as every control of the panel. -->
          <UiButton
            :id="genresId"
            class="max-sm:h-11"
            variant="ghost"
            size="sm"
            :trailing-icon="genresOpen ? 'expand_less' : 'expand_more'"
            :aria-expanded="genresOpen ? 'true' : 'false'"
            :aria-controls="genresPanelId"
            :aria-describedby="genresSummaryId"
            @click="genresOpen = !genresOpen"
          >
            {{ t("workspace.createModal.surprise.genres") }}
            <span class="font-bold text-text-muted">- {{ t("workspace.createModal.surprise.optional") }}</span>
          </UiButton>
          <span :id="genresSummaryId" class="px-2 text-sm leading-normal font-semibold text-text-muted">
            {{ genres.length > 0 ? t("workspace.createModal.surprise.genresChosen", { n: genres.length }) : t("workspace.createModal.surprise.genresMix") }}
          </span>
        </div>
        <WinnieGenrePicker
          v-show="genresOpen"
          :id="genresPanelId"
          :aria-labelledby="genresId"
          :genres="genreList"
          :model-value="genres"
          :disabled="choicesOff"
          @update:model-value="surprise.setGenres"
        />
      </div>
      <div class="flex flex-col items-start gap-2 max-sm:items-stretch">
        <UiButton
          variant="pinned"
          icon="casino"
          :busy="drawing"
          :disabled="disabled"
          @click="surprise.draw()"
        >
          {{ t("workspace.createModal.surprise.go") }}
        </UiButton>
        <UiFieldMessage v-if="error" variant="error">
          {{ error }}
        </UiFieldMessage>
      </div>
      <template v-if="drawn && !drawn.empty">
        <div class="sticky top-0 z-3 -mx-5 -my-2 flex min-h-[50px] items-center gap-3 bg-surface-raised py-2 pr-5 pl-[26px] max-sm:-mx-3 max-sm:pr-3 max-sm:pl-[18px]">
          <h3 :id="headId" class="m-0 min-w-0 flex-1 [font-family:var(--font-display)] text-[20px] leading-[1.3] [font-weight:var(--font-weight-display)]">
            {{ t("workspace.createModal.surprise.head", { hours: drawn.hours }) }}
          </h3>
          <UiButton
            ref="rerollAllButton"
            icon="casino"
            :disabled="disabled || drawing"
            @click="surprise.rerollAll()"
          >
            {{ t("workspace.createModal.surprise.rerollAll") }}
          </UiButton>
        </div>
        <ol
          ref="list"
          :aria-labelledby="headId"
          class="m-0 flex list-none flex-col gap-2.5 p-0"
        >
          <li
            v-for="entry in drawn.entries"
            :key="entry.id"
            :data-entry="entry.id"
          >
            <WinnieSurpriseRow
              :entry="entry"
              :name="surprise.challengeName(entry)"
              :rolling="rolling.includes(entry.id)"
              :fresh="replaced === entry.id"
              :disabled="disabled || drawing"
              @reroll="surprise.reroll(entry.id)"
              @remove="remove(entry.id)"
              @settled="settle(entry.id)"
            />
          </li>
        </ol>
        <p
          v-if="drawn.short"
          ref="notice"
          class="m-0 flex items-start gap-2.5 rounded-[22px] bg-surface-sunken px-4 py-3 font-body text-[14px] leading-[1.45] font-bold [text-wrap:pretty]"
        >
          <UiIcon name="info" class="mt-px flex-none text-text-muted" />
          {{ t("workspace.createModal.surprise.short") }}
        </p>
      </template>
      <div
        v-else-if="drawn?.empty"
        ref="notice"
        class="flex flex-col items-center gap-2 px-3 pt-[18px] pb-2 text-center"
      >
        <!-- In Minimal no Winniebert: the empty state's icon (03-components.md Part 15, `empty`). -->
        <UiWinniebert
          v-if="look === 'kawaii'"
          mood="snooze"
          :size="92"
        />
        <UiEmptyIcon
          v-else
          icon="casino"
          :size="44"
        />
        <b class="[font-family:var(--font-display)] text-[18px] leading-[1.3] font-normal">
          {{ t("workspace.createModal.surprise.emptyTitle") }}
        </b>
        <span class="max-w-[420px] font-body text-[14px] leading-[1.45] font-semibold [text-wrap:pretty] text-text-muted">
          {{ t("workspace.createModal.surprise.emptyHelp") }}
        </span>
      </div>
      <div
        data-surprise-said
        aria-live="polite"
        aria-atomic="true"
        class="sr-only"
      >
        {{ said }}
      </div>
    </section>
  </div>
</template>
