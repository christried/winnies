<script setup lang="ts">
import type { ChallengeRow } from "~/stores/winnies";
import { winsByCount } from "~/utils/win-motion";

// The Challenge row's Counter (#417): `UiCounter` named after the game, on the store. A step or a typed count shows at
// once by the server's rule (`countedChallenge`: clamped, reaching the Target wins, dropping below it un-wins) and is
// saved once the clicking stops (`useCounterPersist`); a typed count is saved at once. The count that reaches the Target
// wins the Challenge as Mark Won does (spec #603): it asks the row for C01 before the row shows it Won (`won`).
const props = defineProps<{
  /** The Challenge this Counter counts for */
  challenge: ChallengeRow;
  /** Its Winnie is Given up: the Counter is off (spec #165). */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  /** The count reaches the Target and wins the Challenge, before the row shows it: the row's C01 and its hold. Never a count past it. */
  won: [];
}>();

const winnieStore = useWinnieStore();

const { schedule, flush } = useCounterPersist(props.challenge.id);

/**
 * Shows a count at once and queues its save. A count that changes nothing is not saved.
 * @param count the count asked for, not clamped
 * @returns whether anything changed
 */
function apply(count: number) {
  const shown = props.challenge;
  const next = countedChallenge(shown, count);
  if (next.count === shown.count && next.status === shown.status)
    return false;

  if (winsByCount(shown, next))
    emit("won");
  winnieStore.replaceChallenge({
    ...shown,
    ...next,
  });
  // A Counter change plays a Gauntlet's Run, as on the server (#739)
  if (winnieStore.currentWinnie)
    predictPlayed(winnieStore.currentWinnie);
  schedule(next.count, shown);
  return true;
}

/**
 * Takes a typed count and saves it straight away: the intent is complete.
 * @param count the whole number typed
 */
async function set(count: number) {
  if (apply(count))
    await flush();
}
</script>

<template>
  <UiCounter
    :value="challenge.count"
    :target="challenge.target"
    :subject="challenge.game"
    :disabled="disabled"
    @step="apply(nextCount(challenge, $event))"
    @set="set"
  />
</template>
