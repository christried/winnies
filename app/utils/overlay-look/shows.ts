import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayRowChallenge } from "../overlay-card";
import type { OverlayLook } from "./look";
import { NO_LOOK } from "./look";

// What shows (#689, spec #477 stories 15 to 23, 28, 29; frame 29e): each part of the card on or off. A part that is off
// is left out of the card's and its rows' templates, and leaves no gap; the rows tighten without their Challenge Timers
// (66 to 58 px, Faces 48 to 42, 10 to 8 px apart at M). A Note never shows on the Overlay, whatever is on. Winniebert
// (#694) and the Players (#695) read their switches the same way.

/** Which parts one row of the card shows. */
export interface OverlayRowParts {
  /** The Face with its badge */
  face: boolean;
  /** The Pinned marker before the game: a Pinned Challenge that is not Won, as the Workspace's tape */
  pin: boolean;
  /** The Win Condition's line under the game, or null for none */
  condition: string | null;
  /** The Losses pill: the Winnie tracks them */
  losses: boolean;
  /** The Counter's well: the Challenge has a Target */
  counter: boolean;
  /** The Challenge Timer */
  timer: boolean;
  /** The row is tighter: no Challenge Timer */
  tight: boolean;
}

/**
 * Which parts a row shows by the Owner's settings and what the Challenge has.
 * @param challenge what the row shows: its Win Condition, whether it is Pinned and Won, its Target
 * @param settings the Owner's choices of what shows, or the defaults
 * @param trackLosses whether its Winnie tracks Losses (#620)
 * @returns which of the Face, the Pinned marker, the Win Condition, the pills and the Challenge Timer show
 */
export function overlayRowParts(challenge: OverlayRowChallenge, settings: OverlaySettings, trackLosses: boolean): OverlayRowParts {
  return {
    face: settings.showFaces,
    pin: settings.showPinned && challenge.pinned && challenge.status !== "won",
    condition: settings.showConditions && challenge.spec
      ? challenge.spec
      : null,
    losses: settings.showLosses && trackLosses,
    counter: settings.showCounters && challenge.target > 0,
    timer: settings.showTimers,
    tight: !settings.showTimers,
  };
}

/**
 * What the frame needs besides the templates: `data-ov-tight` while the rows are tighter, which a placement that lays
 * the rows out differently (the sidebar's two lines, #690) reads.
 * @param settings the Overlay settings
 * @returns the frame's attributes
 */
export function showsLook(settings: OverlaySettings): OverlayLook {
  return settings.showTimers
    ? NO_LOOK
    : {
        attrs: { "data-ov-tight": "" },
        vars: {},
      };
}
