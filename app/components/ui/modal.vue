<script lang="ts" setup>
import type { MaterialIconName } from "~/utils/material-icons";
import UiSheet from "~/components/ui/sheet.vue";
import { dialogClosed, dialogOpened, isTopDialog } from "~/utils/dialog-stack";
import { nextFocusIndex, tabbablesIn } from "~/utils/focus-trap";
import { DISC_TONES, discTone } from "~/utils/modal-disc";
import { isPhoneWidth } from "~/utils/phone-width";

const props = defineProps<{
  /** Heading text */
  title: string;
  /** Text on the confirm button, e.g. "Create". Cancel is always present. */
  actionLabel: string;
  /**
   * The action is running. The action button is busy (it ignores presses and shows `busyLabel`), Cancel and the close
   * button are disabled, and Esc and a click on the scrim do nothing. The caller locks its own field (`readonly`): the
   * modal does not know its slot. The exposed `close()` still closes it, because the callers close from inside their request.
   */
  pending?: boolean;
  /** Shown on the action button while `pending`, e.g. "Creating…". */
  busyLabel: string;
  /** When action is destructive, render button in other colour than primary */
  destructive?: boolean;
  /**
   * Given up's look (spec #165, `phone-part5.md` `give-up-modal`): the disc is Mist with its 2px ring, and the action is
   * the plain control colour, since nothing is lost. The safe action takes the first focus, as with `destructive`.
   */
  mist?: boolean;
  /**
   * The last-Life dialog's look (frame 25f, #735): a 600px card, the disc Cherry on its danger surface with a 2px danger
   * ring, and the action the kit's Cocoa `btn--heavy` (`heavy`), weightier than an action and not Delete's danger. The
   * safe action takes the first focus, as with `destructive`.
   */
  heavy?: boolean;
  /**
   * The disc's icon, when it is another than the action's (`heavy`'s broken heart beside an action that restarts).
   */
  discIcon?: MaterialIconName;
  /**
   * The handoff's leading disc beside the title (frames 13 and 14), Pinned or, when `destructive`, Cherry, or Mist when
   * `mist`. The action button leads with the same icon.
   */
  icon?: MaterialIconName;
  /** The Briefing's disc (#766, frame 31b): Sky (`--color-ready`) with its lip, in place of Pinned. */
  ready?: boolean;
  /** The action button's icon, when it is not the disc's: the Briefing dialog's Save leads with `check` (#766). */
  actionIcon?: MaterialIconName;
  /** A muted line under the title, cut with an ellipsis when it is longer than the card (Play this myself!, #489). */
  subtitle?: string;
  /** The prototype's 660px card of a prompt with two columns (Play this myself!, #489) instead of 520px. */
  wide?: boolean;
  /**
   * `wide-settings` (#727, `phone-part7.md`): an 800px card, radius 48, no taller than the viewport less 40px above and
   * below. Its header (a 52px disc on the sunken surface, a 30px title) and its actions stay put, each divided from the
   * body by a 2px line, and only the body scrolls. The Winnie settings dialog's.
   */
  size?: "wide-settings";
  /**
   * The 520px card no taller than the viewport less 64px above and below, its header and actions put and only its body
   * scrolling between them: Create Winnie's, whose Surprise can list 50 Challenges (#714, frame 27d).
   */
  scrolls?: boolean;
  /**
   * The action button is held for one second instead of clicked (`UiHoldButton`, #507), for an action that is hard to
   * take back. Closing the modal ends a running hold.
   */
  hold?: boolean;
  /**
   * With `hold`: asked before a hold starts, false starts none (`UiHoldButton`'s `mayStart`). The Copy dialog checks its
   * name here (#509).
   */
  mayHold?: () => boolean;
  /**
   * Below 640px it opens as the phone's bottom sheet (`UiSheet`, D36, #672): the same title, body and actions, the
   * actions stacked full width with the confirm last. The width is read when it opens.
   */
  sheet?: boolean;
}>();

const emit = defineEmits<{
  /**
   * Confirm button pressed. Does NOT close the modal — that is the parent's job once
   * the mutation resolves. open and close are passed to parent using defineExpose below
   */
  action: [];
  /** The leave has played and the dialog has closed, so the focus is back on what opened it. */
  closed: [];
}>();

defineSlots<{
  /** The body, under the title. */
  default: () => unknown;
  /**
   * Replaces Cancel and the action, for a state that has its own buttons (Create Winnie's Quota: "Got it" alone). The
   * buttons close through the exposed `close()`.
   */
  actions?: () => unknown;
}>();

const dialog = useTemplateRef<HTMLDialogElement>("dialog");
/** This dialog on the page's stack of open dialogs, which gives the top one the keys. */
const stackId = Symbol("modal");
const card = useTemplateRef<HTMLElement>("card");
const titleId = useId();
/** What `UiHoldButton` exposes. */
interface HoldButtonRef {
  /** Ends a running hold without confirming. */
  cancel: () => void;
}
const holdButton = useTemplateRef<HoldButtonRef>("holdButton");
const sheetPart = useTemplateRef<InstanceType<typeof UiSheet>>("sheetPart");
// Opened as a sheet this time: decided by `open()` and kept until the next one.
const asSheet = ref(false);

// The content is mounted only while `shown`. The <dialog> itself stays open until R07 has played: a native `close()`
// takes it out of the top layer at once, and the leave would play on nothing. So `close()` flips the flag, the
// Transition plays the leave, and `finish` closes the dialog after it.
const shown = ref(false);

// The scrim and the card are both inside the Transition's element: the helper waits for every animation the recipe
// creates in that subtree. Under reduced motion the engine creates none and both hooks end at once.
/**
 * The two elements R06 and R07 animate.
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
  enter: (m, el) => m.modalIn(...parts(el)),
  leave: (m, el) => m.modalOut(...parts(el)),
});

/**
 * The card's stops in document order. The close button is last in the DOM, so it is last here too.
 * @returns the tabbable elements that are rendered
 */
function tabbables(): HTMLElement[] {
  return tabbablesIn(card.value);
}

/** The `wide-settings` size: the header and the actions stay put, the body between them scrolls. */
const settingsSize = computed(() => props.size === "wide-settings");
const disc = computed(() => DISC_TONES[discTone({ ...props, quiet: settingsSize.value })]);

/** What the action button is, held or clicked: its look, its icon and its busy state. */
const action = computed(() => ({
  "data-modal-action": "",
  "variant": props.destructive
    ? "danger" as const
    : props.heavy
      ? "heavy" as const
      : props.mist
        ? "secondary" as const
        : "primary" as const,
  "icon": props.actionIcon ?? props.icon,
  "busy": props.pending,
  "busyLabel": props.busyLabel,
}));

/** Where the focus lands when the modal opens: the field that asks for it, else the safe action, else the first stop. */
function focusInitial() {
  const root = card.value;
  if (!root)
    return;
  const target = root.querySelector<HTMLElement>("[autofocus]")
    ?? (props.destructive || props.mist || props.heavy
      ? root.querySelector<HTMLElement>("[data-modal-cancel]")
      : null)
    ?? tabbables()[0];
  target?.focus();
}

/**
 * Esc and Tab, for as long as the modal is open. Esc is ours because the browser's close watcher lets a second Esc close
 * a dialog whose page refused the first (Esc is no user activation), so a busy modal would close on the second press.
 * A prevented keydown stops the native close altogether. Tab is ours because a native modal's Tab can leave for the
 * browser's own UI. The listener is on the window and not on the dialog: after a busy request the focus can be on
 * `<body>`, where a dialog listener never sees the key.
 * @param event the key press
 */
function onKeydown(event: KeyboardEvent) {
  // A dialog opened over this one takes the keys (`dialog-stack.ts`).
  if (!isTopDialog(stackId))
    return;
  // An inner handler that took the key wins.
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
  const stops = tabbables();
  stops[nextFocusIndex(stops.length, stops.indexOf(document.activeElement as HTMLElement), event.shiftKey)]?.focus();
}

/** Every way of closing a person has: Esc, the scrim, Cancel and the close button. None works while busy. */
function requestClose() {
  if (props.pending)
    return;
  close();
}

/** Programmatic, so it never looks at `pending`: the callers close the modal from inside their request. */
function close() {
  if (asSheet.value) {
    holdButton.value?.cancel();
    sheetPart.value?.close();
    return;
  }
  if (!shown.value)
    return;
  // The leave keeps the button in the page for a moment: a hold must not confirm in it.
  holdButton.value?.cancel();
  shown.value = false;
}

/** Opens the dialog, then mounts the content and moves the focus into it. */
async function open() {
  if (props.sheet && isPhoneWidth()) {
    asSheet.value = true;
    await nextTick();
    await sheetPart.value?.open();
    return;
  }
  if (asSheet.value) {
    // Opened as a sheet before, on a narrower window: the dialog comes back first.
    asSheet.value = false;
    await nextTick();
  }
  const el = dialog.value;
  if (!el || shown.value)
    return;
  // `showModal` first and the content after: R06 starts when the frame is inserted, and an animation on a
  // `display: none` subtree is not reliably listed. So the dialog's own focusing steps find nothing, and `focusInitial` does it.
  if (!el.open)
    el.showModal();
  shown.value = true;
  window.addEventListener("keydown", onKeydown);
  dialogOpened(stackId);
  await nextTick();
  focusInitial();
}

/** After the leave: the native close restores the focus to what held it when `showModal` ran, the trigger. */
function finish() {
  // Opened again during the leave: the dialog stays.
  if (shown.value)
    return;
  window.removeEventListener("keydown", onKeydown);
  dialogClosed(stackId);
  dialog.value?.close();
  emit("closed");
}

/** The dialog closed some way we did not start. Idempotent after `finish`. */
function onNativeClose() {
  // `finish` closed it and it was opened again before this event ran.
  if (dialog.value?.open)
    return;
  shown.value = false;
  window.removeEventListener("keydown", onKeydown);
  dialogClosed(stackId);
}

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
  dialogClosed(stackId);
});

/** Moves the focus to the action button: Enter in the Copy dialog's name field goes there instead of submitting (#509). */
function focusAction() {
  if (asSheet.value) {
    sheetPart.value?.focusAction();
    return;
  }
  card.value?.querySelector<HTMLElement>("[data-modal-action]")?.focus();
}

defineExpose({ open, close, focusAction });
</script>

<template>
  <!-- No `display` on the dialog: it would override the UA's `dialog:not([open]) { display: none }`. The grid is the frame's. -->
  <UiSheet
    v-if="asSheet"
    ref="sheetPart"
    :title="title"
    :subtitle="subtitle"
    :icon="discIcon ?? icon"
    :destructive="destructive || heavy"
    :mist="mist"
    :ready="ready"
    :quiet="settingsSize"
    :pending="pending"
    @closed="emit('closed')"
  >
    <slot />
    <template #actions>
      <slot name="actions">
        <UiButton
          data-modal-cancel
          variant="ghost"
          type="button"
          :disabled="pending"
          @click="requestClose"
        >
          {{ $t("ui.modal.cancel") }}
        </UiButton>
        <UiHoldButton
          v-if="hold"
          ref="holdButton"
          v-bind="action"
          :label="actionLabel"
          :may-start="mayHold"
          @confirm="emit('action')"
        />
        <UiButton
          v-else
          v-bind="action"
          @click="emit('action')"
        >
          {{ actionLabel }}
        </UiButton>
      </slot>
    </template>
  </UiSheet>
  <dialog
    v-else
    ref="dialog"
    :aria-labelledby="titleId"
    class="m-0 h-full max-h-none w-full max-w-none overflow-auto border-0 bg-transparent p-0 text-text backdrop:bg-transparent"
    @cancel.prevent="requestClose"
    @close="onNativeClose"
  >
    <Transition
      :css="false"
      v-bind="hooks"
      @after-leave="finish"
    >
      <div v-if="shown" class="relative grid min-h-full place-items-center p-4">
        <div
          data-scrim
          aria-hidden="true"
          class="absolute inset-0 bg-(--color-scrim)"
          @mousedown.prevent
          @click="requestClose"
        />
        <!-- The prototype's card: 520px, radius 40, 26px 28px 28px. Header and close button share the first row. The close
             button is last in the DOM, so last in the tab order (07-accessibility.md), and the grid puts it top right. -->
        <div
          ref="card"
          data-card
          :aria-busy="pending || undefined"
          :class="settingsSize
            ? 'max-h-[calc(100dvh-80px)] max-w-[800px] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-[48px]'
            : [
              heavy ? 'max-w-[600px] rounded-[48px]' : wide ? 'max-w-[660px] rounded-[40px]' : 'max-w-[520px] rounded-[40px]',
              'gap-x-3 gap-y-4 px-7 pt-6.5 pb-7',
              scrolls && 'max-h-[calc(100dvh-128px)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden max-sm:max-h-[calc(100dvh-32px)]',
            ]"
          class="relative grid w-full grid-cols-[minmax(0,1fr)_auto] bg-surface shadow-raised-lg minimal:rounded-[20px] minimal:shadow-popover"
        >
          <div
            class="col-start-1 row-start-1 flex min-w-0 items-start"
            :class="settingsSize ? 'gap-4 pt-7 pb-3 pl-8 max-sm:pl-6' : 'gap-3.5'"
          >
            <!-- The reference's disc: 48px, a lip of 4px. A title of one line sits on its middle, a longer one wraps beside it.
                 The settings size's is 52px on the sunken surface, without a lip (frame 20a). In Minimal (frames 26b and 26g)
                 every disc is 44px, sunken, its icon muted, and the card has 20px corners and the soft shadow. -->
            <span
              v-if="discIcon ?? icon"
              data-modal-disc
              aria-hidden="true"
              class="flex flex-none items-center justify-center rounded-full minimal:size-11 minimal:bg-surface-sunken minimal:text-text-muted minimal:shadow-well"
              :class="[settingsSize || ready || heavy ? 'size-[52px]' : 'size-12', disc.classes]"
            >
              <UiIcon
                :name="(discIcon ?? icon)!"
                size="lg"
                :weight="settingsSize || heavy ? 600 : 700"
                :fill="disc.fill"
              />
            </span>
            <div class="flex min-w-0 flex-1 flex-col gap-px" :class="icon && !subtitle && 'mt-1.5'">
              <h2
                :id="titleId"
                class="m-0 min-w-0 [font-family:var(--font-display)] [font-weight:var(--font-weight-display)] [text-wrap:pretty] [overflow-wrap:anywhere]"
                :class="settingsSize ? 'text-[30px] leading-[1.25]' : 'text-[25px] leading-[1.4]'"
              >
                {{ title }}
              </h2>
              <!-- The prototype's subtitle (SharedViewP6.dc.html, `pSub`): 700 15px/1.4, muted, one line; on a phone it wraps, so a long name is not lost. -->
              <p
                v-if="subtitle"
                class="m-0 font-body text-[15px] leading-[1.4] font-bold [overflow-wrap:anywhere] text-text-muted"
              >
                <UiClippedText
                  :text="subtitle"
                  in-broadcast
                  class="max-sm:whitespace-normal"
                />
              </p>
            </div>
          </div>
          <!-- The settings size's body scrolls between two 2px lines, which stay put with the header and the actions. -->
          <div
            class="col-span-2 row-start-2 flex min-w-0 flex-col gap-2 text-md leading-body [text-wrap:pretty] text-text-muted"
            :class="settingsSize
              ? 'min-h-0 overflow-y-auto overscroll-contain border-y-2 border-border px-8 max-sm:px-6'
              : scrolls && '-mx-7 -my-1 min-h-0 overflow-y-auto overscroll-contain px-7 py-1'"
          >
            <slot />
          </div>
          <!-- The actions wrap where they do not fit side by side: at 390px a long action ("Delete and complete") would
               push Cancel off the card (#430). -->
          <div
            class="col-span-2 row-start-3 flex flex-wrap justify-end gap-2.5"
            :class="settingsSize && 'items-center px-8 pt-4 pb-6 max-sm:px-6'"
          >
            <slot name="actions">
              <UiButton
                data-modal-cancel
                variant="ghost"
                type="button"
                :disabled="pending"
                @click="requestClose"
              >
                {{ $t("ui.modal.cancel") }}
              </UiButton>
              <UiHoldButton
                v-if="hold"
                ref="holdButton"
                v-bind="action"
                :label="actionLabel"
                :may-start="mayHold"
                @confirm="emit('action')"
              />
              <UiButton
                v-else
                v-bind="action"
                @click="emit('action')"
              >
                {{ actionLabel }}
              </UiButton>
            </slot>
          </div>
          <UiIconButton
            class="col-start-2 row-start-1 self-start"
            :class="settingsSize && 'mt-7 mr-8 max-sm:mr-6'"
            icon="close"
            :label="$t('common.close')"
            variant="ghost"
            size="sm"
            :disabled="pending"
            @click="requestClose"
          />
        </div>
      </div>
    </Transition>
  </dialog>
</template>
