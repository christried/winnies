<script setup lang="ts">
import { FINGER_OFFSET } from "~/composables/use-player-drag";

// The chip a pointer carries (#683, frames 30a "dragging" and 30e): the Player's chip, lifted (scale 1.18, tilt -8deg, a
// deep drop) as the row reorder lifts a row (`chipPick`), centred on the pointer, or 24px above a finger so it shows.
// Out of the page's flow and of every hit test (`pointer-events: none`), so the page under it says where it would land.
// All's chip (#684) is the All pill with All's disc in the team's colours (#798), centred on the pointer as a round chip
// is.
const drag = usePlayerDrag();
const team = useTeam();
const m = useWinniesMotion();
const phone = usePhone();
const chip = useTemplateRef<HTMLElement>("chip");
const size = computed(() => phone.value
  ? 36
  : 30);
const held = computed(() => drag?.held.value ?? null);
const place = computed(() => held.value
  ? {
      left: `${held.value.x}px`,
      top: `${held.value.y - size.value / 2 - (held.value.touch
        ? FINGER_OFFSET
        : 0)}px`,
    }
  : undefined);

watch(() => held.value?.who, async (id) => {
  if (!id)
    return;
  await nextTick();
  m.chipPick(chip.value);
});
</script>

<template>
  <ClientOnly>
    <Teleport to="body">
      <span
        v-if="held"
        aria-hidden="true"
        class="pointer-events-none fixed z-1000 flex -translate-x-1/2"
        :style="place"
      >
        <span
          ref="chip"
          data-player-drag-chip
          class="flex [transform:scale(1.18)_rotate(-8deg)] rounded-full shadow-[0_18px_24px_-8px_var(--color-drop)]"
        >
          <UiPlayerChip
            v-if="held.player"
            :initials="held.player.initials"
            :colour="held.player.colour"
            :size="size"
          />
          <UiAllChip
            v-else
            :colours="team.colours.value"
            :size="size"
          />
        </span>
      </span>
    </Teleport>
  </ClientOnly>
</template>
