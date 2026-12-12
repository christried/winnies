import type { WinnieState } from "../../shared/utils/winnie-state";

/** A person's own choice on a Briefing (spec #763): opened or folded by them, or none. Not stored: it lasts until reload. */
export type BriefingChoice = "open" | "folded" | null;

/**
 * The fold rule of a Briefing (#766, spec #763), on the Workspace and the Shared View alike: open while the Winnie is
 * Not started, folded once it has started (Running, Paused, Given up or Complete). A person's own choice wins; without
 * one the rule applies live, so a Winnie that starts while they watch folds it.
 * @param state the Winnie state now
 * @param choice what the person chose, or null
 * @returns whether the Briefing shows open
 */
export function briefingOpen(state: WinnieState, choice: BriefingChoice): boolean {
  if (choice !== null)
    return choice === "open";
  return state === "not-started";
}
