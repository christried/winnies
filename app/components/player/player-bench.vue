<script setup lang="ts">
import type { PlaceChange, PlayerPlace, ShownPlayer } from "~/utils/players";
import { MAX_PLAYERS_PER_WINNIE } from "#shared/constants";
import { firstFreeColour } from "#shared/utils/player-colour";
import { ALL } from "~/utils/players";

// The Bench (spec #481, 03-components.md `bench`, frames 30b and 30d): a raised card where the Owner builds the
// Winnie's team. Its head says "Bench" and how big the team is ("{n} / 12 Players", the whole team), then the seats in
// the order the Players were added, and + Player last, gone at 12. With nobody yet it says what the Bench is for.
//
// A seat opens the Player's menu: Rename, which puts the name field in the seat's place, and Remove, which acts at once.
// + Player opens the same field, empty, in its own place. On a phone the field has a line of its own at the top of the
// Bench, full width: a 56px seat is too narrow to type in. After the field closes the focus goes back to the seat, or to
// + Player for a new one; after a remove, to + Player or else the first seat.
//
// Who plays what (#683): the Bench seats the Players who are not `playing`, and with nobody seated it says "Everyone is
// on a Challenge." Under the one-Challenge rule those are the Players on no Challenge, and All on a Challenge is every
// Player on it (#798), so then nobody is free; with "several at once" every Player keeps a seat (spec #849), so the line
// never shows (`benchOf`). The count still counts the whole team. A seat's menu has Put on… (`PlayerMenu`), ticked
// where the Player stands (`at`), and a seat drags its Player onto a row (`press`): while it is carried the seat stays
// as its dashed ghost. While a chip carried from a row
// would land back on the Bench, the Bench wears the focus ring and says "Back to the Bench" (`dropTarget`).
//
// All (#684, frames 30b and 30c): from 2 Players the All seat stands first, with "Everyone is on a Challenge." too, its
// chip All's disc in the team's colours (#798). It is never renamed or removed: its menu holds Put on… alone, marked
// where All stands (`allAt`), and it drags onto a row as a seat does. The All seat itself stays on the Bench whatever it
// is put on. With "several at once" Put on… has check boxes, a seat's and All's (`several`).
//
// Under the Winnie card (spec #849): the top margin is the card's largest lip (12px, as the add row's), so the Bench's top
// edge stands clear of the lip and the shadow, and it rises in with the Workspace's entrance in both Looks
// (`useWorkspaceEntrance`), after the Reset's note and before the add row.
//
// Presentational: it only asks, and `WorkspaceBench` does it, so the component tests need no store.
const props = withDefaults(defineProps<{
  /** The team, in the order the Players were added; `pending` marks one the server has not named yet. */
  players: readonly ShownPlayer[];
  /** The ids of the Players off the Bench, on a Challenge: they have no seat. */
  playing?: readonly string[];
  /** The Challenges each Player stands on, by their id, for their seat's Put on…; absent is none. */
  at?: Readonly<Record<string, readonly string[]>>;
  /** The Open Challenges, in the list's order, for Put on…. */
  places?: readonly PlayerPlace[];
  /** The Challenges All stands on, for its Put on…. */
  allAt?: readonly string[];
  /** "A Player can be on several Challenges at once": Put on… has check boxes. */
  several?: boolean;
  /** Nothing takes a change: the Winnie is Given up and stands still. */
  disabled?: boolean;
  /** The Player whose chip is carried from the Bench, or `"all"`: their seat is its dashed ghost. */
  ghost?: string | null;
  /** A carried chip would land back on the Bench. */
  dropTarget?: boolean;
}>(), {
  playing: () => [],
  at: () => ({}),
  places: () => [],
  allAt: () => [],
  several: false,
  disabled: false,
  ghost: null,
  dropTarget: false,
});

const emit = defineEmits<{
  /** Add a Player with this name. */
  add: [name: string];
  /** Rename a Player. */
  rename: [playerId: string, name: string];
  /** Remove a Player, at once. */
  remove: [playerId: string];
  /** Put a Player, or All (`"all"`), on a Challenge or take them off one (Put on…). */
  put: [who: string, change: PlaceChange];
  /** A pointer went down on a Player's seat, or All's (`"all"`): it may drag. */
  press: [who: string, event: PointerEvent];
}>();

const { t } = useI18n();
const phone = usePhone();
const root = useTemplateRef<HTMLElement>("root");
const headingId = useId();

/** Whom the name field names: a Player of the team. */
interface NamedPlayer {
  /** The Player being renamed. */
  playerId: string;
}
/** What the name field names: a Player, a new Player, or nothing while it is closed. */
type Naming = NamedPlayer | "new" | null;
const naming = ref<Naming>(null);

const full = computed(() => props.players.length >= MAX_PLAYERS_PER_WINNIE);
// The All seat, from 2 Players.
const showAll = computed(() => props.players.length >= 2);
// All's disc: the team's colours, in the order the Players were added (#798)
const teamColours = computed(() => props.players.map(p => p.colour));
// The seats: the Players on no Challenge.
const seated = computed(() => props.players.filter(p => !props.playing.includes(p.id)));
const renamed = computed(() => {
  const open = naming.value;
  return open !== null && open !== "new"
    ? props.players.find(p => p.id === open.playerId)
    : undefined;
});
// The field's colour: the Player's own, or the one a new Player gets.
const fieldColour = computed(() => renamed.value?.colour ?? firstFreeColour(props.players.map(p => p.colour)));

// A Player removed meanwhile (on another device) closes their field.
watch(() => props.players, () => {
  const open = naming.value;
  if (open !== null && open !== "new" && !renamed.value)
    naming.value = null;
});

/**
 * Moves the focus once the Bench shows what changed.
 * @param selector what takes it, inside the Bench; the first seat when that is gone
 */
async function focusAfter(selector: string) {
  await nextTick();
  const target = root.value?.querySelector<HTMLElement>(selector)
    ?? root.value?.querySelector<HTMLElement>("[data-player-add]")
    ?? root.value?.querySelector<HTMLElement>("[data-player-seat]");
  target?.focus();
}

/**
 * Opens the name field for a Player, in their seat's place.
 * @param playerId who, by id
 */
function startRename(playerId: string) {
  naming.value = { playerId };
}

/**
 * The field saved a name: a new Player's or a rename.
 * @param name the trimmed name
 */
function save(name: string) {
  const open = naming.value;
  naming.value = null;
  if (open === "new") {
    emit("add", name);
    void focusAfter("[data-player-add]");
    return;
  }
  if (open === null)
    return;
  const player = props.players.find(p => p.id === open.playerId);
  if (player && player.name !== name)
    emit("rename", open.playerId, name);
  void focusAfter(`[data-player-id="${open.playerId}"]`);
}

/** The field was left without a save. */
function cancel() {
  const open = naming.value;
  naming.value = null;
  void focusAfter(open === "new" || open === null
    ? "[data-player-add]"
    : `[data-player-id="${open.playerId}"]`);
}

/**
 * Removes a Player at once; the focus goes to + Player.
 * @param playerId who, by id
 */
function remove(playerId: string) {
  emit("remove", playerId);
  void focusAfter("[data-player-add]");
}
</script>

<template>
  <section
    ref="root"
    data-bench
    data-entrance="rise"
    :aria-labelledby="headingId"
    class="relative z-2 mt-3 box-border flex flex-col gap-3 rounded-[38px] bg-surface px-[22px] pt-4 pb-5 shadow-(--shadow-raised) max-sm:gap-2.5 max-sm:rounded-[30px] max-sm:px-3.5 max-sm:pt-3.5 max-sm:pb-4"
    :class="dropTarget && 'outline-[length:var(--focus-width)] outline-offset-0 outline-focus outline-solid'"
  >
    <div class="flex items-baseline gap-2.5">
      <h2 :id="headingId" class="m-0 [font-family:var(--font-display)] text-[19px] leading-[1.3] [font-weight:var(--font-weight-display)] text-text">
        {{ t("workspace.bench.title") }}
      </h2>
      <span
        v-if="players.length"
        data-bench-count
        class="font-body text-sm leading-[1.3] font-bold text-text-muted"
      >
        {{ t("workspace.bench.count", { n: players.length, max: MAX_PLAYERS_PER_WINNIE }) }}
      </span>
      <!-- A chip carried from a row would land here (frame 30e). -->
      <span
        v-if="dropTarget"
        data-bench-drop
        class="ml-auto flex items-center gap-1 self-center font-body text-xs leading-none font-extrabold text-focus"
      >
        <UiIcon name="weekend" size="sm" />
        {{ t("workspace.bench.backToBench") }}
      </span>
    </div>

    <!-- On a phone the field has the Bench's first line, full width (frame 30d-phone). -->
    <UiPlayerNameField
      v-if="phone && naming"
      :value="renamed?.name ?? ''"
      :colour="fieldColour"
      :label="t('workspace.bench.nameLabel')"
      @save="save"
      @cancel="cancel"
    />

    <p v-if="!players.length" class="m-0 font-body text-[15px] leading-normal font-semibold [text-wrap:pretty] text-text-muted">
      {{ t("workspace.bench.empty") }}
    </p>
    <p
      v-else-if="!seated.length"
      data-bench-everyone
      class="m-0 font-body text-[15px] leading-normal font-semibold [text-wrap:pretty] text-text-muted"
    >
      {{ t("workspace.bench.everyonePlaying") }}
    </p>

    <div class="flex flex-wrap items-center gap-x-2.5 gap-y-3 max-sm:gap-x-1.5 max-sm:gap-y-2.5">
      <PlayerMenu
        v-if="showAll"
        :name="t('workspace.bench.allName')"
        :places="places"
        :at="allAt"
        all
        :several="several"
        :disabled="disabled"
        @put="change => emit('put', ALL, change)"
      >
        <template #trigger="{ trigger }">
          <UiPlayerSeat
            v-bind="trigger"
            :data-chip-player="ALL"
            :name="t('workspace.bench.all')"
            :label="t('workspace.bench.allName')"
            all
            :all-colours="teamColours"
            :ghost="ghost === ALL"
            @pointerdown="!disabled && emit('press', ALL, $event)"
          />
        </template>
      </PlayerMenu>
      <template v-for="player in seated" :key="player.id">
        <UiPlayerNameField
          v-if="!phone && renamed?.id === player.id"
          :value="player.name"
          :colour="player.colour"
          :label="t('workspace.bench.nameLabel')"
          @save="save"
          @cancel="cancel"
        />
        <PlayerMenu
          v-else
          :name="player.name"
          :places="places"
          :at="at[player.id] ?? []"
          :several="several"
          :disabled="disabled || player.pending"
          @put="change => emit('put', player.id, change)"
          @rename="startRename(player.id)"
          @remove="remove(player.id)"
        >
          <template #trigger="{ trigger }">
            <UiPlayerSeat
              v-bind="trigger"
              :data-player-id="player.id"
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
      <UiPlayerNameField
        v-if="!phone && naming === 'new'"
        value=""
        :colour="fieldColour"
        :label="t('workspace.bench.nameLabel')"
        @save="save"
        @cancel="cancel"
      />
      <UiPlayerAddButton
        v-else-if="!full && naming !== 'new'"
        :disabled="disabled"
        @click="naming = 'new'"
      />
    </div>
  </section>
</template>
