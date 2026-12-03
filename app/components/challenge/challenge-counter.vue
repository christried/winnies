<script setup lang="ts">
import type { ChallengeRow } from "~/stores/winnies";

// The Challenge row's Counter (#417): `UiCounter` named after the game, on the store. A step or a typed count shows at
// once by the server's rule (`countedChallenge`: clamped, reaching the Target wins, dropping below it un-wins) and is
// saved once the clicking stops (`useCounterPersist`); a typed count is saved at once.
const props = defineProps<{
  /** The Challenge this Counter counts for */
  challenge: ChallengeRow;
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

  winnieStore.replaceChallenge({
    ...shown,
    ...next,
  });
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
    @step="apply(nextCount(challenge, $event))"
    @set="set"
  />
</template>
