<!-- app/components/ui/popover.vue -->
<script setup lang="ts">
import { anchorPositioningSupported, fallbackPlacement } from "~/utils/anchored-popover";
import { nextFocusIndex } from "~/utils/focus-trap";

// A raised popover that is not a menu (#396): the Share menu's dialog of fields and links, and the theme popover's
// radiogroup plus switch (#397). `UiMenu` is `role="menu"` with the item keys and close-on-choose; this one holds any
// content, keeps the browser's own Tab and arrow keys, and only opens, places and closes. It shares the anchored
// placement of #393 (`app/utils/anchored-popover.ts`) and the R04/R05 motion with `UiMenu`. It closes on a press outside
// and on Esc (the focus back on the trigger); `trapFocus` holds Tab inside it, `closeOnFocusOut` closes it when the focus
// moves elsewhere. The caller draws the trigger and binds `trigger` onto it, and names the panel by `label` or by a
// heading carrying the `titleId` the default slot hands out.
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
}>(), {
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

/** What `close` is told. */
interface CloseOptions {
  /** The trigger takes the focus. */
  focusTrigger: boolean;
}

const id = useId();
const triggerId = `${id}-trigger`;
const titleId = `${id}-title`;

const popover = useTemplateRef<HTMLElement>("popover");
const panel = useTemplateRef<HTMLElement>("panel");

// As in `UiMenu`: the content is mounted only while `shown`, the popover stays in the top layer until R05 has played,
// and `popover="manual"` leaves Esc, a press outside and Tab to this component.
const shown = ref(false);
/** The fixed offsets of a panel placed without anchor positioning. */
interface Placement {
  /** Pixels from the viewport's top edge. */
  top: number;
  /** Pixels from the viewport's left edge. */
  left: number;
}
const fixed = ref<Placement | null>(null);

// The prototype's 12px between trigger and panel, `--space-3`.
const GAP = 12;

const hooks = useMotionTransition({
  enter: (m, el) => m.menuIn(el),
  leave: (m, el) => m.menuOut(el),
});

const placement = computed(() => fixed.value
  ? `position-area:none;margin:0;top:${fixed.value.top}px;left:${fixed.value.left}px`
  : `position-anchor:--${id};position-area:${props.align === "start"
    ? "bottom span-right"
    : "bottom span-left"};position-try-fallbacks:flip-block;margin-block:var(--space-3)`);

const origin = computed(() => props.align === "start"
  ? "20% 0"
  : "85% 0");

const triggerEl = () => document.getElementById(triggerId);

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

const inside = (node: Node | null) => !!node && (!!panel.value?.contains(node) || !!triggerEl()?.contains(node));

/**
 * Esc, anywhere while open: closes and gives the focus back to the trigger. On the window, because the focus can be on
 * `<body>` after a press on the panel's text.
 * @param event the key press
 */
function onWindowKeydown(event: KeyboardEvent) {
  if (event.key !== "Escape" || event.defaultPrevented)
    return;
  event.preventDefault();
  close({ focusTrigger: true });
}

/**
 * A press outside the panel and its trigger closes it and leaves the focus where the press put it. The trigger toggles
 * by its own click.
 * @param event the press
 */
function onPointerdown(event: PointerEvent) {
  if (!inside(event.target as Node | null))
    close({ focusTrigger: false });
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

/** Measures the panel and puts the wrapper beside the trigger, for a browser without anchor positioning. */
function place() {
  const trigger = triggerEl();
  const el = panel.value;
  if (!trigger || !el)
    return;
  const { top, left } = fallbackPlacement(
    trigger.getBoundingClientRect(),
    { width: el.offsetWidth, height: el.offsetHeight },
    { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight },
    { side: "below", align: props.align, gap: GAP },
  );
  fixed.value = { top, left };
}

/** Opens the panel and focuses `initialFocus`, else its first Tab stop, else the panel itself. */
async function open() {
  if (shown.value)
    return;
  if (popover.value && !popover.value.matches(":popover-open"))
    popover.value.showPopover();
  shown.value = true;
  emit("toggle", true);
  window.addEventListener("keydown", onWindowKeydown);
  document.addEventListener("pointerdown", onPointerdown);
  await nextTick();
  const el = panel.value;
  if (!el)
    return;
  el.inert = false;
  if (!(props.anchored ?? anchorPositioningSupported())) {
    place();
    await nextTick();
  }
  const wanted = props.initialFocus
    ? el.querySelector<HTMLElement>(props.initialFocus)
    : null;
  (wanted ?? tabbables()[0] ?? el).focus();
}

/**
 * Closes the panel. With `focusTrigger` the trigger takes the focus first.
 * @param options whether the trigger takes the focus
 */
function close(options: CloseOptions = { focusTrigger: true }) {
  if (!shown.value)
    return;
  if (options.focusTrigger)
    triggerEl()?.focus();
  if (panel.value)
    panel.value.inert = true;
  shown.value = false;
  emit("toggle", false);
  removeListeners();
}

/** After R05: the popover leaves the top layer, unless it opened again meanwhile. */
function finish() {
  if (shown.value)
    return;
  if (popover.value?.matches(":popover-open"))
    popover.value.hidePopover();
}

/** Takes the window's Esc and the document's pointerdown off again: on a close, and on an unmount during the leave. */
function removeListeners() {
  window.removeEventListener("keydown", onWindowKeydown);
  document.removeEventListener("pointerdown", onPointerdown);
}

// What the caller binds onto its trigger (`v-bind="trigger"`). A `group` panel has no `aria-haspopup` value of its own
// ("true" would mean a menu): its trigger is a disclosure, `aria-expanded` and `aria-controls` only.
const trigger = computed(() => ({
  "id": triggerId,
  "aria-haspopup": props.role === "dialog"
    ? "dialog"
    : undefined,
  "aria-expanded": shown.value
    ? "true"
    : "false",
  "aria-controls": id,
  "style": `anchor-name: --${id}`,
  "onClick": () => shown.value
    ? close({ focusTrigger: true })
    : void open(),
}));

onBeforeUnmount(removeListeners);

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
      :open="shown"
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
          class="max-h-[min(80vh,40rem)] max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-xl bg-surface-raised font-body text-text shadow-popover outline-none"
          :style="{ transformOrigin: origin }"
          @keydown="onKeydown"
          @focusout="onFocusout"
        >
          <slot :title-id="titleId" :close="close" />
        </div>
      </Transition>
    </div>
  </div>
</template>
