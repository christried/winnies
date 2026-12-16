<!-- app/components/ui/loss-counter.vue -->
<script setup lang="ts">
import { MAX_LOSSES } from "#shared/constants";
import { lossCounterView } from "~/utils/loss-counter";

// The handoff's `loss-counter` (03-components.md; frame 06a, WorkspaceP6.dc.html): `heart_broken`, the count and its
// word on the kit's small danger button. A press asks for one Loss; the parent records it and shows the toast whose Undo
// is the one way down (#619). Controlled like `UiCounter`: the count it shows is always `losses`.
//
// Locked (a Won Challenge) it shows its count, keeps its focus and says why it does not react in its tooltip ("Won.
// Losses are locked in."), as the play toggle does (#510). Off (a Given up Winnie, spec #165) it shows its count and
// takes no focus and no press: the Winnie's add row says why, and the not-allowed cursor shows on it (#726). At 9999 a press asks nothing and shakes the counter, as a
// Counter's button at its bound does.
//
// Motion (04-motion-and-sound.md, "Loss counter"): a Loss pops the icon (1.4 → 1), rolls the count (R23) and shakes the
// counter (R33); an undone one rolls the count down.
//
// A Gauntlet's (spec #698, #735, frame 25d) shows the Losses of the current Run, with the total under it, small and muted
// ("9 in total"), which its name says too; on a phone the row's totals line says the total instead. The line stands 6px
// under the button, not the kit's 3px, clear of its lip and of the Reset's 3px ring (spec #791, docs/design-deviations.md). The counter whose
// Loss would be the Reset wears a 3px danger ring and is described "This Loss ends Run 4.".
//
// On a phone (#673, 03-components.md December 2026 `loss-counter`) it is the broken heart and the count at 16px, at least
// 60px wide; the word stays in its accessible name, which already starts with "31 losses". They follow the prop, not the click, so a refused Loss that goes back
// only rolls back. Every recipe returns null under reduced motion: the number changes without its motion.
const props = withDefaults(defineProps<{
  /** The Challenge's Losses. */
  losses: number;
  /** The Challenge's game, in the name: "3 losses. Record a loss for Elden Ring." */
  subject: string;
  /** The Challenge is Won: the counter shows its count and asks nothing. */
  locked?: boolean;
  /** Its Winnie is Given up: the counter shows its count, takes no focus and asks nothing. */
  disabled?: boolean;
  /** A Gauntlet's Losses in all Runs, under the count (`losses` is the Run's); none for a Standard Winnie. */
  total?: number;
  /** The Loss would end this Run, the Reset: the danger ring and the description that says it. */
  endsRun?: number;
}>(), {
  locked: false,
  disabled: false,
  total: undefined,
  endsRun: undefined,
});

const emit = defineEmits<{
  /** A press asked for one Loss: never while locked, never at 9999. Asked for, not done. */
  record: [];
}>();

const { t } = useI18n();
const m = useWinniesMotion();
const frame = useTemplateRef<HTMLElement>("frame");
const icon = useTemplateRef<HTMLElement>("icon");
const count = useTemplateRef<HTMLElement>("count");

// Off, it is named as a locked one: its count and its game, with no action.
const view = computed(() => lossCounterView(t, { ...props, locked: props.locked || props.disabled }));
const endsRunId = useId();

/**
 * A press. `UiButton` swallows it while locked; at 9999 the counter shakes and asks nothing.
 */
function press() {
  if (props.losses >= MAX_LOSSES) {
    m.shake(frame.value);
    return;
  }
  emit("record");
}

// Not immediate: a first render draws its end state.
watch(() => props.losses, (now, before) => {
  if (now === before)
    return;
  m.roll(count.value, Math.sign(now - before));
  if (now > before) {
    m.pop(icon.value, 1.4);
    m.shake(frame.value);
  }
});
</script>

<template>
  <span
    ref="frame"
    data-loss-counter
    class="inline-flex flex-col items-end gap-1.5"
  >
    <UiTooltip
      v-slot="{ trigger }"
      :text="view.tooltip.text"
      :describes="view.tooltip.describes && !disabled"
      :enabled="!disabled"
    >
      <UiButton
        v-bind="trigger"
        variant="danger"
        size="sm"
        :disabled="locked || disabled"
        :focusable-when-disabled="!disabled"
        :class="[disabled && 'cursor-not-allowed', endsRun !== undefined && 'shadow-[0_3px_0_-1px_var(--color-danger),0_0_0_3px_var(--color-danger)]!']"
        :data-ends-run="endsRun"
        :aria-label="view.label"
        :aria-describedby="endsRun === undefined ? trigger['aria-describedby'] : endsRunId"
        class="gap-1.5! pr-[13px]! pl-[9px]! max-sm:min-w-[60px] max-sm:gap-[5px]! max-sm:pr-3! max-sm:pl-2.5! max-sm:text-base"
        @click="press"
      >
        <span
          ref="icon"
          class="inline-flex"
        >
          <UiIcon
            name="heart_broken"
            size="md"
            fill
          />
        </span>
        <!-- The window clips the roll (R23). -->
        <span class="inline-flex h-5 items-center overflow-hidden">
          <span
            ref="count"
            data-losses
            class="inline-block"
          >{{ losses }}</span>
        </span>
        <!-- The space keeps "31 losses" one phrase in the text, which the name starts with; the flex box draws none. -->
        {{ " " }}
        <span class="font-body text-[12px]/[1] font-[800] max-sm:hidden">{{ view.word }}</span>
      </UiButton>
    </UiTooltip>
    <span
      v-if="total !== undefined"
      data-losses-total
      aria-hidden="true"
      class="font-body text-[12.5px] leading-none [font-weight:var(--font-weight-strong)] whitespace-nowrap text-text-muted max-sm:hidden"
    >{{ t("workspace.row.lossesTotal", { count: total }) }}</span>
    <span
      v-if="endsRun !== undefined"
      :id="endsRunId"
      class="sr-only"
    >{{ t("workspace.reset.endsRun", { run: endsRun }) }}</span>
  </span>
</template>
