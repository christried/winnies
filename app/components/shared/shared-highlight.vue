<script setup lang="ts">
import type { MaterialIconName } from "~/utils/material-icons";

// The change highlight on a row of the Shared View (B01, #438; 03-components.md `update-highlight`, SharedView.dc.html's
// `data-hl` ring and chip): the gold ring around the row and its one chip, "Won", "Open", "87 → 88", "Started", "Paused" or "New" (#439),
// or the ring alone. Both fade over `--dur-highlight` (3 s), as `useChangeHighlight` plays them, the Workspace's
// `WorkspaceHighlight` too. Presentational: the chip's words in, `done` out once the fade has ended.
//
// Around the summary (spec #165, #723; frame 23d) the ring follows the summary card's radius and the chip sits on its top
// edge near the right corner: "Given up" when the Owner gave the Winnie up, "Paused" when they picked it up again, and a
// Gauntlet's new Run after a Reset (#737, frame 25h), "Run 5" with the Reset's `restart_alt` in place of the bolt.
//
// Around the Briefing's card (#766; frame 31e, the kit's `.ring-chip`) the ring follows the card's 30px radius as a row's
// does, and the chip, "Briefing updated" with `sync`, sits on its top edge 22px from the right, and `shared.update`
// sounds as it appears (`sound`, 04-motion-and-sound.md Part 13).
const props = withDefaults(defineProps<{
  /** The chip's words, or null for the ring alone */
  chip?: string | null;
  /** Around a Challenge row, around the Winnie's summary, or around the Briefing's card */
  place?: "row" | "summary" | "card";
  /** The chip's icon: the bolt unless given, the Briefing's `sync` or a new Run's `restart_alt` */
  icon?: MaterialIconName;
  /** `shared.update` sounds as it appears: the Briefing's card */
  sound?: boolean;
}>(), {
  chip: null,
  place: "row",
  icon: "bolt",
  sound: false,
});

const emit = defineEmits<{
  /** The fade has ended: the highlight can go */
  done: [];
}>();

useChangeHighlight(useTemplateRef<HTMLElement>("ring"), useTemplateRef<HTMLElement>("chipEl"), () => emit("done"), props.sound);
</script>

<template>
  <span
    ref="ring"
    data-highlight
    aria-hidden="true"
    class="pointer-events-none absolute [box-shadow:0_0_0_5px_var(--color-highlight-gold),0_0_24px_6px_var(--color-highlight-gold)]"
    :class="place !== 'summary'
      ? '-inset-3 rounded-[42px]'
      : '-inset-3.5 rounded-[calc(var(--card-radius)_+_14px)] max-sm:-inset-2.5 max-sm:rounded-[40px]'"
  />
  <span
    v-if="chip"
    ref="chipEl"
    data-chip
    class="absolute -top-[17px] z-2 flex h-[30px] items-center gap-[5px] rounded-[15px] bg-highlight-gold pr-3 pl-2 font-body text-[14px]/none font-[800] whitespace-nowrap text-(--p-cocoa-900) [box-shadow:0_0_0_3px_var(--color-keyline)]"
    :class="{
      row: 'right-[186px]',
      summary: 'right-10 max-sm:right-[22px]',
      card: 'right-[22px]',
    }[place]"
  >
    <UiIcon
      :name="icon"
      size="sm"
      fill
    />{{ chip }}
  </span>
</template>
