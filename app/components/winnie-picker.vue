<script lang="ts" setup>
import type { Language } from "~~/shared/constants";
import { createdMeta } from "~/utils/winnie-picker";

// The Winnie picker (#395, frame 08a, 03-components.md `winnie-picker`): the nav's trigger with the current Winnie's name
// and a caret, and a menu headed "Your Winnies" with every Winnie of the Owner, the current one checked, and Create
// Winnie at the bottom. Spec #384 over the handoff: no count in the heading, "created dd.mm.yy" rather than won
// progress, a Running marker, no leading list icon. The keys (arrows, Home, End, type-ahead, Esc) are `UiMenu`'s. It only
// draws: the nav's container switches on `update:currentWinnie` and opens the Create Winnie modal on `create`.
const props = defineProps<{
  /** The selected Winnie, shown on the trigger */
  currentWinnie: WinnieRow;
  /** Everything selectable, including `currentWinnie` */
  winnies: WinnieRow[];
}>();

const emit = defineEmits<{
  /** Another Winnie was picked. */
  "update:currentWinnie": [winnie: WinnieRow];
  /** Create Winnie was chosen. */
  "create": [];
}>();

const { t, locale } = useI18n();

/**
 * Reports a pick of another Winnie. The menu has closed by itself; the current one switches nothing.
 * @param winnie The entry that was chosen.
 */
function selectWinnie(winnie: WinnieRow): void {
  if (winnie.id !== props.currentWinnie.id)
    emit("update:currentWinnie", winnie);
}

/**
 * The item's meta.
 * @param value The `createdAt` off a Winnie as an ISO string.
 * @returns "created dd/mm/yy" ("erstellt dd.mm.yy") in the user's local time.
 */
function created(value: string) {
  return createdMeta(t, locale.value as Language, value);
}
</script>

<template>
  <UiMenu
    wide
    align="start"
    :heading="t('workspace.picker.heading')"
  >
    <template #trigger="{ trigger }">
      <!-- A name and a caret. The name is in the accessible name after the control's own, so the label is in the name. Below
           `xl` (#497 on a phone, #549 up to a laptop: German's Create Winnie and Share need the room, and the name is the
           Winnie card's heading right below) only the caret shows, so the nav keeps one row; the accessible name still holds the name. -->
      <UiButton
        v-bind="trigger"
        variant="secondary"
        trailing-icon="expand_more"
        :aria-label="t('workspace.picker.trigger', { name: currentWinnie.name })"
        class="max-xl:px-2"
      >
        <span class="max-w-56 truncate max-xl:hidden">{{ currentWinnie.name }}</span>
      </UiButton>
    </template>

    <WinniePickerItem
      v-for="winnie in winnies"
      :key="winnie.id"
      :name="winnie.name"
      :meta="created(winnie.createdAt)"
      :running="winnie.totalRunningSince != null"
      :current="winnie.id === currentWinnie.id"
      @click="selectWinnie(winnie)"
    />
    <UiMenuItem separator />
    <UiMenuItem icon="add" @click="emit('create')">
      {{ t("nav.createWinnie") }}
    </UiMenuItem>
  </UiMenu>
</template>
