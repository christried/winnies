import type { PlaceChange, PlayerPlace, ShownPlayer } from "~/utils/players";
import { PENDING_PLAYER, useWinnieStore } from "~/stores/winnies";
import { allPlaceSentence, offSentence, placeSentence } from "~/utils/live-sentences";
import { ALL, allOn, benchOf, chipsOn, placesOf, winnersOn } from "~/utils/players";

/**
 * Who plays what on the shown Winnie (#683, #684, spec #481), for the Bench and the rows: the team, the Players on the
 * Bench and on each Challenge, All, each Won Challenge's Winners (#799), the Open Challenges Put on… lists in the list's
 * order, and `put`, which puts a Player
 * or All somewhere and says so in the live region ("Lars is on Elden Ring."). A Given up Winnie takes no change
 * (`givenUp`).
 * @returns the team and its places, and `put`
 */
export function useTeam() {
  const winnieStore = useWinnieStore();
  const { t } = useI18n();
  const { announce } = useLiveRegion();
  const winnie = computed(() => winnieStore.currentWinnie);

  const players = computed<ShownPlayer[]>(() => (winnie.value?.players ?? []).map(player => ({
    ...player,
    pending: player.id.startsWith(PENDING_PLAYER),
  })));
  const team = computed(() => ({
    severalAtOnce: winnie.value?.severalAtOnce ?? false,
    players: players.value,
    challenges: winnie.value?.challenges ?? [],
    assignments: winnie.value?.assignments ?? [],
    winners: winnie.value?.winners ?? [],
  }));
  const places = computed<PlayerPlace[]>(() => winnieStore.challenges
    .filter(challenge => challenge.status !== "won")
    .map(challenge => ({ id: challenge.id, game: challenge.game, spec: challenge.spec ?? "" })));
  const bench = computed(() => benchOf(team.value));
  const colours = computed(() => players.value.map(p => p.colour));
  const givenUp = computed(() => winnie.value?.givenUpAt != null);
  const several = computed(() => team.value.severalAtOnce);

  /**
   * What the live region says of a put.
   * @param who a Player's id, or `ALL`
   * @param change where to, and how
   * @returns the sentence, or null when the put names nothing it knows
   */
  function sentence(who: string, change: PlaceChange): string | null {
    const { target, mode } = change;
    const game = target === "bench"
      ? null
      : places.value.find(place => place.id === target)?.game;
    if (game === undefined)
      return null;
    if (who === ALL)
      return allPlaceSentence(t, game, game !== null && mode !== "remove");
    const name = players.value.find(p => p.id === who)?.name;
    if (name === undefined)
      return null;
    if (game === null || mode !== "remove")
      return placeSentence(t, name, game);
    // Off one Challenge: back on the Bench unless they stand on another
    return placesOf(team.value, who).some(id => id !== target)
      ? offSentence(t, name, game)
      : placeSentence(t, name, null);
  }

  /**
   * Puts a Player or All on a Challenge or on the Bench, or takes them off one, and says where.
   * @param who a Player's id, or `ALL`
   * @param change where to, and how
   */
  function put(who: string, change: PlaceChange) {
    if (givenUp.value)
      return;
    const said = sentence(who, change);
    if (said === null)
      return;
    void winnieStore.assignPlayer(who, change);
    announce(said);
  }

  return {
    /** The team, in the order the Players were added. */
    players,
    /** The team's colours, in the order the Players were added: All's disc (#798). */
    colours,
    /** The Open Challenges, in the list's order. */
    places,
    /** The Players on no Open Challenge: none while All is on one under the one-Challenge rule (#798). */
    bench,
    /** Nothing takes a change: the Winnie is Given up. */
    givenUp,
    /** "A Player can be on several Challenges at once". */
    several,
    /** The All seat shows: the team has 2 Players or more. */
    showAll: computed(() => players.value.length >= 2),
    /**
     * The Players on a Challenge, in the order they were put on.
     * @param challengeId whose
     * @returns them; none on a Won one
     */
    chipsOf: (challengeId: string) => chipsOn(team.value, challengeId),
    /**
     * Whether a Challenge shows All.
     * @param challengeId which
     * @returns true on an Open one marked All
     */
    allOn: (challengeId: string) => allOn(team.value, challengeId),
    /**
     * A Won Challenge's Winners (#799): its greyed chips or greyed All.
     * @param challengeId which
     * @returns them; none on an Open one
     */
    winnersOf: (challengeId: string) => winnersOn(team.value, challengeId),
    /**
     * Where a Player or All stands.
     * @param who a Player's id, or `ALL`
     * @returns the Open Challenges' ids; none on the Bench
     */
    placesOf: (who: string) => placesOf(team.value, who),
    put,
  };
}
