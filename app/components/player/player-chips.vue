<script setup lang="ts">
import type { PlaceChange, PlayerPlace, ShownPlayer } from "~/utils/players";
import { ALL, chipsOverlap } from "~/utils/players";

// The chips of the Players on a Challenge row (#683, spec #481, frame 30c), in the order they were put on. Desktop: 30px
// chips 6px apart; from the sixth on they all overlap, a 16px step (the ring keeps them apart), so twelve take 206px and
// the game gives way. Phone: a line of their own, 36px chips in 44px targets, centred, wrapping from the ninth.
//
// Each chip opens the Player's menu (`PlayerMenu`: Put on…, Rename, Remove) and drags (`press`). Rename turns the chip
// into the name field in its place; on a phone the field takes the chips' whole line. While a chip is carried away its
// dashed ghost stays (`ghost`); while a carried chip would land on the row a dashed slot shows at the end (`lands`).
//
// A row with All (#684, frame 30c) shows the one All chip instead, All's disc in the team's colours (#798): its menu
// holds Put on… alone, and it drags as a Player's chip does. With "several at once" Put on… has check boxes (`several`),
// a Player's and All's, ticked on every Challenge they stand on (`placesOf`).
//
// Presentational: it only asks, and `WorkspaceChallengeRow` does it.
const props = withDefaults(defineProps<{
  /** The Players on the Challenge, in the order they were put on. */
  players: readonly ShownPlayer[];
  /** The whole team plays it: the All chip in the Players' place. */
  all?: boolean;
  /** The team's colour indexes, in the order the Players were added: All's disc's slices (#798). */
  allColours?: readonly number[];
  /** The row's Challenge: where these Players stand. */
  at: string;
  /** The Open Challenges, in the list's order, for Put on…. */
  places: readonly PlayerPlace[];
  /** Where a Player, or All (`"all"`), stands: every Challenge they are on, for Put on…'s marks. */
  placesOf?: (who: string) => readonly string[];
  /** "A Player can be on several Challenges at once": Put on… has check boxes. */
  several?: boolean;
  /** Nothing takes a change: the Winnie is Given up. */
  disabled?: boolean;
  /** The Player whose chip is carried away, or `"all"`: their dashed ghost shows. */
  ghost?: string | null;
  /** A carried chip would land here: the dashed slot shows at the end. */
  lands?: boolean;
}>(), {
  all: false,
  allColours: () => [],
  placesOf: undefined,
  several: false,
  disabled: false,
  ghost: null,
  lands: false,
});

const emit = defineEmits<{
  /** Put a Player, or All (`"all"`), somewhere else, or take them off a Challenge. */
  put: [who: string, change: PlaceChange];
  /** Rename a Player. */
  rename: [playerId: string, name: string];
  /** Remove a Player, at once. */
  remove: [playerId: string];
  /** A pointer went down on a Player's chip, or All's (`"all"`): it may drag. */
  press: [who: string, event: PointerEvent];
}>();

const { t } = useI18n();
const phone = usePhone();
/**
 * Where a Player or All stands, for Put on…: the row alone when the caller does not say.
 * @param who a Player's id, or `"all"`
 * @returns the Challenges' ids
 */
const standing = (who: string) => props.placesOf?.(who) ?? [props.at];
const root = useTemplateRef<HTMLElement>("root");
/** The Player whose name field is open, or null. */
const naming = ref<string | null>(null);
const renamed = computed(() => props.players.find(p => p.id === naming.value));
// From the sixth chip on, they all overlap (desktop). All is one chip.
const overlap = computed(() => chipsOverlap(props.all, props.players.length + (props.lands ? 1 : 0)));

// A Player who left the row meanwhile (put elsewhere, or on another device) closes their field.
watch(() => props.players, () => {
  if (naming.value !== null && !renamed.value)
    naming.value = null;
});

/**
 * Gives the focus to a Player's chip once the row shows it.
 * @param playerId whose chip
 */
async function focusChip(playerId: string) {
  await nextTick();
  root.value?.querySelector<HTMLElement>(`[data-chip-player="${playerId}"]`)?.focus();
}

/**
 * The field saved a name.
 * @param name the trimmed name
 */
function save(name: string) {
  const player = renamed.value;
  naming.value = null;
  if (!player)
    return;
  if (player.name !== name)
    emit("rename", player.id, name);
  void focusChip(player.id);
}

/** The field was left without a save. */
function cancel() {
  const playerId = naming.value;
  naming.value = null;
  if (playerId)
    void focusChip(playerId);
}
</script>

<template>
  <div
    ref="root"
    data-player-chips
    class="flex min-w-0 items-center max-sm:flex-wrap max-sm:justify-center"
    :class="overlap ? undefined : 'sm:gap-1.5'"
  >
    <UiPlayerNameField
      v-if="phone && renamed"
      :value="renamed.name"
      :colour="renamed.colour"
      :label="t('workspace.bench.nameLabel')"
      @save="save"
      @cancel="cancel"
    />
    <template v-else>
      <PlayerMenu
        v-if="all"
        :name="t('workspace.bench.allName')"
        :places="places"
        :at="standing(ALL)"
        all
        :several="several"
        :disabled="disabled"
        align="end"
        @put="change => emit('put', ALL, change)"
      >
        <template #trigger="{ trigger }">
          <UiPlayerChipButton
            v-bind="trigger"
            :data-chip-player="ALL"
            :name="t('workspace.bench.allName')"
            all
            :all-colours="allColours"
            :ghost="ghost === ALL"
            @pointerdown="!disabled && emit('press', ALL, $event)"
          />
        </template>
      </PlayerMenu>
      <template v-for="(player, index) in all ? [] : players" :key="player.id">
        <UiPlayerNameField
          v-if="renamed?.id === player.id"
          :value="player.name"
          :colour="player.colour"
          :label="t('workspace.bench.nameLabel')"
          :class="overlap && index > 0 && 'sm:-ms-3.5'"
          @save="save"
          @cancel="cancel"
        />
        <PlayerMenu
          v-else
          :name="player.name"
          :places="places"
          :at="standing(player.id)"
          :several="several"
          :disabled="disabled || player.pending"
          align="end"
          :class="overlap && index > 0 && 'sm:-ms-3.5'"
          @put="change => emit('put', player.id, change)"
          @rename="naming = player.id"
          @remove="emit('remove', player.id)"
        >
          <template #trigger="{ trigger }">
            <UiPlayerChipButton
              v-bind="trigger"
              :data-chip-player="player.id"
              :name="player.name"
              :initials="player.initials"
              :colour="player.colour"
              :ghost="ghost === player.id"
              @pointerdown="!disabled && emit('press', player.id, $event)"
            />
          </template>
        </PlayerMenu>
      </template>
      <span
        v-if="lands"
        data-player-slot
        aria-hidden="true"
        class="box-border size-[30px] flex-none rounded-full border-2 border-dashed border-focus max-sm:m-1 max-sm:size-9"
        :class="overlap && players.length > 0 && 'sm:-ms-3.5'"
      />
    </template>
  </div>
</template>
