<!-- app/components/ui/menu.vue -->
<script setup lang="ts">
import type { AnchoredPopoverCloseOptions } from "~/composables/use-anchored-popover";
import UiSheet from "~/components/ui/sheet.vue";
import { initialIndex, isTypeAheadKey, moveIndex, typeAheadIndex } from "~/utils/menu-nav";
import { isPhoneWidth } from "~/utils/phone-width";

// The handoff's raised popover (#313, 03-components.md `menu`): a `role="menu"` of `UiMenuItem`s that opens from its
// trigger with R04, closes with R05, moves the focus by the keys of 07-accessibility.md (arrows, Home and End, a letter,
// Esc) and gives it back to the trigger. The caller draws the trigger and binds `trigger` onto it. The `footer` slot
// (#607) holds items that sit below the scrolling list, always in view: the Winnie picker's Create Winnie.
//
// Below 640px it opens as a sheet from the bottom edge instead (#673, `UiSheet` `modeless`, frames 08a to 08e -phone),
// titled by `sheetTitle` or else the heading, whose line then leaves the list. The keys and the choice are the same; the
// sheet's own Esc, scrim, close button and swipe close it too, and the focus goes back to the trigger.
const props = withDefaults(defineProps<{
  /** Which edge of the trigger the menu lines up with: `start` is the left edge (the Winnie picker), `end` the right edge. */
  align?: "start" | "end";
  /** 340px wide instead of 260px (the picker, as the prototype has it). */
  wide?: boolean;
  /** A first line that is text, not an item: every key skips it. */
  heading?: string;
  /** `false` forces the placement fallback; absent means the browser's support for anchor positioning decides. */
  anchored?: boolean;
  /** The menu keeps the side it opened on until it closes, whatever moves under it (the Challenge menu, #501). */
  holdSide?: boolean;
  /** The sheet's title on a phone; absent, the heading is. */
  sheetTitle?: string;
  /** The muted line under the sheet's title on a phone. */
  sheetSubtitle?: string;
}>(), {
  sheetTitle: undefined,
  sheetSubtitle: undefined,
  align: "end",
  wide: false,
  heading: undefined,
  anchored: undefined,
  holdSide: false,
});

const emit = defineEmits<{
  /** The menu opened or closed; one that leaves the page open closes. */
  toggle: [open: boolean];
}>();

const popover = useTemplateRef<HTMLElement>("popover");
const panel = useTemplateRef<HTMLElement>("panel");
const sheetPart = useTemplateRef<InstanceType<typeof UiSheet>>("sheetPart");
const sheetMenu = useTemplateRef<HTMLElement>("sheetMenu");
// The sheet is mounted at its first opening, so a page of many menus holds no dialog it never shows.
const sheetMounted = ref(false);
const sheetOpen = ref(false);

// An item is a `menuitem`, or a `menuitemradio` of a menu that picks one of several (the Profile's sort, #725).
const MENU_ITEMS = "[role=\"menuitem\"], [role=\"menuitemradio\"]";

/**
 * Every item in DOM order, the disabled ones too: the keys skip them by flag, and the flags have to line up with them.
 * @returns the item buttons of the open panel
 */
function items() {
  const root = sheetOpen.value
    ? sheetMenu.value
    : panel.value;
  return [
    ...root?.querySelectorAll<HTMLElement>(MENU_ITEMS) ?? [],
  ];
}

const enabledOf = (list: HTMLElement[]) => list.map(el => !el.matches(":disabled"));

/**
 * The menu's first focus: the marked item, else the first, else the menu itself, so Esc still reaches it.
 * @param el the open menu
 */
function focusInitialItem(el: HTMLElement) {
  const list = items();
  const index = initialIndex(enabledOf(list), list.map(item => item.getAttribute("aria-current") === "true" || item.getAttribute("aria-checked") === "true"));
  (index >= 0
    ? list[index]
    : el)?.focus();
}

// Opening, placing and closing are `useAnchoredPopover`'s, shared with `UiPopover`. The first focus is the menu's own:
// the marked item, else the first, else the panel itself.
const anchored = useAnchoredPopover({
  popover,
  panel,
  align: () => props.align,
  anchored: () => props.anchored,
  holdSide: () => props.holdSide,
  focusFirst: focusInitialItem,
});
const { id, triggerId, shown, placement, anchorStyle, hooks, finish } = anchored;

/** Opens the sheet, a phone's form of the menu, and puts the focus on its first item. */
async function openSheet() {
  if (sheetOpen.value)
    return;
  sheetMounted.value = true;
  sheetOpen.value = true;
  await nextTick();
  await sheetPart.value?.open();
  if (sheetMenu.value)
    focusInitialItem(sheetMenu.value);
}

/**
 * Closes the menu in the form it is open in. With `focusTrigger` the trigger takes the focus first, before anything the
 * caller goes on to do.
 * @param closing whether the trigger takes the focus
 */
function close(closing: AnchoredPopoverCloseOptions) {
  if (!sheetOpen.value) {
    anchored.close(closing);
    return;
  }
  if (closing.focusTrigger)
    document.getElementById(triggerId)?.focus();
  sheetOpen.value = false;
  sheetPart.value?.close();
}

/** Opens the menu: as a sheet below 640px, else as the popover beside its trigger. */
function open() {
  if (isPhoneWidth())
    void openSheet();
  else
    void anchored.open();
}

/** The trigger's click: closes an open menu with the focus on the trigger, opens a closed one. */
function toggle() {
  if (shown.value || sheetOpen.value)
    close({ focusTrigger: true });
  else
    open();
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

const expanded = computed(() => shown.value || sheetOpen.value);
watch(expanded, open => emit("toggle", open));
onBeforeUnmount(() => {
  if (expanded.value)
    emit("toggle", false);
});

// R04's origin is at the trigger (the prototype): 20% for a menu on the trigger's left edge, 90% for one on its right.
const origin = computed(() => props.align === "start"
  ? "20% 0"
  : "90% 0");

/**
 * Moves the focus to the item at `index`; -1 leaves it where it is.
 * @param list the menu's items
 * @param index the one to focus
 */
function focusItem(list: HTMLElement[], index: number) {
  if (index >= 0)
    list[index]?.focus();
}

/**
 * A choice. In the capture phase, so it runs before the item's own handler and the trigger has the focus when that
 * handler starts. A press on the heading, a separator or the padding is no choice.
 * @param event the click, at its target
 */
function onChoose(event: MouseEvent) {
  if ((event.target as Element | null)?.closest(MENU_ITEMS))
    close({ focusTrigger: true });
}

/**
 * The keys of a menu: arrows, Home, End and a letter move the focus, Tab leaves. Enter and Space are the item's own click.
 * @param event the key press, from the focused item or the panel
 */
function onKeydown(event: KeyboardEvent) {
  if (event.key === "Tab") {
    // Not prevented: the Tab goes on from the trigger, which has the focus by now (07-accessibility.md, Focus order).
    // The sheet would keep a Tab inside itself, so there it ends at the trigger.
    if (sheetOpen.value)
      event.preventDefault();
    close({ focusTrigger: true });
    return;
  }
  const list = items();
  const enabled = enabledOf(list);
  const from = list.indexOf(document.activeElement as HTMLElement);
  if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
    event.preventDefault();
    focusItem(list, moveIndex(enabled, from, event.key));
    return;
  }
  if (isTypeAheadKey(event.key, { ctrl: event.ctrlKey, meta: event.metaKey, alt: event.altKey })) {
    event.preventDefault();
    const labels = list.map(el => el.querySelector("[data-menu-label]")?.textContent ?? "");
    focusItem(list, typeAheadIndex(labels, enabled, from, event.key));
  }
}

/**
 * The trigger's ArrowDown, which the platform's menu buttons have and 07-accessibility.md asks for. Enter and Space are its click.
 * @param event the key press on the trigger
 */
function onTriggerKeydown(event: KeyboardEvent) {
  if (event.key !== "ArrowDown")
    return;
  event.preventDefault();
  open();
}

// What the caller binds onto its trigger (`UiIconButton` or `UiButton`, `v-bind="trigger"`): the id the panel is named
// by, the popup's state, and the anchor the menu is placed against. `style` is inline, as it always was: the tooltip
// (#311) joins its own anchor name with this one.
const trigger = computed(() => ({
  "id": triggerId,
  "aria-haspopup": "menu",
  "aria-expanded": expanded.value
    ? "true"
    : "false",
  "aria-controls": id,
  "style": anchorStyle,
  "onClick": toggle,
  "onKeydown": onTriggerKeydown,
}));
</script>

<template>
  <div class="inline-block">
    <!-- The caller draws the trigger and binds `trigger` onto it. -->
    <slot name="trigger" :trigger="trigger" />

    <!-- No `display` on the wrapper: it would override the UA's `:popover-open` rule. The box reset is the UA popover's. -->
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
          role="menu"
          :aria-labelledby="triggerId"
          tabindex="-1"
          class="flex max-h-[min(70vh,26rem)] max-w-[calc(100vw-2rem)] flex-col rounded-xl bg-surface-raised font-body text-text shadow-popover outline-none"
          :class="wide ? 'w-[340px]' : 'w-[260px]'"
          :style="{ transformOrigin: origin }"
          @keydown="onKeydown"
          @click.capture="onChoose"
        >
          <!-- Two parts (#607): the list, which scrolls, and the footer below it, which never does. R04 lifts the items
               of both one by one (`data-menu-part`), inside the list's padding, so no frame of it draws a scrollbar (#570). -->
          <div
            data-menu-part
            data-menu-list
            role="none"
            class="flex min-h-0 flex-col gap-0.5 overflow-y-auto overscroll-contain p-2"
          >
            <div
              v-if="heading"
              role="presentation"
              class="flex-none px-3.5 pt-2 pb-1.5 text-xs [font-weight:var(--font-weight-heavy)] text-text-muted"
            >
              {{ heading }}
            </div>
            <slot />
          </div>
          <!-- The footer's items are the menu's last stops for the keys, and stay in view however far the list scrolls. -->
          <div
            v-if="$slots.footer"
            data-menu-part
            role="none"
            class="flex flex-none flex-col gap-0.5 p-2 pt-0"
          >
            <slot name="footer" />
          </div>
        </div>
      </Transition>
    </div>

    <!-- On a phone: the sheet, with the same two parts; the list scrolls inside it, the footer stays under it. -->
    <UiSheet
      v-if="sheetMounted"
      ref="sheetPart"
      modeless
      :title="sheetTitle ?? heading ?? ''"
      :subtitle="sheetSubtitle"
      @closed="onSheetClosed"
    >
      <div
        ref="sheetMenu"
        role="menu"
        :aria-labelledby="triggerId"
        tabindex="-1"
        class="flex min-h-0 flex-col text-text outline-none"
        @keydown="onKeydown"
        @click.capture="onChoose"
      >
        <div
          data-menu-part
          data-menu-list
          role="none"
          class="flex min-h-0 flex-col gap-0.5 overflow-y-auto overscroll-contain"
        >
          <slot />
        </div>
        <div
          v-if="$slots.footer"
          data-menu-part
          role="none"
          class="flex flex-none flex-col gap-0.5 pt-2.5"
        >
          <slot name="footer" />
        </div>
      </div>
    </UiSheet>
  </div>
</template>
