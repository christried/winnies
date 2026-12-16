import type { OverlayCardWinnie, OverlayRowChallenge } from "../overlay-card";
import type { PagingRow } from "../overlay-paging";
import type { ProfileOrderWinnie } from "../profile-winnies";
import { profileOrder } from "../profile-winnies";

// Which Winnie the Overlay settings' preview shows (#688, spec #477 stories 5 to 7).

/** A Winnie of the Owner's list (`GET /api/winnies`), as the preview's picker reads it. */
export interface PreviewChoice extends ProfileOrderWinnie {
  id: string;
  name: string;
  /** The Share Link's code, whose snapshot the preview draws: the Overlay's own payload */
  shareCode: string;
}

/** The Winnie the preview draws: the chosen one as its Overlay's snapshot carries it, or the Example run's sample. */
export type PreviewWinnie = Omit<OverlayCardWinnie, "challenges"> & { challenges: (OverlayRowChallenge & PagingRow)[] };

/**
 * The Winnie the preview shows: the one picked on this page; else the one this device's Workspace had open last (its
 * selection cookie); else the most recently played (the Profile's order, a Running one first); else none, and the
 * preview shows the Example run's sample.
 * @param winnies the Owner's Winnies, in any order
 * @param current the id this device's Workspace had open last, if any
 * @param picked the id picked in the preview's picker, if any
 * @returns one of `winnies`, or null for the sample
 */
export function previewWinnie<T extends PreviewChoice>(winnies: readonly T[], current: string | null, picked: string | null = null): T | null {
  const byId = (id: string | null) => (id === null
    ? undefined
    : winnies.find(winnie => winnie.id === id));
  return byId(picked) ?? byId(current) ?? profileOrder(winnies)[0] ?? null;
}
