import { LANDING_TOP, sectionAddress } from "~/utils/landing-sections";

/**
 * A press of one of the Landing's section links (#532): scrolls to the place, smoothly or, under reduced motion, in
 * one jump; moves the focus there; and puts the section's hash in the address, or clears it for Home. The address is
 * replaced, not pushed, so the section links leave no trail for Back. A section's scroll margin keeps it clear of
 * the sticky nav. It reads only the page's own address, so it works wherever the Landing is.
 * @returns the press's handler, given the id the link leads to
 */
export function useSectionLinks() {
  const { motionReduced } = usePreference();

  return function goToSection(anchor: string) {
    const target = document.getElementById(anchor);
    if (!target)
      return;
    const behavior: ScrollBehavior = motionReduced.value
      ? "instant"
      : "smooth";
    if (anchor === LANDING_TOP)
      window.scrollTo({ top: 0, behavior });
    else
      target.scrollIntoView({ behavior, block: "start" });
    target.focus({ preventScroll: true });
    // The router keeps the entry's address in its state too, and writes it back on the next navigation.
    const address = sectionAddress(window.location, anchor);
    history.replaceState({ ...history.state, current: address }, "", address);
  };
}
