import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { Placement, RowWinners, Winner } from "../players";
import type { SharedPlayer } from "../shared-view";
import { allOn, chipsOn, winnersOn } from "../players";

// The Players on the Overlay (#695, spec #477 story 24; frame 29e): while the Winnie has Players on (#481), its snapshot
// carries the team and who plays what (#685), and while the Owner's settings show them (on by default) each row shows its
// Players' chips under the game, in the order they were put on, or All; a Won row its Winners, faded (#799, #855). A change
// of Players, a Won and an un-win show with the next poll. The chips' fills are the Player colours deepened for 7:1 on
// the Overlay (`--ov-player-N`, 02-tokens.md "Player fills on the Overlay").

/**
 * What the Overlay reads of who plays what: the snapshot's team and assignments, absent while Players is off. Its
 * Challenges are there whether Players is on or off, which tells a snapshot's Winnie from any other object.
 */
export interface OverlayTeamWinnie {
  /** Its Challenges */
  challenges: readonly unknown[];
  /** The team, in the order added */
  players?: readonly SharedPlayer[];
  /** Who plays what, in the order they were put on */
  assignments?: readonly Placement[];
  /** Each Won Challenge's Winners (#799) */
  winners?: readonly Winner[];
}

/** A row's Players: All, or its Players in the order they were put on. */
export interface OverlayRowTeam {
  /** The whole team plays it: the All pill in their place */
  all: boolean;
  /** Its Players; with All the whole team, in the order added, whose colours fill All's disc (#798); none on a Won row */
  players: SharedPlayer[];
  /** A Won row's Winners (#799), faded in place of its Players (#855) */
  winners?: RowWinners;
}

/**
 * Whether the rows carry Players: the Winnie has Players on and a team, or Winners once every Player was removed (#799),
 * and the settings show them. The paging's fit takes the chips' line into a row's height then (`fit.ts`).
 * @param winnie the snapshot's Winnie, or null before the first
 * @param settings the Owner's Overlay settings
 * @returns true when the chips may show
 */
export function overlayShowsPlayers(winnie: OverlayTeamWinnie | null, settings: OverlaySettings): boolean {
  return settings.showPlayers && (!!winnie?.players?.length || !!winnie?.winners?.length);
}

/**
 * Each row's Players: the rows that show chips or All, or a Won row's Winners (#799), by their Challenge's id. None with
 * the switch off or while the Winnie has Players off.
 * @param winnie the snapshot's Winnie
 * @param rows the rows on show: their id, status and All
 * @param settings the Owner's Overlay settings
 * @returns the rows with something to show
 */
export function overlayTeam(
  winnie: OverlayTeamWinnie | null,
  rows: readonly { id: string; status: string; allPlayers?: boolean }[],
  settings: OverlaySettings,
): Map<string, OverlayRowTeam> {
  const team = new Map<string, OverlayRowTeam>();
  if (!winnie || !overlayShowsPlayers(winnie, settings))
    return team;
  const shown = {
    players: [
      ...winnie.players ?? [],
    ],
    challenges: [...rows],
    assignments: [
      ...winnie.assignments ?? [],
    ],
    winners: [
      ...winnie.winners ?? [],
    ],
  };
  for (const row of rows) {
    const winners = winnersOn(shown, row.id);
    if (winners) {
      team.set(row.id, { all: false, players: [], winners });
      continue;
    }
    if (allOn(shown, row.id)) {
      team.set(row.id, { all: true, players: shown.players });
      continue;
    }
    const players = chipsOn(shown, row.id);
    if (players.length)
      team.set(row.id, { all: false, players });
  }
  return team;
}

/**
 * The fill of a Player's chip on the Overlay: their colour deepened until white initials reach 7:1.
 * @param colour the Player's colour index, 0 to 11
 * @returns the CSS value, such as `var(--ov-player-1)` for index 0
 */
export function overlayPlayerFill(colour: number): string {
  return `var(--ov-player-${colour + 1})`;
}
