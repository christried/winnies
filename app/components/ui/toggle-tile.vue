<script setup lang="ts">
import type { MaterialIconName } from "~/utils/material-icons";
import { CLAY_LIP, CLAY_LIVELY } from "~/utils/clay";

// A large toggle tile of the kit's clay (#608, spec #602; the Landing's Example run opens its two views with it): the
// clay of `utils/clay.ts` in the secondary button's colours on the `lg` lip, with its icon on an accent disc, a big line
// and, in smaller type below it, a second one. Pressed, it holds the press-down look, as every toggled-on clay button
// does (`aria-pressed`). Its name holds both lines, the big one first. With `live` it carries the glowing Live dot of the
// Example run's stream frame (the `glow` loop, which stands still under reduced motion). It draws and says it was
// pressed; what that does is the caller's.
const props = defineProps<{
  /** The icon on its disc */
  icon: MaterialIconName;
  /** The big line, such as "For friends" */
  title: string;
  /** The line in smaller type below, such as the view it opens */
  view: string;
  /** Whether it is toggled on */
  pressed: boolean;
  /** Carries the glowing Live dot */
  live?: boolean;
}>();

const emit = defineEmits<{
  /** A press */
  press: [];
}>();

const vLoop = useLoopDirective();
const m = useWinniesMotion();
const root = useTemplateRef<HTMLElement>("root");

const name = computed(() => `${props.title}, ${props.view}`);

/** A press: the clay's release (R02), and the caller hears of it. */
function onClick() {
  m.release(root.value);
  emit("press");
}
</script>

<template>
  <button
    ref="root"
    type="button"
    :aria-pressed="pressed"
    :aria-label="name"
    class="relative flex min-w-[300px] cursor-pointer appearance-none items-center gap-4 rounded-[32px] border-0 bg-control py-4 pr-8 pl-4 text-left text-text [--btn-lip:8px] [--lip:var(--color-control-lip)] [transition:translate_var(--dur-hover)_var(--ease-hover),rotate_var(--dur-hover)_var(--ease-hover),box-shadow_var(--dur-fast)_var(--ease-spring),background_var(--dur-fast)_var(--ease-standard)] max-sm:w-full max-sm:min-w-0 [&:is(:focus-visible,.is-focus)]:outline-[length:var(--focus-width)] [&:is(:focus-visible,.is-focus)]:outline-offset-[var(--focus-offset)] [&:is(:focus-visible,.is-focus)]:outline-focus [&:is(:focus-visible,.is-focus)]:outline-solid"
    :class="[CLAY_LIP.glossy, CLAY_LIVELY.glossy]"
    @click="onClick"
  >
    <span
      aria-hidden="true"
      class="flex size-16 flex-none items-center justify-center rounded-round bg-accent text-on-accent [box-shadow:0_4px_0_-1px_var(--color-accent-lip)]"
    >
      <UiIcon
        :name="icon"
        size="xl"
        :weight="700"
      />
    </span>
    <span aria-hidden="true" class="flex min-w-0 flex-col gap-1.5">
      <span class="flex items-center gap-2.5 font-display text-[28px]/[1.15] [font-weight:var(--font-weight-display)] whitespace-nowrap">
        {{ title }}
        <span
          v-if="live"
          v-loop="'glow'"
          data-live-dot
          class="size-3 flex-none rounded-round bg-accent"
        />
      </span>
      <span class="text-base/none font-bold text-text-muted">{{ view }}</span>
    </span>
  </button>
</template>
