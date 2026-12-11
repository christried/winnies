<script setup lang="ts">
import type UiWinniebert from "~/components/ui/winniebert.vue";
import type { MoodWinnie } from "#shared/utils/mood";
import { winniebertMood } from "#shared/utils/mood";
import { overlayWinniebertFace } from "~/utils/overlay-winniebert";

// Winniebert on the Overlay (#694, spec #477 stories 26 and 27): small in the card's header, before the Winnie's name,
// as frame 29e and the kit's `.ov-bert` draw him: a 76 × 77 px drawing at M that pokes 34 px above the header's line and
// 8 px below it, with the kit's drop shadow. The drawing's body is 61 px wide, 7 px in from its left and 13 px down,
// room for the crown. The card's zoom scales him with every other length.
//
// His face (`overlayWinniebertFace`): the Winnie's Mood on the surface clock, as the Workspace reads it; Cheer for as
// long as a WON! stamp is on, then his Mood again; Party while Complete. A stamp that lands makes him hop (C01's hop).
// Under Full he breathes and beats as in the Workspace. Under Calm he stands still in his Mood: no breathing, no beat,
// no hop; his face still changes (`04-motion-and-sound.md` Part 9). On the Complete entrance the card's own C03 plays
// (the jelly, the cannons and the rain): he shows Party and adds no jump or burst of his own. Nothing on the Overlay is
// touched: no Boop, no pointer. Decorative, hidden from assistive technology.
const props = defineProps<{
  /** The Winnie as the card shows it: a Won counts once its stamp is on */
  winnie: MoodWinnie;
  /** The id of the Won row under the WON! stamp, or null */
  won: string | null;
  /** Stand still in his Mood: the Owner's Overlay moves Calm */
  still: boolean;
}>();

/** The body's width in px at M: the kit's 76 px drawing less the room around the body. */
const BODY = 61;

const clock = useSurfaceClock();
const m = useWinniesMotion();
const bert = useTemplateRef<InstanceType<typeof UiWinniebert>>("bert");

const face = computed(() => overlayWinniebertFace(winniebertMood(props.winnie, clock.now.value), props.won !== null));

watch(() => props.won, (id) => {
  if (id && !props.still)
    m.winniebertHop(bert.value?.el ?? null);
}, { flush: "post" });
</script>

<template>
  <span
    data-overlay-winniebert
    class="pointer-events-none relative mt-[-34px] mr-[-4px] mb-[-8px] ml-[-10px] h-[77px] w-[76px] flex-none [filter:drop-shadow(0_4px_0_rgba(74,43,58,.25))]"
  >
    <span class="absolute top-[13px] left-[7px]">
      <UiWinniebert
        ref="bert"
        :mood="face"
        :size="BODY"
        :still="still"
      />
    </span>
  </span>
</template>
