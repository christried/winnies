<script lang="ts" setup>
import type { Language } from "~~/shared/constants";
import { pickerMeta } from "~/utils/winnie-picker";

// The Winnie picker (#395, frame 08a, 03-components.md `winnie-picker`): the nav's trigger with the current Winnie's name
// and a caret, and a menu headed "Your Winnies" with every Winnie of the Owner, the current one checked, and Create
// Winnie at the bottom, in the menu's footer (#607). Spec #384 over the handoff: no count in the heading, "created dd.mm.yy" rather than won
// progress, a Running marker, no leading list icon. Spec #564: "played dd.mm.yy" once the Total Timer has run (#569). The keys (arrows, Home, End, type-ahead, Esc) are `UiMenu`'s. It only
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
const clock = useSurfaceClock();

/**
 * Reports a pick of another Winnie. The menu has closed by itself; the current one switches nothing.
 * @param winnie The entry that was chosen.
 */
function selectWinnie(winnie: WinnieRow): void {
  if (winnie.id !== props.currentWinnie.id)
    emit("update:currentWinnie", winnie);
}

/**
 * The item's meta, read when the picker draws it.
 * @param winnie A Winnie of the Owner's list.
 * @returns "created dd/mm/yy" ("erstellt dd.mm.yy") until its Total Timer has run, then "played dd/mm/yy" ("gespielt
 * dd.mm.yy") with the day it was Last played, in the user's local time. "Today" is the surface clock's (ADR-0003).
 */
function meta(winnie: WinnieRow) {
  return pickerMeta(t, locale.value as Language, winnie, new Date(clock.now.value));
}
</script>

<template>
  <UiMenu
    wide
    align="start"
    :heading="t('workspace.picker.heading')"
  >
    <template #trigger="{ trigger }">
      <!-- A name and a caret. The name is in the accessible name after the control's own, so the label is in the name. On a
           phone (#673, frame 04-phone) the name is cut with an ellipsis as far as the nav's row needs, in a smaller face. -->
      <UiButton
        v-bind="trigger"
        variant="secondary"
        trailing-icon="expand_more"
        :aria-label="t('workspace.picker.trigger', { name: currentWinnie.name })"
        class="max-w-full max-sm:gap-1 max-sm:px-3 max-sm:text-[13px]"
      >
        <span class="max-w-56 min-w-0 truncate">{{ currentWinnie.name }}</span>
      </UiButton>
    </template>

    <WinniePickerItem
      v-for="winnie in winnies"
      :key="winnie.id"
      :name="winnie.name"
      :meta="meta(winnie)"
      :running="winnie.totalRunningSince != null"
      :current="winnie.id === currentWinnie.id"
      @click="selectWinnie(winnie)"
    />

    <!-- Create Winnie in the menu's footer (#607): never scrolled away, never cut off. It is the nav's own button, at an
         item's 44px and the menu's width, and the menu's last stop for the keys; `data-menu-label` is what type-ahead reads.
         The press is heard on the wrapper, a plain element, as the sign-in menu's are: `UiMenu` closes in the click's
         capture phase, and between two listeners of a real press Vue may unmount the panel, so the button's own emit
         would reach nobody. -->
    <template #footer>
      <div
        role="none"
        class="flex"
        @click="emit('create')"
      >
        <UiButton
          variant="pinned"
          size="sm"
          icon="add"
          role="menuitem"
          tabindex="-1"
          class="w-full [--btn-h-sm:2.75rem] max-sm:text-base max-sm:[--btn-h-sm:3.25rem]"
        >
          <span data-menu-label>{{ t("nav.createWinnie") }}</span>
        </UiButton>
      </div>
    </template>
  </UiMenu>
</template>
