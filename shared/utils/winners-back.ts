// Un-winning a Challenge puts its Winners back on it as Players, where the Winnie's rules let them (GLOSSARY.md
// Winners, spec #849, #856). The server applies it in the un-win's transaction before it forgets the Winners
// (`putWinnersBack` in `server/db/queries/players.ts`), on every un-win: the Win toggle, the admin edit, and a Counter or
// a Target that reopens the Challenge. The Workspace's prediction of an un-win applies it too
// (`predictUnwonPlayers` in `app/utils/players.ts`), so what the Owner sees matches. A Reset puts nobody back.

/** One of the un-won Challenge's Winners, as the rule reads them. */
export interface BackWinner {
  /** Their Player while on the team; null once removed */
  playerId: string | null;
  /** Whether the Challenge was Won with All */
  all: boolean;
}

/** Where a Winnie's team stands when one of its Challenges is un-won, and its setting. */
export interface WinnersBackTeam<P extends { id: string }> {
  /** "A Player can be on several Challenges at once" (#684) */
  severalAtOnce: boolean;
  /** The Players on the team now */
  players: P[];
  /** Who plays what on its Open Challenges */
  assignments: { challengeId: string; playerId: string }[];
  /** The ids of its Open Challenges marked All */
  all: string[];
}

/** Who goes back on the un-won Challenge. */
export interface WinnersBack<P> {
  /** The Players put back on it, in the record's order */
  players: P[];
  /** Whether All goes back on it */
  all: boolean;
}

/**
 * Who an un-win puts back on its Challenge. A Winner whose Player is still on the team goes back as that Player, under
 * the name they have now, where a Player can be on several Challenges at once, or where that Player stands on the Bench;
 * one on another Challenge under the one-Challenge rule stays there, and a removed one stays gone. A Winning All goes
 * back as All where a Player can be on several Challenges at once, or where the whole team stands on the Bench and no
 * other Challenge has All; a Winnie without Players takes no All.
 * @param challengeId the Challenge that is un-won
 * @param winners its Winners, in the record's order
 * @param team where the Winnie's team stands, and its setting
 * @returns the Players and the All that go back on it
 */
export function winnersBack<P extends { id: string }>(challengeId: string, winners: BackWinner[], team: WinnersBackTeam<P>): WinnersBack<P> {
  const elsewhere = (id: string) => id !== challengeId;
  // Under the one-Challenge rule All on an Open Challenge is every Player on it (#798): nobody stands on the Bench then
  const allElsewhere = team.all.some(elsewhere);
  const playing = new Set(team.assignments.filter(a => elsewhere(a.challengeId)).map(a => a.playerId));
  const onBench = (playerId: string) => !allElsewhere && !playing.has(playerId);

  if (winners.some(w => w.all)) {
    return {
      players: [],
      all: team.players.length > 0 && (team.severalAtOnce || team.players.every(p => onBench(p.id))),
    };
  }

  const byId = new Map(team.players.map(p => [p.id, p]));
  return {
    players: winners.flatMap((w) => {
      const player = w.playerId !== null && byId.get(w.playerId);
      return player && (team.severalAtOnce || onBench(player.id))
        ? [player]
        : [];
    }),
    all: false,
  };
}
