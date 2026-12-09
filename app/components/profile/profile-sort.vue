<script lang="ts" setup>
import type { ProfileSort } from "~/utils/profile-view";
import { moveIndex } from "~/utils/menu-nav";
import { isPhoneWidth } from "~/utils/phone-width";
import { PROFILE_SORTS } from "~/utils/profile-view";

// The Profile's sort button (#725, the hand-off's `sort-button`, phone-part6.md): a 44px control-colour pill with
// `swap_vert`, "Sort:" muted, the current sort and `expand_more` (`expand_less` while open). On a desktop it opens the
// kit's menu under its right edge; below 640px a sheet titled "Sort by" (`UiSheet`, D36). Either has one
// `menuitemradio` per sort, the current one ticked; choosing one closes it. The spec's four sorts, not the export's
// (D1, `docs/design-deviations.md`).
defineProps<{
  /** The sort in force. The parent holds it. */
  modelValue: ProfileSort;
}>();

const emit = defineEmits<{
  /** A sort was chosen, the current one too. */
  "update:modelValue": [sort: ProfileSort];
}>();

const { t } = useI18n();

const SORT_WORDS = {
  "played-newest": "profile.winnies.sort.playedNewest",
  "played-oldest": "profile.winnies.sort.playedOldest",
  "created-newest": "profile.winnies.sort.createdNewest",
  "created-oldest": "profile.winnies.sort.createdOldest",
} as const satisfies Record<ProfileSort, string>;

const menuOpen = ref(false);
const sheetOpen = ref(false);
const open = computed(() => menuOpen.value || sheetOpen.value);
const sheet = useTemplateRef("sheet");
const sheetList = useTemplateRef<HTMLElement>("sheetList");

/**
 * The trigger's props: the menu's on a desktop; on a phone a press and ArrowDown open the sheet instead.
 * @param trigger what `UiMenu` hands its trigger
 * @returns what the button binds
 */
function triggerProps(trigger: Record<string, unknown>) {
  const menuClick = trigger.onClick as (event: MouseEvent) => void;
  const menuKeydown = trigger.onKeydown as (event: KeyboardEvent) => void;
  return {
    ...trigger,
    "aria-expanded": open.value
      ? "true"
      : "false",
    onClick(event: MouseEvent) {
      if (isPhoneWidth())
        void openSheet();
      else
        menuClick(event);
    },
    onKeydown(event: KeyboardEvent) {
      if (!isPhoneWidth()) {
        menuKeydown(event);
        return;
      }
      if (event.key !== "ArrowDown")
        return;
      event.preventDefault();
      void openSheet();
    },
  };
}

/** Opens the sheet; it focuses the ticked sort. */
async function openSheet() {
  sheetOpen.value = true;
  await nextTick();
  await sheet.value?.open();
}

/**
 * A sort chosen in the sheet: it closes, and the parent hears of it.
 * @param sort the sort picked
 */
function chooseInSheet(sort: ProfileSort) {
  sheet.value?.close();
  emit("update:modelValue", sort);
}

/**
 * The sheet's list moves the focus with the arrows, Home and End, as the menu does.
 * @param event the key press
 */
function onSheetKeydown(event: KeyboardEvent) {
  const items = [
    ...sheetList.value?.querySelectorAll<HTMLElement>("[role=\"menuitemradio\"]") ?? [],
  ];
  const to = moveIndex(items.map(() => true), items.indexOf(document.activeElement as HTMLElement), event.key);
  if (to < 0)
    return;
  event.preventDefault();
  items[to]?.focus();
}
</script>

<template>
  <!-- The sheet is a dialog in the top layer: it takes no room beside the button. -->
  <div class="flex min-w-0 max-sm:w-full">
    <UiMenu class="min-w-0 max-sm:w-full" @toggle="menuOpen = $event">
      <template #trigger="{ trigger }">
        <UiButton
          v-bind="triggerProps(trigger)"
          data-profile-sort
          icon="swap_vert"
          :trailing-icon="open ? 'expand_less' : 'expand_more'"
          :aria-label="t('profile.winnies.sort.name', { sort: t(SORT_WORDS[modelValue]) })"
          class="h-11! max-w-full gap-2! pr-3! pl-3.5! [font-family:var(--font-body)]! text-[15px]! [font-weight:var(--font-weight-heavy)]! max-sm:w-full [&>svg:first-child]:text-text-muted"
          :class="open ? 'outline-[length:var(--focus-width)] outline-offset-[var(--focus-offset)] outline-focus outline-solid' : ''"
        >
          <span class="text-text-muted">{{ t("profile.winnies.sort.button") }}</span>
          <span class="min-w-0 flex-1 truncate text-left">{{ t(SORT_WORDS[modelValue]) }}</span>
        </UiButton>
      </template>
      <UiMenuItem
        v-for="sort in PROFILE_SORTS"
        :key="sort"
        radio
        :checked="sort === modelValue"
        @click="emit('update:modelValue', sort)"
      >
        {{ t(SORT_WORDS[sort]) }}
      </UiMenuItem>
    </UiMenu>

    <UiSheet
      v-if="sheetOpen"
      ref="sheet"
      :title="t('profile.winnies.sort.title')"
      @closed="sheetOpen = false"
    >
      <div
        ref="sheetList"
        role="menu"
        :aria-label="t('profile.winnies.sort.title')"
        class="-mx-1 flex flex-col gap-0.5 pb-2"
        @keydown="onSheetKeydown"
      >
        <UiMenuItem
          v-for="sort in PROFILE_SORTS"
          :key="sort"
          radio
          :checked="sort === modelValue"
          :autofocus="sort === modelValue"
          @click="chooseInSheet(sort)"
        >
          {{ t(SORT_WORDS[sort]) }}
        </UiMenuItem>
      </div>
    </UiSheet>
  </div>
</template>
