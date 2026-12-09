<!-- app/components/ui/note-button.vue -->
<script setup lang="ts">
import { NOTE_PREVIEW_DELAY_MS } from "~/utils/note-button";

// The handoff's `note-button` and its `note-popover` (03-components.md, frames 09a and 09b; #581): the button on a row
// whose Challenge has a Note, and the popover that shows it. A mouse resting on the button previews the note after
// 300 ms (04-motion "Challenge notes"), and leaving the button closes the preview. A click, a tap, Enter or Space pins it
// open; a second one, Esc or a press outside closes it, Esc with the focus back on the button. Focus alone opens nothing
// (spec #566 story 20). It is built on the popovers' shared `useAnchoredPopover` (#393, #396): R04 in, R05 out, the
// placement under the button. The focus stays on the button while the note shows: the popover holds no control, and the
// button's name carries the note. Opening it, previewed or pinned, says the note in the page's polite live region
// (`useLiveRegion`, spec #566 story 21), so a screen reader hears it without moving there. The note is the Owner's plain text, drawn as text with its line breaks kept and long
// words wrapped, never as HTML and never translated.
//
// Two looks. `workspace` (frame 09a, #581) is the Owner's row's 30px round button and a plain panel. `broadcast` (frame
// 09b, #582) is the Shared View's: a pill with the icon and the word "Note", gold while its note shows, and a panel with
// an arrow towards the button and, while pinned, a close button. Neither names the Owner (spec #566, #184): the note is
// the panel's only text.
//
// Off (a Given up Winnie's row, spec #165, where Notes stand still too), it shows at 45 % with the not-allowed cursor
// (#726) and opens nothing.
defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{
  /** The note, as the Owner wrote it. */
  note: string;
  /** The button's accessible name, e.g. "Note: {note}". */
  label: string;
  /** The Workspace's round button (09a) or the Shared View's pill (09b). */
  variant?: "workspace" | "broadcast";
  /** `broadcast`: the pill's visible word, e.g. "Note". */
  word?: string;
  /** `broadcast`: the name of a pinned note's close button, e.g. "Close note". */
  closeLabel?: string;
  /** Off: no preview, no pin, at 45 %. */
  disabled?: boolean;
}>(), {
  variant: "workspace",
  word: "",
  closeLabel: "",
  disabled: false,
});

const broadcast = computed(() => props.variant === "broadcast");

const popover = useTemplateRef<HTMLElement>("popover");
const panel = useTemplateRef<HTMLElement>("panel");
const attrs = useAttrs();

const anchoredPopover = useAnchoredPopover({
  popover,
  panel,
  align: () => "start",
  anchored: () => undefined,
  // The arrow points at the button from the side measured at the opening: a flip while open would leave it pointing away.
  holdSide: () => broadcast.value,
  // The focus stays on the button: there is nothing to reach inside.
  focusFirst: () => {},
});
const { id, triggerId, shown, side, placement, anchorStyle, hooks, finish } = anchoredPopover;

// Pinned: opened by a click, so leaving the button keeps it. A preview is open but not pinned.
const pinned = ref(false);
let previewTimer: ReturnType<typeof setTimeout> | undefined;

const { announce } = useLiveRegion();

/**
 * Shows the note, and says it when it was not showing yet.
 * @param pin whether it stays when the pointer leaves the button
 */
function show(pin: boolean) {
  const opening = !shown.value;
  pinned.value = pin;
  void anchoredPopover.open();
  if (opening)
    announce(props.note);
}

/** Stops a preview that has not shown yet. */
function cancelPreview() {
  clearTimeout(previewTimer);
  previewTimer = undefined;
}

/**
 * A mouse rests on the button: the note shows after the delay. A finger or a pen opens it by its tap.
 * @param event the pointer entering the button
 */
function onPointerenter(event: PointerEvent) {
  if (event.pointerType !== "mouse" || shown.value || props.disabled)
    return;
  cancelPreview();
  previewTimer = setTimeout(() => {
    previewTimer = undefined;
    show(false);
  }, NOTE_PREVIEW_DELAY_MS);
}

/** The mouse left the button: a preview closes, a pinned note stays. */
function onPointerleave() {
  cancelPreview();
  if (shown.value && !pinned.value)
    anchoredPopover.close({ focusTrigger: false });
}

/** A click, a tap, Enter or Space: pins a closed or previewed note, closes a pinned one. */
function onClick() {
  cancelPreview();
  if (shown.value && pinned.value) {
    anchoredPopover.close({ focusTrigger: true });
    return;
  }
  show(true);
}

/** The pinned note's close button: closes it with the focus back on the note button. */
function onClose() {
  anchoredPopover.close({ focusTrigger: true });
}

onBeforeUnmount(cancelPreview);

// The pill's look (09b): raised, with the keyline and its lip; gold with cocoa ink while its note shows, as the change
// highlight's chip. The Workspace's (09a): a 30px sunken disc.
const buttonClass = computed(() => {
  if (!broadcast.value)
    return "size-7.5 justify-center rounded-full bg-surface-sunken p-0 text-text shadow-[inset_0_0_0_var(--border-thin)_var(--color-border)] hover:bg-control";
  const pill = "h-8 gap-[5px] rounded-2xl pr-3 pl-2 font-body text-[13px]/none font-[800] whitespace-nowrap shadow-[0_0_0_2px_var(--color-keyline),0_3px_0_1px_var(--color-keyline)]";
  return shown.value
    ? `${pill} bg-highlight-gold text-(--p-cocoa-900)`
    : `${pill} bg-surface-raised text-text`;
});
</script>

<template>
  <span class="inline-flex">
    <button
      :id="triggerId"
      type="button"
      data-note-button
      :aria-label="label"
      :aria-expanded="shown ? 'true' : 'false'"
      :aria-controls="id"
      :disabled="disabled"
      :style="anchorStyle"
      class="flex flex-none items-center border-0 focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-2 focus-visible:outline-focus focus-visible:outline-solid disabled:opacity-45"
      :class="[buttonClass, disabled ? 'cursor-not-allowed' : 'cursor-pointer']"
      v-bind="attrs"
      @pointerenter="onPointerenter"
      @pointerleave="onPointerleave"
      @click="onClick"
    >
      <UiIcon
        name="sticky_note_2"
        size="sm"
        fill
      /><template v-if="broadcast">{{ word }}</template>
    </button>

    <span
      :id="id"
      ref="popover"
      popover="manual"
      class="[inset:auto] m-0 w-fit overflow-visible border-0 bg-transparent p-0"
      :style="placement"
    >
      <Transition
        :css="false"
        v-bind="hooks"
        @after-leave="finish"
      >
        <!-- 09b's panel: the arrow towards the button, the note, and a pinned note's close button. -->
        <span
          v-if="shown && broadcast"
          ref="panel"
          role="note"
          data-note-popover
          class="relative flex w-max max-w-[min(35rem,calc(100vw-2rem))] items-start gap-3 rounded-[26px] bg-surface-raised py-3.5 pr-3 pl-4 text-left text-text shadow-[0_0_0_3px_var(--color-keyline),0_7px_0_1px_var(--color-keyline),0_24px_40px_-16px_var(--color-drop)]"
          :class="side === 'top' ? 'mb-1.5' : 'mt-1.5'"
          :style="{ transformOrigin: side === 'top' ? '10% 100%' : '10% 0' }"
        >
          <span
            data-note-arrow
            aria-hidden="true"
            class="absolute left-[25px] size-[22px] rotate-45 rounded-[4px] bg-surface-raised"
            :class="side === 'top'
              ? '-bottom-3 shadow-[3px_3px_0_0_var(--color-keyline)]'
              : '-top-3 shadow-[-3px_-3px_0_0_var(--color-keyline)]'"
          />
          <span
            data-note-text
            class="relative min-w-0 flex-1 self-center font-body text-[17px] leading-normal [font-weight:var(--font-weight-strong)] [text-wrap:pretty] [overflow-wrap:anywhere] whitespace-pre-line"
          >{{ note }}</span>
          <UiIconButton
            v-if="pinned"
            class="relative flex-none"
            icon="close"
            variant="ghost"
            size="sm"
            :label="closeLabel"
            @click="onClose"
          />
        </span>
        <span
          v-else-if="shown"
          ref="panel"
          role="note"
          data-note-popover
          class="block w-max max-w-[min(35rem,calc(100vw-2rem))] rounded-[26px] bg-surface-raised py-3.5 pr-3 pl-4 text-left font-body text-[17px] leading-normal [font-weight:var(--font-weight-strong)] [text-wrap:pretty] [overflow-wrap:anywhere] whitespace-pre-line text-text shadow-[0_0_0_3px_var(--color-keyline),0_7px_0_1px_var(--color-keyline),0_24px_40px_-16px_var(--color-drop)]"
          style="transform-origin: 10% 0"
        >{{ note }}</span>
      </Transition>
    </span>
  </span>
</template>
