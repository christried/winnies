<!-- app/components/ui/drag-handle.vue -->
<script setup lang="ts">
// The handoff's `drag-handle` (03-components.md, #421, #422): the `drag_indicator` grip in its 22px column. It is a
// control, a Tab stop with a name and a focus ring; it only says that a pointer took hold of it (`grab`), and the list
// it belongs to does the dragging (`useReorder`) and hears its keys (`data-grip`). As the 6a prototype's grip
// (WorkspaceP6.dc.html) it is "sortable", described by the keys that reorder, and pressed while the keyboard holds its
// row: then it is the Lilac focus colour with the open hand (`pan_tool`). When it shows is its row's: hidden until the
// row is hovered or holds the focus, always on a device that cannot hover.
withDefaults(defineProps<{
  /** The accessible name, set as `aria-label`: "Drag to reorder, {game}" */
  label: string;
  /** Its row is being dragged: the cursor is the closed hand */
  held?: boolean;
  /** Its row is picked up with the keyboard: pressed, Lilac, the open hand */
  picked?: boolean;
  /** The id of the element that says how the keyboard reorders */
  describedby?: string;
}>(), { held: false, picked: false, describedby: undefined });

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
  <!-- The picked grip's ink is the prototype's literal: white on the light Lilac, cocoa on the dark one. -->
  <button
    type="button"
    data-grip
    :aria-label="label"
    aria-roledescription="sortable"
    :aria-describedby="describedby"
    :aria-pressed="picked"
    :data-held="held || undefined"
    class="flex h-9 w-[22px] flex-none touch-none appearance-none items-center justify-center rounded-[8px] border-0 p-0 select-none [&:is(:focus-visible,.is-focus)]:outline-[length:var(--focus-width)] [&:is(:focus-visible,.is-focus)]:outline-offset-[var(--focus-offset)] [&:is(:focus-visible,.is-focus)]:outline-focus [&:is(:focus-visible,.is-focus)]:outline-solid"
    :class="[
      held ? 'cursor-grabbing' : 'cursor-grab',
      picked ? 'bg-focus text-(--p-white) dark:text-(--p-cocoa-900)' : 'bg-transparent text-text-muted',
    ]"
    @pointerdown="onPointerDown"
  >
    <UiIcon :name="picked ? 'pan_tool' : 'drag_indicator'" size="md" />
  </button>
</template>
