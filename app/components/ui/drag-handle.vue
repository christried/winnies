<!-- app/components/ui/drag-handle.vue -->
<script setup lang="ts">
// The handoff's `drag-handle` (03-components.md, #421): the `drag_indicator` grip in its 22px column. It is a control,
// so it has a name and a focus ring; it only says that a pointer took hold of it (`grab`), and the list it belongs to
// does the dragging (`useReorder`). When it shows is its row's: hidden until the row is hovered or holds the focus,
// always on a device that cannot hover. Picking up and moving with the keyboard is #422's.
withDefaults(defineProps<{
  /** The accessible name, set as `aria-label`: "Drag to reorder, {game}" */
  label: string;
  /** Its row is being dragged: the cursor is the closed hand */
  held?: boolean;
}>(), { held: false });

const emit = defineEmits<{
  /** The main pointer button, a finger or a pen went down on the grip */
  grab: [event: PointerEvent];
}>();

/**
 * Hands the pointer to the list. The default is prevented, so the drag selects no text; a secondary button is not a
 * grab.
 * @param event the pointer going down
 */
function onPointerDown(event: PointerEvent) {
  if (event.button !== 0)
    return;
  event.preventDefault();
  emit("grab", event);
}
</script>

<template>
  <button
    type="button"
    :aria-label="label"
    :data-held="held || undefined"
    class="flex h-9 w-[22px] flex-none touch-none appearance-none items-center justify-center rounded-[8px] border-0 bg-transparent p-0 text-text-muted select-none [&:is(:focus-visible,.is-focus)]:outline-[length:var(--focus-width)] [&:is(:focus-visible,.is-focus)]:outline-offset-[var(--focus-offset)] [&:is(:focus-visible,.is-focus)]:outline-focus [&:is(:focus-visible,.is-focus)]:outline-solid"
    :class="held ? 'cursor-grabbing' : 'cursor-grab'"
    @pointerdown="onPointerDown"
  >
    <UiIcon name="drag_indicator" size="md" />
  </button>
</template>
