import type { Ref, ShallowRef } from "vue";
import type { AnchoredPopoverCloseOptions } from "~/composables/use-anchored-popover";
import { isPhoneWidth } from "~/utils/phone-width";

/** The panel beside the trigger, `useAnchoredPopover`'s: what opens from 640px up. */
interface AnchoredPanel {
  triggerId: string;
  shown: Readonly<Ref<boolean>>;
  open: () => Promise<void>;
  close: (closing: AnchoredPopoverCloseOptions) => void;
}

/** The sheet, `UiSheet`'s `open` and `close`: what opens below 640px. */
interface Sheet {
  open: () => Promise<void>;
  close: () => void;
}

/**
 * The phone's form of `UiMenu` and `UiPopover` (#673): below 640px they open as a sheet from the bottom edge (`UiSheet`
 * `modeless`) instead of the panel beside their trigger. The sheet is mounted at its first opening, so a page of many
 * holds no dialog it never shows. Its own Esc, scrim, close button and swipe close it too, and as a modeless dialog
 * gives no focus back, the trigger takes it where it fell to the page, as on a desktop.
 * @param anchored the panel beside the trigger
 * @param sheet the sheet, once it is mounted
 * @param focusFirst puts the first focus in the sheet once it is open
 * @returns whether the sheet is mounted and open; `expanded`, open in either form; `open`, `close` and `toggle`, in the
 * form the width asks for or the one that is open; and `onSheetClosed`, for the sheet's `closed`
 */
export function usePhoneSheet(anchored: AnchoredPanel, sheet: Readonly<ShallowRef<Sheet | null>>, focusFirst: () => void) {
  const sheetMounted = ref(false);
  const sheetOpen = ref(false);
  const expanded = computed(() => anchored.shown.value || sheetOpen.value);

  /** Opens the sheet, and hands it the first focus. */
  async function openSheet() {
    if (sheetOpen.value)
      return;
    sheetMounted.value = true;
    sheetOpen.value = true;
    await nextTick();
    await sheet.value?.open();
    focusFirst();
  }

  /** Opens as a sheet below 640px, else as the panel beside the trigger. */
  async function open() {
    if (isPhoneWidth())
      await openSheet();
    else
      await anchored.open();
  }

  /**
   * Closes in the form that is open. With `focusTrigger` the trigger takes the focus first, before anything the caller
   * goes on to do.
   * @param closing whether the trigger takes the focus
   */
  function close(closing: AnchoredPopoverCloseOptions) {
    if (!sheetOpen.value) {
      anchored.close(closing);
      return;
    }
    if (closing.focusTrigger)
      document.getElementById(anchored.triggerId)?.focus();
    sheetOpen.value = false;
    sheet.value?.close();
  }

  /** The trigger's click: closes what is open with the focus on the trigger, opens what is closed. */
  function toggle() {
    if (expanded.value)
      close({ focusTrigger: true });
    else
      void open();
  }

  /** The sheet has slid away, however it was closed: where the focus fell to the page, the trigger takes it. */
  function onSheetClosed() {
    sheetOpen.value = false;
    const active = document.activeElement;
    if (!active || active === document.body)
      document.getElementById(anchored.triggerId)?.focus();
  }

  return {
    sheetMounted,
    sheetOpen,
    expanded,
    open,
    close,
    toggle,
    onSheetClosed,
  };
}
