<script lang="ts" setup>
import type { MaterialIconName } from "~/utils/material-icons";
import { dialogClosed, dialogOpened, isTopDialog } from "~/utils/dialog-stack";
import { firstStop, nextFocusIndex, tabbablesIn } from "~/utils/focus-trap";
import { keyboardInset } from "~/utils/keyboard-inset";
import { DISC_TONES, discTone } from "~/utils/modal-disc";
import { sheetDragOffset, swipeCloses } from "~/utils/sheet-swipe";

// The handoff's `sheet` (phone-part1.md, D36; #672): the kit's surface docked to the bottom edge, full width, its top
// corners 30px, a 40 × 5 grabber, over the scrim. On a phone it holds what a `menu` or a `modal` holds on a desktop.
// The header has an optional 44px icon disc, the title in the display face at 22px (it wraps on whole words), an
// optional subtitle and the 44px close. The body scrolls inside the sheet when it is taller than the screen; the sheet is
// at most 800px tall. The actions stack full width, in the order they come, so the caller puts the confirm last, nearest
// the thumb. Esc, the scrim, the close button and a swipe down on the grabber close it; the focus is trapped as in
// `UiModal`, and goes back to what opened it. It slides in with R06's timing (`m.sheetIn`) and out with `m.sheetOut`;
// under Reduce motion it appears and goes at once.
//
// It is a dialog in its own right, for a menu that becomes a sheet on a phone, and `UiModal` opens as one below 640px
// when asked (`sheet`). The caller decides when it shows: the sheet has no breakpoint of its own.
//
// A menu or a popover that opens as a sheet (`UiMenu`, `UiPopover`, #673) opens it `modeless`: the page behind is not
// made inert, so what a choice does at once, such as Rename putting the caret into the Winnie's name while the sheet still
// slides away, reaches the page. The scrim still takes every press, and Tab still stays in the sheet. It is then a
// `popover="manual"` box with the dialog's role, not a `<dialog>`: a non-modal dialog is not in the top layer, and the
// menu's card (the Winnie summary's) would hold it under the nav.
const props = defineProps<{
  /** The title */
  title: string;
  /** A muted line under the title */
  subtitle?: string;
  /** The leading disc beside the title, Pinned or, when `destructive`, Cherry, Mist when `mist`, sunken when `quiet` */
  icon?: MaterialIconName;
  /** The disc in the danger colours; the safe action takes the first focus */
  destructive?: boolean;
  /** Given up's disc: Mist with its 2px ring (`UiModal`'s `mist`); the safe action takes the first focus */
  mist?: boolean;
  /** The Briefing's disc: Sky with its lip (`UiModal`'s `ready`, 31b-phone) */
  ready?: boolean;
  /** The Winnie settings' disc: on the sunken surface, without a lip (`UiModal`'s `wide-settings`, 20a-phone) */
  quiet?: boolean;
  /** Busy: the close button is disabled, and Esc, the scrim and a swipe do nothing */
  pending?: boolean;
  /** Opened without making the page inert: a menu's or a popover's sheet (#673) */
  modeless?: boolean;
}>();

const emit = defineEmits<{
  /** The leave has played and the dialog has closed, so the focus is back on what opened it. */
  closed: [];
}>();

defineSlots<{
  /** The body, under the header; it scrolls inside the sheet */
  default: () => unknown;
  /** The actions, stacked full width under the body, the confirm last */
  actions?: () => unknown;
}>();

const dialog = useTemplateRef<HTMLElement>("dialog");
const disc = computed(() => DISC_TONES[discTone(props)]);

/**
 * Whether the dialog, or the modeless sheet's popover, is up.
 * @param el the root
 * @returns true while it shows
 */
function isUp(el: HTMLElement) {
  return props.modeless
    ? el.matches(":popover-open")
    : (el as HTMLDialogElement).open;
}
const card = useTemplateRef<HTMLElement>("card");
const titleId = useId();

// As in `UiModal`: the <dialog> stays open until the leave has played, the content is mounted only while `shown`.
const shown = ref(false);

// The on-screen keyboard (#674): a phone's browser shrinks only the visual viewport for it, so the frame is padded by
// what lies out of sight above and below. The sheet stays docked to the keyboard's top edge, no taller than what is left,
// and its body scrolls behind its header and actions: the field and the actions stay in sight.
const inset = ref({ top: 0, bottom: 0 });
/** Reads the two viewports again. */
function measureKeyboard() {
  const visual = window.visualViewport;
  if (!visual)
    return;
  inset.value = keyboardInset({
    layoutHeight: window.innerHeight,
    visualHeight: visual.height,
    visualTop: visual.offsetTop,
  });
}
/** Follows the visual viewport while the sheet is open. */
function watchKeyboard() {
  measureKeyboard();
  window.visualViewport?.addEventListener("resize", measureKeyboard);
  window.visualViewport?.addEventListener("scroll", measureKeyboard);
}
/** Stops following it. */
function unwatchKeyboard() {
  window.visualViewport?.removeEventListener("resize", measureKeyboard);
  window.visualViewport?.removeEventListener("scroll", measureKeyboard);
  inset.value = { top: 0, bottom: 0 };
}

/**
 * The two elements the slide animates.
 * @param el the Transition's element
 * @returns the scrim and the card
 */
function parts(el: HTMLElement) {
  return [
    el.querySelector<HTMLElement>("[data-scrim]")!,
    el.querySelector<HTMLElement>("[data-card]")!,
  ] as const;
}
const hooks = useMotionTransition({
  enter: (m, el) => m.sheetIn(...parts(el)),
  leave: (m, el) => m.sheetOut(...parts(el)),
});

/** Where the focus lands when the sheet opens: the field that asks for it, else the first stop (`firstStop`). */
function focusInitial() {
  const root = card.value;
  if (!root)
    return;
  const target = root.querySelector<HTMLElement>("[autofocus]")
    ?? (props.destructive || props.mist
      ? root.querySelector<HTMLElement>("[data-modal-cancel]")
      : null)
    ?? firstStop(tabbablesIn(root));
  // Without the scroll a focus brings: the card is still below the edge while it slides in, and the dialog would scroll
  // to it and leave the sheet short of the bottom edge.
  target?.focus({ preventScroll: true });
}

/** This sheet on the page's stack of open dialogs, which gives the top one the keys. */
const stackId = Symbol("sheet");

/**
 * Esc and Tab while the sheet is open, on the window for the reasons `UiModal` gives.
 * @param event the key press
 */
function onKeydown(event: KeyboardEvent) {
  // A dialog opened over this one takes the keys (`dialog-stack.ts`).
  if (!isTopDialog(stackId))
    return;
  if (event.defaultPrevented)
    return;
  if (event.key === "Escape") {
    event.preventDefault();
    requestClose();
    return;
  }
  if (event.key !== "Tab")
    return;
  event.preventDefault();
  const stops = tabbablesIn(card.value);
  stops[nextFocusIndex(stops.length, stops.indexOf(document.activeElement as HTMLElement), event.shiftKey)]?.focus();
}

/** Every way of closing a person has: Esc, the scrim, the close button and the swipe. None works while busy. */
function requestClose() {
  if (props.pending)
    return;
  close();
}

/** Programmatic, so it never looks at `pending`. */
function close() {
  if (!shown.value)
    return;
  shown.value = false;
}

/** Opens the dialog, then mounts the content and moves the focus into it. */
async function open() {
  const el = dialog.value;
  if (!el || shown.value)
    return;
  if (!isUp(el)) {
    if (props.modeless)
      el.showPopover();
    else
      (el as HTMLDialogElement).showModal();
  }
  shown.value = true;
  window.addEventListener("keydown", onKeydown);
  dialogOpened(stackId);
  watchKeyboard();
  await nextTick();
  focusInitial();
}

/** After the leave: the native close gives the focus back to the trigger. */
function finish() {
  if (shown.value)
    return;
  window.removeEventListener("keydown", onKeydown);
  dialogClosed(stackId);
  unwatchKeyboard();
  const el = dialog.value;
  if (el && props.modeless && isUp(el))
    el.hidePopover();
  else if (el && !props.modeless)
    (el as HTMLDialogElement).close();
  emit("closed");
}

/** The dialog closed some way we did not start. */
function onNativeClose() {
  if (dialog.value && isUp(dialog.value))
    return;
  shown.value = false;
  window.removeEventListener("keydown", onKeydown);
  dialogClosed(stackId);
  unwatchKeyboard();
}

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
  dialogClosed(stackId);
  unwatchKeyboard();
});

// The swipe on the grabber: the card follows the finger down, and a swipe far or quick enough closes the sheet
// (`swipeCloses`); a shorter one lets it go back to the bottom edge.
/** A press on the grabber, while it lasts. */
interface Drag {
  /** The pointer that went down */
  id: number;
  /** Where it went down, in px from the top of the window */
  y: number;
  /** When it went down, as the event's time stamp in ms */
  at: number;
}
let drag: Drag | null = null;

/**
 * A finger, a pen or the mouse goes down on the grabber.
 * @param event the press
 */
function onGrabStart(event: PointerEvent) {
  if (props.pending)
    return;
  drag = { id: event.pointerId, y: event.clientY, at: event.timeStamp };
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
}

/**
 * The press moves: the card follows it down.
 * @param event the pointer moving
 */
function onGrabMove(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.id || !card.value)
    return;
  card.value.style.transform = `translateY(${sheetDragOffset(event.clientY - drag.y)}px)`;
}

/**
 * The press ends: the sheet closes, or goes back.
 * @param event the release
 */
function onGrabEnd(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.id)
    return;
  const swipe = {
    dy: event.clientY - drag.y,
    height: card.value?.offsetHeight ?? 0,
    ms: event.timeStamp - drag.at,
  };
  drag = null;
  if (swipeCloses(swipe)) {
    // The leave slides it on from where the finger let go.
    requestClose();
    return;
  }
  if (card.value)
    card.value.style.transform = "";
}

/** The press was taken away (the browser started its own gesture): the sheet goes back. */
function onGrabCancel() {
  drag = null;
  if (card.value)
    card.value.style.transform = "";
}

/** Moves the focus to the action marked `data-modal-action` (Enter in the Copy dialog's name field, #509). */
function focusAction() {
  card.value?.querySelector<HTMLElement>("[data-modal-action]")?.focus();
}

defineExpose({
  open,
  close,
  focusAction,
  /** The docked card: what counts as inside the sheet. */
  card,
});
</script>

<template>
  <component
    :is="modeless ? 'div' : 'dialog'"
    ref="dialog"
    :role="modeless ? 'dialog' : undefined"
    :popover="modeless ? 'manual' : undefined"
    :aria-labelledby="titleId"
    data-sheet-dialog
    class="m-0 h-full max-h-none w-full max-w-none overflow-clip border-0 bg-transparent p-0 text-text backdrop:bg-transparent"
    :class="modeless && '[inset:0]'"
    @cancel.prevent="requestClose"
    @close="onNativeClose"
  >
    <Transition
      :css="false"
      v-bind="hooks"
      @after-leave="finish"
    >
      <div
        v-if="shown"
        class="relative flex h-full flex-col justify-end"
        :style="{ paddingTop: `${inset.top}px`, paddingBottom: `${inset.bottom}px` }"
      >
        <div
          data-scrim
          aria-hidden="true"
          class="absolute inset-0 bg-(--color-scrim)"
          @mousedown.prevent
          @click="requestClose"
        />
        <div
          ref="card"
          data-card
          data-sheet
          :aria-busy="pending || undefined"
          class="relative flex max-h-[min(800px,calc(100%-24px))] w-full flex-col rounded-t-[30px] bg-surface pb-[max(16px,env(safe-area-inset-bottom))] shadow-raised-lg minimal:rounded-t-[20px] minimal:[box-shadow:0_0_0_1px_var(--color-border),0_-12px_36px_-10px_var(--color-drop-strong)]"
        >
          <!-- The grabber: 40 × 5 on a strip tall enough for a thumb. The swipe is its own, so the strip pans nothing. -->
          <div
            data-sheet-grabber
            aria-hidden="true"
            class="flex h-6 flex-none touch-none items-center justify-center"
            @pointerdown="onGrabStart"
            @pointermove="onGrabMove"
            @pointerup="onGrabEnd"
            @pointercancel="onGrabCancel"
          >
            <span class="h-[5px] w-10 rounded-full bg-border" />
          </div>
          <!-- The header: disc, title and subtitle; the close button sits at its right, last in the DOM and so last in the
               tab order (07-accessibility.md). -->
          <div class="flex-none pr-16 pb-3 pl-4">
            <div class="flex min-w-0 items-center gap-3">
              <span
                v-if="icon"
                data-modal-disc
                aria-hidden="true"
                class="flex size-11 flex-none items-center justify-center rounded-full minimal:bg-surface-sunken minimal:text-text-muted minimal:shadow-well"
                :class="disc.classes"
              >
                <UiIcon
                  :name="icon"
                  size="md"
                  :weight="quiet ? 600 : 700"
                  :fill="disc.fill"
                />
              </span>
              <div class="flex min-w-0 flex-1 flex-col gap-px">
                <h2
                  :id="titleId"
                  class="m-0 min-w-0 [font-family:var(--font-display)] text-[22px] leading-[1.3] [font-weight:var(--font-weight-display)] [text-wrap:pretty] [overflow-wrap:normal]"
                >
                  {{ title }}
                </h2>
                <p
                  v-if="subtitle"
                  class="m-0 font-body text-[14px] leading-[1.4] font-bold [overflow-wrap:anywhere] text-text-muted"
                >
                  {{ subtitle }}
                </p>
              </div>
            </div>
          </div>
          <div class="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-4 pb-1 text-md leading-body [text-wrap:pretty] text-text-muted">
            <slot />
          </div>
          <div
            v-if="$slots.actions"
            data-sheet-actions
            class="flex flex-none flex-col gap-2.5 px-4 pt-3 [&_:is(button,a)]:w-full"
          >
            <slot name="actions" />
          </div>
          <!-- The button's own `relative` would win over a class here: the wrapper places it. -->
          <span class="absolute top-6 right-3 flex">
            <UiIconButton
              class="size-11!"
              icon="close"
              :label="$t('common.close')"
              variant="ghost"
              size="sm"
              :disabled="pending"
              @click="requestClose"
            />
          </span>
        </div>
      </div>
    </Transition>
  </component>
</template>
