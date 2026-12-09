<!-- app/components/ui/sheet.vue -->
<script setup lang="ts">
import type { MaterialIconName } from "~/utils/material-icons";
import { sheetPull, swipeCloses } from "~/utils/sheet";

// The handoff's `sheet` (#673; 03-components.md, December 2026; frames 08a to 08e -phone): the kit's surface docked to
// the bottom edge at the full width, `30px 30px 0 0`, with a 40 × 5 grabber, over the scrim. Below 640px it holds what a
// menu or a popover holds on a desktop (`UiMenu`, `UiPopover`). It only draws, slides and reports: the caller owns the
// open state, the focus and the keys, and closes it on `close`, which the scrim, the close button and a swipe down on
// the grabber ask for. Header: an optional 44px icon disc, the title in the display face at 22px (wrapping on whole
// words), an optional subtitle, the 44px close button. The body scrolls inside the sheet, which is at most 800px tall.
//
// The surface is a modal dialog named by its title (`role`, `labelledby` and `label` change that: a popover's group).
// Motion: `m.sheetIn` and `m.sheetOut`, R06's timing as a slide (04-motion-and-sound.md, December 2026), at once under
// Reduce motion. A finger on the grabber pulls the sheet down with it; let go from 80px it closes, else it springs back.
const props = withDefaults(defineProps<{
  /** Whether the sheet is up. */
  open: boolean;
  /** The title in the header. */
  title?: string;
  /** A muted line under the title. */
  subtitle?: string;
  /** The 44px disc before the title. */
  icon?: MaterialIconName;
  /** The id the title carries, when the caller names its panel by it; without a title, the content's heading that has it. */
  titleId?: string;
  /** The surface's role. */
  role?: "dialog" | "group";
  /** The surface's accessible name, where no title names it. */
  label?: string;
}>(), {
  title: undefined,
  subtitle: undefined,
  icon: undefined,
  titleId: undefined,
  role: "dialog",
  label: undefined,
});

const emit = defineEmits<{
  /** The scrim, the close button or a swipe down asked to close. */
  close: [];
  /** The sheet has slid away. */
  afterLeave: [];
}>();

const surface = useTemplateRef<HTMLElement>("surface");
const ownTitleId = useId();
const headingId = computed(() => props.titleId ?? ownTitleId);
// Named by `label`, else by its title, else by the heading of the content that carries `titleId`.
const labelledBy = computed(() => props.label || (!props.title && !props.titleId)
  ? undefined
  : headingId.value);

/**
 * The two elements the slide animates.
 * @param el the Transition's element
 * @returns the scrim and the surface
 */
function parts(el: HTMLElement) {
  return [
    el.querySelector<HTMLElement>("[data-sheet-scrim]"),
    el.querySelector<HTMLElement>("[data-sheet]"),
  ] as const;
}
const hooks = useMotionTransition({
  enter: (m, el) => m.sheetIn(...parts(el)),
  leave: (m, el) => m.sheetOut(...parts(el)),
});

// The swipe on the grabber: where the finger went down, and how far the sheet follows it.
const swipeStart = ref<number | null>(null);
const pull = ref(0);

/**
 * A finger (or a pointer) takes the grabber.
 * @param event the pointer going down
 */
function onGrab(event: PointerEvent) {
  if (event.button !== 0)
    return;
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  swipeStart.value = event.clientY;
  pull.value = 0;
}

/**
 * The sheet follows the finger down, never up.
 * @param event the pointer moving
 */
function onMove(event: PointerEvent) {
  if (swipeStart.value !== null)
    pull.value = sheetPull(swipeStart.value, event.clientY);
}

/** The finger lets go: a long pull closes the sheet, a short one springs back. */
function onRelease() {
  if (swipeStart.value === null)
    return;
  swipeStart.value = null;
  if (swipeCloses(pull.value))
    emit("close");
  else
    pull.value = 0;
}

watch(() => props.open, (open) => {
  if (open)
    pull.value = 0;
});

defineExpose({
  /** The docked surface: what counts as inside the sheet. */
  surface,
});
</script>

<template>
  <!-- `appear`: a menu mounts its sheet in the same tick it opens it. -->
  <Transition
    appear
    :css="false"
    v-bind="hooks"
    @after-leave="emit('afterLeave')"
  >
    <div
      v-if="open"
      class="fixed inset-0 flex flex-col justify-end"
    >
      <div
        data-sheet-scrim
        aria-hidden="true"
        class="absolute inset-0 bg-(--color-scrim)"
        @mousedown.prevent
        @click="emit('close')"
      />
      <div
        ref="surface"
        data-sheet
        :role="role"
        :aria-modal="role === 'dialog' ? 'true' : undefined"
        :aria-label="label"
        :aria-labelledby="labelledBy"
        tabindex="-1"
        class="relative flex max-h-[min(800px,calc(100dvh-24px))] w-full flex-col gap-2.5 rounded-t-[30px] bg-surface px-4 pt-2 pb-[max(20px,env(safe-area-inset-bottom))] font-body text-text [box-shadow:0_-12px_40px_-8px_var(--color-drop-strong),inset_0_2px_0_var(--color-rim)] outline-none"
        :style="pull ? { translate: `0 ${pull}px` } : undefined"
      >
        <!-- The grabber's bar is 40 × 5; the strip around it is what a finger takes. -->
        <div
          data-grabber
          aria-hidden="true"
          class="-mx-4 -mt-2 flex h-6 flex-none cursor-grab touch-none justify-center pt-2"
          @pointerdown="onGrab"
          @pointermove="onMove"
          @pointerup="onRelease"
          @pointercancel="onRelease"
        >
          <span class="h-[5px] w-10 rounded-pill bg-border" />
        </div>

        <!-- The close button's room is kept on the right: it is drawn there, but last in the DOM. -->
        <div class="-mt-1.5 flex min-h-11 min-w-0 flex-none items-start gap-3 pe-12 pt-0.5 pb-1">
          <span
            v-if="icon"
            aria-hidden="true"
            class="flex size-11 flex-none items-center justify-center rounded-full bg-surface-sunken text-text shadow-well"
          >
            <UiIcon
              :name="icon"
              size="md"
              fill
            />
          </span>
          <div class="flex min-w-0 flex-1 flex-col gap-0.5 self-center">
            <h2
              v-if="title"
              :id="headingId"
              class="m-0 [font-family:var(--font-display)] text-[22px] leading-[1.25] [font-weight:var(--font-weight-display)] text-balance [overflow-wrap:break-word] text-text"
            >
              {{ title }}
            </h2>
            <p
              v-if="subtitle"
              class="m-0 truncate text-sm leading-[1.4] font-semibold text-text-muted"
            >
              {{ subtitle }}
            </p>
          </div>
        </div>

        <div class="flex min-h-0 flex-col">
          <slot />
        </div>

        <!-- Last in the DOM, so last in the tab order and never the first focus, as the modal's (07-accessibility.md). -->
        <UiIconButton
          icon="close"
          :label="$t('common.close')"
          variant="ghost"
          size="sm"
          class="absolute! end-3 top-[18px] [--icon-btn-sm:44px]"
          @click="emit('close')"
        />
      </div>
    </div>
  </Transition>
</template>
