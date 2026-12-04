import type { Ref } from "vue";

// How long a copy button reads "Copied!" (#187).
const COPIED_MS = 2000;

/**
 * A Copy link's behaviour (#442, R31), shared by the Shared View's Copy link and the Changelog's link to a release
 * (#466). A copy that worked reads "Copied!" for 2 s: the button's icon morphs and six sparks fly from it, with no toast
 * (the engine plays neither under Reduce motion). A copy the clipboard refuses shows the link in the caller's field,
 * selects it and shakes the button; the caller then tells the page, whose sticky error toast names the key to press
 * (`clipboardBlockedMessage`). Each caller draws its own button and field.
 * @param field the element that shows the link once the clipboard refused, drawn while `refused` is true
 * @returns the two states and the copy
 */
export function useCopyLink(field: Readonly<Ref<HTMLElement | null>>) {
  const copied = ref(false);
  const refused = ref(false);
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;
  const m = useWinniesMotion();

  /** Selects the field's text, to be copied by hand. */
  function selectLink() {
    const selection = window.getSelection();
    if (!field.value || !selection)
      return;
    const range = document.createRange();
    range.selectNodeContents(field.value);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  /**
   * Copies a link.
   * @param url the absolute link
   * @param button the button pressed, which plays R31 or shakes
   * @returns true when the clipboard took it, false when it refused and the link is selected in the field
   */
  async function copy(url: string, button: HTMLElement | null): Promise<boolean> {
    try {
      // Not available outside a secure context
      if (!navigator.clipboard)
        throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(url);
    }
    catch {
      refused.value = true;
      await nextTick();
      selectLink();
      m.shake(button);
      return false;
    }
    refused.value = false;
    copied.value = true;
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => (copied.value = false), COPIED_MS);
    await nextTick();
    // The icon is an `<svg>`; the recipe only animates it, which an SVG element does as an HTML one does.
    m.morph(button?.querySelector("svg") as unknown as HTMLElement | null);
    m.burst("resp", button, {
      n: 6,
      shapes: ["spark"],
      colors: ["var(--p-butter-300)", "var(--p-white)", "var(--p-pink-150)"],
      size: 14,
      spread: 80,
      up: false,
      gravity: 0,
    });
    return true;
  }

  onBeforeUnmount(() => clearTimeout(copiedTimer));

  return {
    /** The last copy worked, for 2 s: the button reads "Copied!". */
    copied: readonly(copied),
    /** The clipboard refused: the field shows the link. */
    refused: readonly(refused),
    copy,
  };
}
