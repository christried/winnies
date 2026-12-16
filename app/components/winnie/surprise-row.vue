<script setup lang="ts">
import type { SurpriseEntry } from "#shared/utils/surprise";

// A drawn Challenge of Surprise me (`sx-row`, frames 27c and 27g, 03-components.md Part 11; #714): a 64px pill row
// with its game in the display face (two lines, then an ellipsis; cut, the whole of it in its tooltip, `UiClippedText`) and its Variant
// under it on one line, with the Target of its Counter after it when it comes with one ("Target 3", #840), then reroll
// (`casino`, clay) and remove (`close`, ghost), both 44px and named with the Challenge. No time, count or person, and
// nothing to edit. Rolling, it sinks into a well, its text dims to
// the muted ink (the frame's 40 % opacity fails the contrast check), its die turns (`m.surpriseRoll`) and both buttons are off. Just brought by a reroll (`fresh`), it pops in
// (`m.surpriseSwap`) with the change highlight's gold ring, which fades over --dur-highlight (`m.highlight`) and, under
// reduced motion, shows without fading and goes after the same 3 s.
const props = defineProps<{
  /** The drawn Challenge. */
  entry: SurpriseEntry;
  /** "game, Variant", or the game alone: the buttons' names carry it. */
  name: string;
  /** Its reroll is on its way. */
  rolling: boolean;
  /** A reroll just brought it. */
  fresh: boolean;
  /** Neither button takes a press: a draw is on its way, or Create Winnie's request. */
  disabled: boolean;
}>();

const emit = defineEmits<{
  /** Reroll was pressed. */
  reroll: [];
  /** Remove was pressed. */
  remove: [];
  /** The gold ring has gone. */
  settled: [];
}>();

const { t } = useI18n();
const m = useWinniesMotion();
const row = useTemplateRef<HTMLElement>("row");
const ring = useTemplateRef<HTMLElement>("ring");

/** Under reduced motion the ring does not fade: it shows for as long as the fade would take, then goes. */
const RING_MS = 3000;

/**
 * The die inside the reroll button, which turns while the reroll waits.
 * @returns its glyph
 */
function die(): HTMLElement | null {
  return row.value?.querySelector<HTMLElement>("[data-reroll] svg") ?? null;
}

let turning: Animation | null = null;
watch(() => props.rolling, (rolling) => {
  turning?.cancel();
  turning = rolling
    ? m.surpriseRoll(die())
    : null;
});

let ringGone: ReturnType<typeof setTimeout> | undefined;
onMounted(() => {
  if (!props.fresh)
    return;
  m.surpriseSwap(row.value);
  const fade = m.highlight(ring.value);
  if (fade)
    fade.finished.then(() => emit("settled"), () => {});
  else
    ringGone = setTimeout(emit, RING_MS, "settled");
});
onBeforeUnmount(() => {
  turning?.cancel();
  clearTimeout(ringGone);
});
</script>

<template>
  <div
    ref="row"
    data-surprise-row
    :aria-busy="rolling ? 'true' : undefined"
    class="relative grid min-h-16 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1.5 rounded-[28px] py-2 pr-2 pl-5 [--icon-btn:44px] max-sm:gap-1 max-sm:rounded-3xl max-sm:pr-1.5 max-sm:pl-4"
    :class="rolling
      ? 'bg-surface-sunken shadow-well'
      : 'bg-surface shadow-[0_3px_0_-1px_var(--color-lip),inset_0_0_0_2px_var(--color-border)]'"
  >
    <span
      v-if="fresh"
      ref="ring"
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 rounded-[inherit] [box-shadow:0_0_0_3px_var(--color-highlight-gold),0_0_16px_3px_color-mix(in_srgb,var(--color-highlight-gold)_50%,transparent)]"
    />
    <span class="flex min-w-0 flex-col gap-px pr-1.5" :class="rolling ? 'text-text-muted' : 'text-text'">
      <UiClippedText
        :text="entry.game"
        :lines="2"
        data-surprise-game
        class="[font-family:var(--font-display)] text-[17px] leading-[1.35] [font-weight:var(--font-weight-display)] [overflow-wrap:anywhere] max-sm:text-[16px]"
      />
      <span
        v-if="entry.winCondition || entry.target > 1"
        class="flex min-w-0 items-baseline gap-2 font-body text-[14px] leading-[1.35] font-medium text-text-muted max-sm:text-[13.5px] max-sm:font-semibold"
      >
        <UiClippedText
          v-if="entry.winCondition"
          :text="entry.winCondition"
          class="min-w-0"
        />
        <span
          v-if="entry.target > 1"
          data-surprise-target
          class="shrink-0 font-bold whitespace-nowrap"
        >
          {{ t("workspace.createModal.surprise.target", { target: entry.target }) }}
        </span>
      </span>
    </span>
    <UiIconButton
      data-reroll
      icon="casino"
      :label="t('workspace.createModal.surprise.reroll', { challenge: name })"
      :disabled="disabled || rolling"
      @click="emit('reroll')"
    />
    <UiIconButton
      data-remove
      icon="close"
      variant="ghost"
      class="text-text-muted"
      :label="t('workspace.createModal.surprise.remove', { challenge: name })"
      :disabled="disabled || rolling"
      @click="emit('remove')"
    />
  </div>
</template>
