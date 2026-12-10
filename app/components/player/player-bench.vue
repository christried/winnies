<script setup lang="ts">
import { MAX_PLAYERS_PER_WINNIE } from "#shared/constants";
import { firstFreeColour } from "#shared/utils/player-colour";

// The Bench (spec #481, 03-components.md `bench`, frames 30b and 30d): a raised card where the Owner builds the
// Winnie's team. Its head says "Bench" and how big the team is ("{n} / 12 Players", the whole team), then the seats in
// the order the Players were added, and + Player last, gone at 12. With nobody yet it says what the Bench is for.
//
// A seat opens the Player's menu: Rename, which puts the name field in the seat's place, and Remove, which acts at once.
// + Player opens the same field, empty, in its own place. On a phone the field has a line of its own at the top of the
// Bench, full width: a 56px seat is too narrow to type in. After the field closes the focus goes back to the seat, or to
// + Player for a new one; after a remove, to + Player or else the first seat.
//
// Presentational: it only asks, and `WorkspaceBench` does it, so the stories need no store. Put on… and the All seat
// come with #683 and #684.
/** A Player as the Bench shows them. */
interface BenchPlayer {
  /** The id the server gave them. */
  id: string;
  /** The full name: the seat's text. */
  name: string;
  /** What their chip shows. */
  initials: string;
  /** Their colour index, 0 to 11. */
  colour: number;
  /** Being added: the server has not named them yet, so their menu takes nothing. */
  pending?: boolean;
}

const props = defineProps<{
  /** The team, in the order the Players were added; `pending` marks one the server has not named yet. */
  players: readonly BenchPlayer[];
  /** Nothing takes a change: the Winnie is Given up and stands still. */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  /** Add a Player with this name. */
  add: [name: string];
  /** Rename a Player. */
  rename: [playerId: string, name: string];
  /** Remove a Player, at once. */
  remove: [playerId: string];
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
    :aria-labelledby="headingId"
    class="box-border flex flex-col gap-3 rounded-[38px] bg-surface px-[22px] pt-4 pb-5 shadow-(--shadow-raised) max-sm:gap-2.5 max-sm:rounded-[30px] max-sm:px-3.5 max-sm:pt-3.5 max-sm:pb-4"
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

    <div class="flex flex-wrap items-center gap-x-2.5 gap-y-3 max-sm:gap-x-1.5 max-sm:gap-y-2.5">
      <template v-for="player in players" :key="player.id">
        <UiPlayerNameField
          v-if="!phone && renamed?.id === player.id"
          :value="player.name"
          :colour="player.colour"
          :label="t('workspace.bench.nameLabel')"
          @save="save"
          @cancel="cancel"
        />
        <UiMenu
          v-else
          align="start"
          :heading="player.name"
        >
          <template #trigger="{ trigger }">
            <UiPlayerSeat
              v-bind="trigger"
              :data-player-id="player.id"
              :name="player.name"
              :initials="player.initials"
              :colour="player.colour"
            />
          </template>
          <UiMenuItem
            icon="edit"
            :disabled="disabled || player.pending"
            @click="startRename(player.id)"
          >
            {{ t("workspace.bench.rename") }}
          </UiMenuItem>
          <UiMenuItem separator />
          <UiMenuItem
            icon="person_remove"
            danger
            :disabled="disabled || player.pending"
            @click="remove(player.id)"
          >
            {{ t("workspace.bench.remove") }}
          </UiMenuItem>
        </UiMenu>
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
