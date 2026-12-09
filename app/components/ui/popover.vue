<!-- app/components/ui/popover.vue -->
<script setup lang="ts">
import type { AnchoredPopoverCloseOptions } from "~/composables/use-anchored-popover";
import type { MaterialIconName } from "~/utils/material-icons";
import UiSheet from "~/components/ui/sheet.vue";
import { nextFocusIndex } from "~/utils/focus-trap";
import { isPhoneWidth } from "~/utils/phone-width";

// A raised popover that is not a menu (#396): the Share menu's dialog of fields and links, and the theme popover's
// radiogroup plus switch (#397). `UiMenu` is `role="menu"` with the item keys and close-on-choose; this one holds any
// content, keeps the browser's own Tab and arrow keys, and only opens, places and closes. It shares the anchored
// placement of #393 (`app/utils/anchored-popover.ts`) and the R04/R05 motion with `UiMenu`. It closes on a press outside
// and on Esc (the focus back on the trigger); `trapFocus` holds Tab inside it, `closeOnFocusOut` closes it when the focus
// moves elsewhere. The caller draws the trigger and binds `trigger` onto it, and names the panel by `label` or by a
// heading carrying the `titleId` the default slot hands out.
//
// Below 640px it opens as a sheet from the bottom edge instead (#673, `UiSheet` `modeless`, frames 08b and 08c -phone),
// titled by `sheetTitle`: a `dialog` is the sheet itself, named by that title, and the slot's `sheet` tells the content
// to leave its own heading out; a `group` keeps its role and name inside the sheet. `initialFocus` holds there too.
const props = withDefaults(defineProps<{
  /** The panel's role: `dialog` (the Share menu) or `group`. */
  role?: "dialog" | "group";
  /** The panel's accessible name. Absent, the panel is labelled by the element whose id is the slot's `titleId`. */
  label?: string;
  /** Which edge of the trigger the panel lines up with: `start` the left edge, `end` the right edge. */
  align?: "start" | "end";
  /** Tab and Shift+Tab wrap inside the panel; Esc or a press outside is the way out. */
  trapFocus?: boolean;
  /** The panel closes when the focus moves to something outside it and its trigger; the focus stays where it went. */
  closeOnFocusOut?: boolean;
  /** A selector inside the panel that takes the focus on open; absent, or matching nothing, the first tabbable does. */
  initialFocus?: string;
  /** `false` forces the placement fallback; absent means the browser's support for anchor positioning decides. */
  anchored?: boolean;
  /** The sheet's title on a phone. */
  sheetTitle?: string;
  /** The 44px disc before the sheet's title. */
  sheetIcon?: MaterialIconName;
}>(), {
  sheetTitle: undefined,
  sheetIcon: undefined,
  role: "dialog",
  label: undefined,
  align: "end",
  trapFocus: false,
  closeOnFocusOut: false,
  initialFocus: undefined,
  anchored: undefined,
});

const emit = defineEmits<{
  /** The panel opened (`true`) or closed (`false`). */
  toggle: [open: boolean];
}>();

const popover = useTemplateRef<HTMLElement>("popover");
const panel = useTemplateRef<HTMLElement>("panel");
const sheetPart = useTemplateRef<InstanceType<typeof UiSheet>>("sheetPart");
const sheetBody = useTemplateRef<HTMLElement>("sheetBody");
// Mounted at its first opening, so a page holds no dialog it never shows.
const sheetMounted = ref(false);
const sheetOpen = ref(false);

// Opening, placing and closing are `useAnchoredPopover`'s, shared with `UiMenu`. The first focus is the popover's own:
// `initialFocus`, else the first Tab stop, else the panel itself.
const anchoredPopover = useAnchoredPopover({
  popover,
  panel,
  align: () => props.align,
  anchored: () => props.anchored,
  focusFirst(el) {
    const wanted = props.initialFocus
      ? el.querySelector<HTMLElement>(props.initialFocus)
      : null;
    (wanted ?? tabbables()[0] ?? el).focus();
  },
  onToggle: open => emit("toggle", open),
});
const { id, triggerId, shown, placement, anchorStyle, hooks, inside, finish } = anchoredPopover;
const titleId = `${id}-title`;

/**
 * Closes the panel; by default the trigger takes the focus first.
 * @param options whether the trigger takes the focus
 */
function close(options: AnchoredPopoverCloseOptions = { focusTrigger: true }) {
  if (!sheetOpen.value) {
    anchoredPopover.close(options);
    return;
  }
  if (options.focusTrigger)
    document.getElementById(triggerId)?.focus();
  sheetOpen.value = false;
  sheetPart.value?.close();
}

/** Opens the sheet, a phone's form of the popover, with the focus where `initialFocus` asks. */
async function openSheet() {
  if (sheetOpen.value)
    return;
  sheetMounted.value = true;
  sheetOpen.value = true;
  await nextTick();
  await sheetPart.value?.open();
  const wanted = props.initialFocus
    ? sheetBody.value?.querySelector<HTMLElement>(props.initialFocus)
    : null;
  wanted?.focus();
}

/** Opens the panel: as a sheet below 640px, else beside its trigger. */
async function open() {
  if (isPhoneWidth())
    await openSheet();
  else
    await anchoredPopover.open();
}

/** The trigger's click: closes an open panel with the focus on the trigger, opens a closed one. */
function toggle() {
  if (shown.value || sheetOpen.value)
    close({ focusTrigger: true });
  else
    void open();
}

/**
 * The sheet has slid away, however it was closed. A modeless dialog gives no focus back: where the focus fell to the
 * page with it, the trigger takes it, as on a desktop.
 */
function onSheetClosed() {
  sheetOpen.value = false;
  const active = document.activeElement;
  if (!active || active === document.body)
    document.getElementById(triggerId)?.focus();
}

watch(sheetOpen, open => emit("toggle", open));

const origin = computed(() => props.align === "start"
  ? "20% 0"
  : "85% 0");

const TABBABLE = "a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), "
  + "textarea:not([disabled]), [tabindex]:not([tabindex=\"-1\"])";

/**
 * The panel's Tab stops in document order, the rendered ones only.
 * @returns the tabbable elements
 */
function tabbables(): HTMLElement[] {
  return [
    ...panel.value?.querySelectorAll<HTMLElement>(TABBABLE) ?? [],
  ].filter(el => el.getClientRects().length > 0);
}

/**
 * Tab inside a panel that traps the focus wraps at both ends.
 * @param event the key press, from inside the panel
 */
function onKeydown(event: KeyboardEvent) {
  if (event.key !== "Tab" || !props.trapFocus)
    return;
  const list = tabbables();
  event.preventDefault();
  const index = nextFocusIndex(list.length, list.indexOf(document.activeElement as HTMLElement), event.shiftKey);
  (index >= 0
    ? list[index]
    : panel.value)?.focus();
}

/**
 * The focus left the panel: with `closeOnFocusOut`, a move to something outside the panel and the trigger closes it. A
 * move to nothing (the window lost the focus) is no move.
 * @param event the focus leaving an element of the panel
 */
function onFocusout(event: FocusEvent) {
  const to = event.relatedTarget as Node | null;
  if (props.closeOnFocusOut && to && !inside(to))
    close({ focusTrigger: false });
}

// What the caller binds onto its trigger (`v-bind="trigger"`). A `group` panel has no `aria-haspopup` value of its own
// ("true" would mean a menu): its trigger is a disclosure, `aria-expanded` and `aria-controls` only.
const trigger = computed(() => ({
  "id": triggerId,
  "aria-haspopup": props.role === "dialog"
    ? "dialog"
    : undefined,
  "aria-expanded": shown.value || sheetOpen.value
    ? "true"
    : "false",
  "aria-controls": id,
  "style": anchorStyle,
  "onClick": toggle,
}));

defineExpose({
  /** Opens the panel. */
  open,
  /** Closes the panel; by default the trigger takes the focus. */
  close,
});
</script>

<template>
  <div class="inline-block">
    <!-- The caller draws the trigger and binds `trigger` onto it; `open` is the panel's state. -->
    <slot
      name="trigger"
      :trigger="trigger"
      :open="shown || sheetOpen"
    />

    <div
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
        <div
          v-if="shown"
          ref="panel"
          :role="role"
          :aria-label="label"
          :aria-labelledby="label ? undefined : titleId"
          tabindex="-1"
          class="flex max-h-[min(80vh,40rem)] max-w-[calc(100vw-2rem)] flex-col rounded-xl bg-surface-raised font-body text-text shadow-popover outline-none"
          :style="{ transformOrigin: origin }"
          @keydown="onKeydown"
          @focusout="onFocusout"
        >
          <!-- R04 lifts the panel's children 6px into place. Were the panel its own scroll area, the lifted content would
               overflow it for those frames and draw a scrollbar that then snaps away (#570): the scroll area is the one
               child, which rises whole, and the slot inside it stays still. -->
          <div class="min-h-0 overflow-y-auto overscroll-contain rounded-[inherit]">
            <slot
              :title-id="titleId"
              :close="close"
              :sheet="false"
            />
          </div>
        </div>
      </Transition>
    </div>

    <!-- On a phone: the sheet. A group keeps its role and name in it; a dialog is the sheet. -->
    <UiSheet
      v-if="sheetMounted"
      ref="sheetPart"
      modeless
      :title="sheetTitle ?? label ?? ''"
      :icon="sheetIcon"
      @closed="onSheetClosed"
    >
      <div
        ref="sheetBody"
        :role="role === 'group' ? 'group' : undefined"
        :aria-label="role === 'group' ? label : undefined"
        class="text-text"
      >
        <slot
          :title-id="titleId"
          :close="close"
          :sheet="!!sheetTitle"
        />
      </div>
    </UiSheet>
  </div>
</template>
