<script setup lang="ts">
import type { ChallengeRow } from "~/stores/winnies";

const props = defineProps<{
  /** The row's challenge typed by the challenge db row with an iso string date */
  challenge: ChallengeRow;
}>();

const winnieStore = useWinnieStore();
const { editingChallengeId, isComplete, challengesBeingToggled } = storeToRefs(winnieStore);

const isWon = computed(() => props.challenge.status === "won");
const isRunning = computed(() => props.challenge.runningSince !== null);
const isEditing = computed(() => editingChallengeId.value === props.challenge.id);

const { now } = useSurfaceClock();
const seconds = computed(() =>
  elapsedSeconds(props.challenge, now.value),
);
const isTogglingTimer = computed(() => challengesBeingToggled.value.has(props.challenge.id));
</script>

<template>
  <div class="flex flex-wrap items-center gap-2 p-3">
    <span
      class="drag-grip flex size-11 cursor-grab items-center justify-center"
      aria-hidden="true"
    >
      <UiTablerIcon name="grip" class="size-6" />
    </span>

    <StatusDot :status="isWon ? 'won' : isRunning ? 'running' : 'idle'" />

    <UiTablerIcon
      v-if="challenge.pinned"
      name="pin"
      class="size-6"
    />

    <ChallengeNameEditor v-if="isEditing" :challenge="challenge" />
    <div v-else class="min-w-0 flex-1">
      <div class="truncate text-sm font-semibold" :class="isWon && 'line-through'">
        {{ challenge.game }}
      </div>
      <div class="truncate">
        {{ challenge.spec }}
      </div>
    </div>
    <div class="ms-auto flex items-center gap-2">
      <ChallengeCounter
        v-if="challenge.target > 0"
        :challenge="challenge"
      />

      <TimerDisplay
        :seconds="seconds"
        :started="hasStarted(challenge)"
        size="challenge"
        :status="isWon ? 'won' : isRunning ? 'running' : 'idle'"
      />

      <UiIconButton
        :label="isRunning ? 'Pause timer' : 'Start timer'"
        :icon="isRunning ? 'pause' : 'play_arrow'"
        :variant="isRunning ? 'primary' : 'default'"
        :disabled="isWon || isComplete || isTogglingTimer"
        @click="winnieStore.toggleChallengeTimer(challenge.id)"
      />

      <UiIconButton
        :label="isWon ? 'Mark as not won' : 'Mark as won'"
        icon="emoji_events"
        @click="winnieStore.toggleWin(challenge.id)"
      />
      <ChallengeOverflowMenu :challenge="challenge" />
    </div>
  </div>
</template>
