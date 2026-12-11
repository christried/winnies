import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import { OVERLAY_SIZE_SCALE } from "../../../shared/schemas/overlay-settings";

// How many of the Overlay's rows fit the 1920 × 1080 source (#688, Chris on the design #744: a page holds the chosen
// count or what fits, whichever is less; `08-open-questions.md` "Rows per page vs screen height"). Worked out from the
// hand-off's lengths of the Overlay at M (`frames/kit/winnies-kit.css`, the `.ov` pieces), each times the size's scale,
// inside the source's height less the two 48 px safe margins, which do not scale. The card is taken at its tallest: the
// Winnie's name on two lines, the page dots under the rows (the cap only matters with more than one page). A game is
// taken on one line: a page of games long enough to wrap can still run past the top margin.
//
// The parts each later ticket builds are in it already, from the hand-off: the rows that tighten without their
// Challenge Timers (#689), the Win Condition's line (#689), the sidebar's two-line rows (#690), the size (#690),
// Winniebert in the header (#694) and the Players' chips under the game (#695).

/** The source's height less the two 48 px safe margins. */
const ROOM = 1080 - 2 * 48;

/** The kit's lengths of the Overlay at M, in px. */
const M = {
  /** The card's padding, top and bottom (`.ov`) */
  pad: 22,
  /** Between the card's parts: header, Total Timer, rows, dots (`.ov`) */
  gap: 14,
  /** The Winnie's name on two lines (`.ov-name`: 28 px at 1.38) */
  name: 2 * 28 * 1.38,
  /** The progress pill (`.ov-prog`) */
  progress: 44,
  /** Winniebert's part of the header's line: 77 px less the 34 he pokes above and 8 below (`.ov-bert`) */
  winniebert: 77 - 34 - 8,
  /** The Total Timer's well (`.ov-total`) */
  total: 96,
  /** The page dots (`.ov-dots`) */
  dots: 20,
  /** A row's least height, and with the Challenge Timers off (`.ov-row`, `.ov--tight`) */
  row: { min: 66, tight: 58 },
  /** A row's padding, top and bottom: in a corner, tight, in the sidebar */
  rowPad: { corner: 8, tight: 5, sidebar: 10 },
  /** Between the rows, and with the Challenge Timers off */
  rowGap: { normal: 10, tight: 8 },
  /** The game on one line (`.ov-title`: 26 px at 1.4) */
  game: 26 * 1.4,
  /** The Win Condition's line and the 2 px above it (`.ov-cond`: 17 px at 1.35, `.ov-game`'s gap) */
  condition: 2 + 17 * 1.35,
  /** The Players' chips and the 6 px above them (`.ov-players`: 34 px chips, 4 px margin, `.ov-game`'s gap) */
  players: 2 + 4 + 34,
  /** The sidebar row's second line, its pills and its timer, and the 6 px above it */
  sidebarLine: 6 + 40,
};

/** What of the Winnie on show changes the rows' height. */
export interface FitWinnie {
  /** Its rows carry their Players' chips: it has Players on, and the settings show them */
  players: boolean;
}

/**
 * How tall a row is at M.
 * @param settings the Overlay settings
 * @param winnie the Winnie on show
 * @returns the height in px
 */
function rowHeight(settings: OverlaySettings, winnie: FitWinnie): number {
  const sidebar = settings.placement.startsWith("sidebar");
  const pad = sidebar
    ? M.rowPad.sidebar
    : settings.showTimers
      ? M.rowPad.corner
      : M.rowPad.tight;
  const game = M.game
    + (settings.showConditions ? M.condition : 0)
    + (winnie.players ? M.players : 0);
  const content = 2 * pad + game + (sidebar ? M.sidebarLine : 0);
  return Math.max(settings.showTimers ? M.row.min : M.row.tight, content);
}

/**
 * How tall the card is at M without its rows: the padding, the header, the Total Timer, the dots and the gaps between.
 * @param settings the Overlay settings
 * @returns the height in px
 */
function chromeHeight(settings: OverlaySettings): number {
  const header = Math.max(
    settings.showName ? M.name : 0,
    settings.showProgress ? M.progress : 0,
    settings.showWinniebert ? M.winniebert : 0,
  );
  const parts = [
    header,
    settings.showTotal ? M.total : 0,
    M.dots,
  ].filter(height => height > 0);
  // The rows are one more part, with a gap of their own.
  return 2 * M.pad + parts.reduce((sum, height) => sum + height, 0) + parts.length * M.gap;
}

/**
 * How many rows fit the source at the settings' size and with their parts.
 * @param settings the Overlay settings
 * @param winnie the Winnie on show
 * @returns at least 1
 */
export function rowsThatFit(settings: OverlaySettings, winnie: FitWinnie): number {
  const room = ROOM / OVERLAY_SIZE_SCALE[settings.size] - chromeHeight(settings);
  const gap = settings.showTimers ? M.rowGap.normal : M.rowGap.tight;
  // n rows take n × row + (n − 1) × gap.
  return Math.max(1, Math.floor((room + gap) / (rowHeight(settings, winnie) + gap)));
}
