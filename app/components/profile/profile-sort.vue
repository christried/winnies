<script lang="ts" setup>
import type { ProfileSort } from "~/utils/profile-view";
import { PROFILE_SORTS } from "~/utils/profile-view";

// The Profile's sort button (#725, the hand-off's `sort-button`, phone-part6.md): a 44px control-colour pill with
// `swap_vert`, "Sort:" muted, the current sort and `expand_more` (`expand_less` and the focus ring while open). It opens
// the kit's menu under its right edge, which below 640px is a sheet titled "Sort by" (#673). The menu has one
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

/**
 * Whether the menu or its sheet is open, as the trigger says.
 * @param trigger what `UiMenu` hands its trigger
 * @returns true while open
 */
const isOpen = (trigger: Record<string, unknown>) => trigger["aria-expanded"] === "true";
</script>

<template>
  <UiMenu class="min-w-0 max-sm:w-full" :sheet-title="t('profile.winnies.sort.title')">
    <template #trigger="{ trigger }">
      <UiButton
        v-bind="trigger"
        data-profile-sort
        icon="swap_vert"
        :trailing-icon="isOpen(trigger) ? 'expand_less' : 'expand_more'"
        :aria-label="t('profile.winnies.sort.name', { sort: t(SORT_WORDS[modelValue]) })"
        class="h-11! max-w-full gap-2! pr-3! pl-3.5! [font-family:var(--font-body)]! text-[15px]! [font-weight:var(--font-weight-heavy)]! max-sm:w-full [&>svg:first-child]:text-text-muted"
        :class="isOpen(trigger) ? 'outline-[length:var(--focus-width)] outline-offset-[var(--focus-offset)] outline-focus outline-solid' : ''"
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
</template>
