<!-- app/components/ui/drag-handle.vue -->
<script setup lang="ts">
import { triggerAttrs } from "~/utils/tooltip";

// The handoff's `drag-handle` (03-components.md, #421, #422): the `drag_indicator` grip in its 22px column. It is a
// control, a Tab stop with a name and a focus ring; it only says that a pointer took hold of it (`grab`), and the list
// it belongs to does the dragging (`useReorder`) and hears its keys (`data-grip`). As the 6a prototype's grip
// (WorkspaceP6.dc.html) it is "sortable", described by the keys that reorder, and pressed while the keyboard holds its
// row: then it is the Lilac focus colour with the open hand (`pan_tool`). When it shows is its row's: hidden until the
// row is hovered or holds the focus, always on a device that cannot hover.
//
// Its tooltip (#510) says "Drag to reorder", which repeats its name: it describes nothing, so the keyboard hint stays its
// only description. No bubble while its row is dragged or picked up: it would sit in the way of the reorder. The tooltip
// wraps the button in a fragment, so the caller's attributes are bound onto the button by hand.
//
// Off (a Given up Winnie's row, spec #165), it shows at 45 % and takes no pointer, no focus and so no key: nothing
// picks its row up.
//
// Locked (In order once the Run is played, #739, frame 25e, the kit's `grip--locked`), it is a small muted lock that
// takes no pointer and picks nothing up; it keeps its focus, so its tooltip, "Order locked until the Reset", says why.
// The list ignores its keys.
defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{
  /** The accessible name, set as `aria-label`: "Drag to reorder, {game}" */
  label: string;
  /** Its row is being dragged: the cursor is the closed hand */
  held?: boolean;
  /** Its row is picked up with the keyboard: pressed, Lilac, the open hand */
  picked?: boolean;
  /** The id of the element that says how the keyboard reorders */
  describedby?: string;
  /** Off: no drag, no focus, at 45 % */
  disabled?: boolean;
  /** Locked by In order: the lock, no drag, focusable for its tooltip; `label` says so */
  locked?: boolean;
}>(), {
  held: false,
  picked: false,
  describedby: undefined,
  disabled: false,
  locked: false,
});

const emit = defineEmits<{
  /** The main pointer button, a finger or a pen went down on the grip */
  grab: [event: PointerEvent];
}>();

const attrs = useAttrs();

// The tooltip's words: the start of the name, so they do not describe the grip.
const { t } = useI18n();

/**
 * Hands the pointer to the list. The default is prevented, so the drag selects no text; a secondary button is not a
 * grab.
 * @param event the pointer going down
 */
function onPointerDown(event: PointerEvent) {
  if (event.button !== 0 || props.disabled || props.locked)
    return;
  event.preventDefault();
  emit("grab", event);
}
</script>

<template>
  <UiTooltip
    v-slot="{ trigger }"
    :text="locked ? t('workspace.row.orderLocked') : t('workspace.row.drag')"
    :describes="false"
    :enabled="!held && !picked && !disabled"
  >
    <!-- The picked grip's ink is the prototype's literal: white on the light Lilac, cocoa on the dark one. The trigger's
       binding goes first, so the grip's own `aria-describedby` and its pointerdown stand beside it. -->
    <button
      v-bind="triggerAttrs(trigger, attrs)"
      type="button"
      data-grip
      :aria-label="label"
      :aria-roledescription="locked ? undefined : t('workspace.row.sortable')"
      :aria-disabled="locked || undefined"
      :data-locked="locked || undefined"
      :aria-describedby="describedby"
      :aria-pressed="picked"
      :disabled="disabled"
      :data-held="held || undefined"
      class="flex h-9 w-[22px] flex-none touch-none appearance-none items-center justify-center rounded-[8px] border-0 p-0 select-none [&:is(:focus-visible,.is-focus)]:outline-[length:var(--focus-width)] [&:is(:focus-visible,.is-focus)]:outline-offset-[var(--focus-offset)] [&:is(:focus-visible,.is-focus)]:outline-focus [&:is(:focus-visible,.is-focus)]:outline-solid"
      :class="[
        disabled || locked ? 'cursor-not-allowed' : held ? 'cursor-grabbing' : 'cursor-grab',
        picked ? 'bg-focus text-(--p-white) dark:text-(--p-cocoa-900)' : 'bg-transparent text-text-muted',
      ]"
      @pointerdown="onPointerDown"
    >
      <!-- Dimmed on the icon: when the grip shows at all is its row's, on the button. -->
      <UiIcon
        v-if="locked"
        name="lock"
        size="sm"
        :weight="600"
        class="opacity-75"
      />
      <UiIcon
        v-else
        :name="picked ? 'pan_tool' : 'drag_indicator'"
        size="md"
        :class="disabled && 'opacity-45'"
      />
    </button>
  </UiTooltip>
</template>
