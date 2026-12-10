import type { PlaceTarget, PlayerPlace, ShownPlayer } from "~/utils/players";
import { PENDING_PLAYER, useWinnieStore } from "~/stores/winnies";
import { placeSentence } from "~/utils/live-sentences";
import { benchOf, chipsOn, placeOf } from "~/utils/players";

/**
 * Who plays what on the shown Winnie (#683, spec #481), for the Bench and the rows: the team, the Players on the Bench
 * and on each Challenge, the Open Challenges Put on… lists in the list's order, and `put`, which puts a Player somewhere
 * and says so in the live region ("Lars is on Elden Ring."). A Given up Winnie takes no change (`still`).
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
    players: players.value,
    challenges: winnie.value?.challenges ?? [],
    assignments: winnie.value?.assignments ?? [],
  }));
  const places = computed<PlayerPlace[]>(() => winnieStore.challenges
    .filter(challenge => challenge.status !== "won")
    .map(challenge => ({ id: challenge.id, game: challenge.game, spec: challenge.spec ?? "" })));
  const bench = computed(() => benchOf(team.value));
  const still = computed(() => winnie.value?.givenUpAt != null);

  /**
   * Puts a Player on a Challenge or on the Bench, and says where.
   * @param playerId who, by id
   * @param target the Challenge's id, or `"bench"`
   */
  function put(playerId: string, target: PlaceTarget) {
    const player = players.value.find(p => p.id === playerId);
    if (!player || still.value)
      return;
    const game = target === "bench"
      ? null
      : places.value.find(place => place.id === target)?.game;
    if (game === undefined)
      return;
    void winnieStore.assignPlayer(playerId, target);
    announce(placeSentence(t, player.name, game));
  }

  return {
    /** The team, in the order the Players were added. */
    players,
    /** The Open Challenges, in the list's order. */
    places,
    /** The Players on no Open Challenge. */
    bench,
    /** Nothing takes a change: the Winnie is Given up. */
    still,
    /**
     * The Players on a Challenge, in the order they were put on.
     * @param challengeId whose
     * @returns them; none on a Won one
     */
    chipsOf: (challengeId: string) => chipsOn(team.value, challengeId),
    /**
     * Where a Player stands.
     * @param playerId who
     * @returns their Challenge's id, or null on the Bench
     */
    placeOf: (playerId: string) => placeOf(team.value, playerId),
    put,
  };
}
