import type { ShallowRef } from "vue";

/**
 * The change highlight's fade (B01), for both its looks, the Shared View's `SharedHighlight` and the Workspace's
 * `WorkspaceHighlight`: the ring and the chip fade over `--dur-highlight` with `m.highlight` once the highlight is
 * mounted; a remount plays it again. Under reduced motion, and on the server, nothing is animated: the ring and the chip
 * stay, B01's reduced end state, until the next change replaces them.
 * @param ring the gold ring
 * @param chip the chip, absent for the ring alone
 * @param done what follows once the fade has ended: the highlight can go
 * @param sound whether `shared.update` sounds as it appears (the Briefing's card on the Shared View)
 */
export function useChangeHighlight(ring: Readonly<ShallowRef<HTMLElement | null>>, chip: Readonly<ShallowRef<HTMLElement | null>>, done: () => void, sound = false): void {
  const m = useWinniesMotion();

  onMounted(() => {
    const fade = m.highlight(ring.value, { sound });
    m.highlight(chip.value);
    // No fade under reduced motion: the highlight stays. A fade cut short (reduced motion switched on) leaves it too.
    fade?.finished.then(done, () => {});
  });
}
