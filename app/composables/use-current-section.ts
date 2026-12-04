import { currentSection } from "~/utils/changelog";

/** Where the reader reads, as a share of the viewport's height from its top (the prototype's band is 25 to 35%). */
const READING_LINE = 0.3;

/**
 * The section the reader is in (#466, the Changelog's rail): the id of the last section whose top has passed the
 * reading line, or the last one once the page is scrolled to its end. It follows the window's scroll and size, once a
 * frame. On the server, and before the first measure, it is the first section.
 * @param anchors the sections' ids, in the page's order
 * @returns the current section's id, or null without sections
 */
export function useCurrentSection(anchors: () => readonly string[]) {
  const current = ref<string | null>(anchors()[0] ?? null);
  let frame = 0;

  /** Measures the sections and moves the mark. */
  function measure() {
    frame = 0;
    const ids = anchors();
    const tops = ids.map(id => document.getElementById(id)?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY);
    const root = document.documentElement;
    const atEnd = root.scrollTop > 0 && Math.ceil(root.scrollTop + window.innerHeight) >= root.scrollHeight - 2;
    current.value = ids[currentSection(tops, window.innerHeight * READING_LINE, atEnd)] ?? null;
  }

  /** Measures on the next frame, once however often it is asked. */
  function schedule() {
    if (!frame)
      frame = requestAnimationFrame(measure);
  }

  onMounted(() => {
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    measure();
  });
  onBeforeUnmount(() => {
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    cancelAnimationFrame(frame);
  });
  watch(anchors, schedule);

  return readonly(current);
}
