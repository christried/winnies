/**
 * The tone of a dialog's leading disc beside its title, the same in the modal (`UiModal`) and the sheet (`UiSheet`):
 * Pinned by default, sunken without a lip for the Winnie settings (`quiet`), Cherry for a destructive action, Mist with
 * its 2px ring for Given up, Sky with its lip for the Briefing (`ready`, #766).
 */
export type DiscTone = "pinned" | "quiet" | "destructive" | "mist" | "ready";

/** Each tone's colours and lip, and whether its icon is filled. */
export const DISC_TONES: Record<DiscTone, { classes: string; fill: boolean }> = {
  pinned: { classes: "bg-pinned text-on-accent shadow-[0_4px_0_-1px_var(--color-pinned-lip)]", fill: false },
  quiet: { classes: "bg-surface-sunken text-text", fill: true },
  destructive: { classes: "bg-danger-surface text-danger-text shadow-[0_4px_0_-1px_var(--color-danger)]", fill: true },
  mist: { classes: "bg-gone-surface text-gone-text shadow-[inset_0_0_0_2px_var(--color-gone-border)]", fill: true },
  ready: { classes: "bg-ready text-on-accent shadow-[0_4px_0_-1px_var(--color-ready-lip)]", fill: true },
};

/**
 * The tone a dialog's flags ask for: `quiet` wins, then `destructive`, `mist` and `ready`.
 * @param o the dialog's flags
 * @param o.quiet the Winnie settings' disc
 * @param o.destructive a destructive action's
 * @param o.mist Given up's
 * @param o.ready the Briefing's
 * @returns which of `DISC_TONES` the disc takes
 */
export function discTone(o: { quiet?: boolean; destructive?: boolean; mist?: boolean; ready?: boolean }): DiscTone {
  if (o.quiet)
    return "quiet";
  if (o.destructive)
    return "destructive";
  if (o.mist)
    return "mist";
  return o.ready
    ? "ready"
    : "pinned";
}
