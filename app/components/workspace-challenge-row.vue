<script setup lang="ts">
import type { ChallengeRow as Challenge } from "~/stores/winnies";
import type { SnapshotChip } from "~/utils/snapshot-comparison";
import { livesLeft, lossesTracked, orderLocked, outOfOrder, upNow } from "#shared/utils/gauntlet";
import { winnieState } from "#shared/utils/winnie-state";
import { chipWords } from "~/utils/change-highlight";
import { holdDigits } from "~/utils/changed-digits";
import { ALL } from "~/utils/players";
import { playWon } from "~/utils/win-motion";

// The Workspace's Challenge row: the store and the requests around the presentational `ChallengeRow`. The Loss counter
// shows while the Winnie tracks Losses (#619), the Counter is the handoff's (#417), the menu the Workspace's (#418), the
// editor the edit card (#419), which a click on the game opens. On a Given up Winnie (spec #165) the slots' controls are
// off as the row's own are: the Loss counter, the Counter and the menu's items.
//
// Players (#683): while the Winnie has Players on, the row shows the chips of who plays it (`PlayerChips`), or the one
// All chip (#684). A chip's menu puts its Player elsewhere, renames or removes them; a chip drags (`usePlayerDrag`, which
// the page provides), and while a carried chip would land here the row shows its dashed outline and the chips their slot.
// A Won row shows its Winners in their place (#799, `PlayerWinners`): faded (#855), with no menu and no drag.
//
// In order (#739): the row of the Challenge Up now says so, every other Open row is locked behind it by the Gauntlet
// rule, with its Losses and Counter off, and once the Run is played the order is locked.
const props = defineProps<{
  /** The Challenge the row shows */
  challenge: Challenge;
}>();

const winnieStore = useWinnieStore();
const { currentWinnie, editingChallengeId, editingFocus, timerRequestsInFlight, changedElsewhere } = storeToRefs(winnieStore);
const { t } = useI18n();

const m = useWinniesMotion();
const row = useTemplateRef("row");

const state = computed(() => currentWinnie.value
  ? winnieState(currentWinnie.value)
  : "not-started");
const givenUp = computed(() => state.value === "given-up");
// A Gauntlet's row reads the Run (spec #698, #735); with Lives Per Challenge it shows its own
const gauntlet = computed(() => currentWinnie.value?.gameMode === "gauntlet");
const lives = computed(() => {
  const winnie = currentWinnie.value;
  return gauntlet.value && winnie?.livesPerChallenge
    ? {
        lives: winnie.lives,
        left: livesLeft(winnie, winnie.challenges, props.challenge.id),
      }
    : undefined;
});
// IN ORDER (#739)
// The Challenge Up now, the only Open one that plays; every other Open row is locked behind it
const upNowChallenge = computed(() => currentWinnie.value
  ? upNow(currentWinnie.value, currentWinnie.value.challenges)
  : null);
const lockedBy = computed(() => currentWinnie.value && upNowChallenge.value && outOfOrder(currentWinnie.value, currentWinnie.value.challenges, props.challenge.id)
  ? upNowChallenge.value.game
  : undefined);
// Once the Run is played the order is locked until the Reset
const orderIsLocked = computed(() => currentWinnie.value !== null && orderLocked(currentWinnie.value));
const isEditing = computed(() => editingChallengeId.value === props.challenge.id);
const isTogglingTimer = computed(() => timerRequestsInFlight.value.has(props.challenge.id));

// Whether the Challenge had a Note when its card opened: a save that gives it its first one pops the new note button.
let hadNote = false;
watch(isEditing, (editing) => {
  if (editing)
    hadNote = !!props.challenge.note;
}, { immediate: true });

/**
 * R12: once the card has closed on a save, the row's game hops (WW `saveEdit`). A first Note's button pops after it
 * (WorkspaceP6 `saveEdit`, frame 09a; #581).
 */
async function hopName() {
  await nextTick();
  const mid = row.value?.mid ?? null;
  m.hopText(mid?.querySelector<HTMLElement>("[data-name]") ?? null);
  if (!hadNote && props.challenge.note)
    m.pop(mid?.querySelector<HTMLElement>("[data-note-button]") ?? null, 1.5);
}

const holdRow = useRowHold();

// WHO PLAYS IT (#683)

const team = useTeam();
const drag = usePlayerDrag();
const chips = computed(() => currentWinnie.value?.playersOn
  ? team.chipsOf(props.challenge.id)
  : []);
const all = computed(() => currentWinnie.value?.playersOn === true && team.allOn(props.challenge.id));
const winners = computed(() => currentWinnie.value?.playersOn
  ? team.winnersOf(props.challenge.id)
  : null);
const landing = computed(() => drag?.landing.value?.kind === "row" && drag.landing.value.challengeId === props.challenge.id);
// A chip's press may carry its Player, or All
const { ghost, press: pressChip } = useChipPress(
  () => props.challenge.id,
  who => who === ALL
    ? (all.value ? ALL : undefined)
    : chips.value.find(p => p.id === who),
  () => givenUp.value,
);

/**
 * C01 on the row, which its list holds in its Group meanwhile: it travels once the jelly has squashed (#420). Mark Won
 * and the Counter's count that reaches the Target both start it, before the row shows the Won.
 */
function playWonMoment() {
  holdRow(props.challenge.id, playWon(m, row.value?.mid ?? null, row.value?.faceEl ?? null));
}

// A CHANGE FROM ANOTHER DEVICE (#671)

/** The row's change highlight. */
interface RowHighlightShown {
  /** The chip, or null for the ring alone */
  chip: SnapshotChip | null;
  /** The change it came with: a new one remounts it, so it plays again */
  key: number;
}
const highlight = ref<RowHighlightShown | null>(null);
/** The chip's words in the language the page speaks now: a language chosen while it shows words it anew. */
const chip = computed(() => highlight.value?.chip
  ? chipWords(t, highlight.value.chip)
  : null);

/**
 * Takes a change from another device as the store tells it, before the answer shows (`changedElsewhere`). A Won row plays
 * C01 and its list holds it in its Group meanwhile, as after the Win toggle; it then travels with its chip and lands
 * with its sticker. A changed row gets the ring and its chip, and its Challenge Timer's changed digits hop (T03). A
 * change that leaves the row alone takes its highlight away: under reduced motion it stays until then.
 * @param change the change, or null once forgotten (a switch of Winnie)
 */
function takeChange(change: typeof changedElsewhere.value) {
  const mine = change?.rows.find(r => r.id === props.challenge.id);
  if (!change || !mine) {
    highlight.value = null;
    return;
  }
  if (change.wons.includes(props.challenge.id))
    playWonMoment();
  const hop = holdDigits([
    { el: row.value?.mid ?? null, kind: "row" },
  ]);
  highlight.value = { chip: mine.chip, key: change.key };
  void nextTick(() => hop(m));
}
watch(changedElsewhere, takeChange, { flush: "sync" });

// A row that is new in the change mounts after the store told it: it takes its New then.
onMounted(() => {
  const mine = changedElsewhere.value?.rows.find(r => r.id === props.challenge.id);
  if (mine?.chip?.kind === "new")
    highlight.value = { chip: mine.chip, key: changedElsewhere.value!.key };
});

/**
 * Lets the highlight go once its fade has ended, unless a newer one has taken its place.
 * @param key the change the highlight came with
 */
function faded(key: number) {
  if (highlight.value?.key === key)
    highlight.value = null;
}

/**
 * Wins or un-wins the Challenge. The row changes at once, without waiting for the server (#521). A Won plays C01 on the
 * row and the list holds the row in its Group meanwhile: it travels once the jelly has squashed (#420). An un-win travels
 * at once. A refused change goes back the same way, with the store's toast. A press while one is in flight plays nothing.
 * @param next whether the Challenge is to be Won
 */
function win(next: boolean) {
  void winnieStore.toggleWin(props.challenge.id, next
    ? playWonMoment
    : undefined);
}
</script>

<template>
  <ChallengeRow
    ref="row"
    :challenge="challenge"
    :winnie-state="state"
    :busy="isTogglingTimer"
    :class="chip && 'mt-3 max-sm:mt-3.5'"
    :drop-target="landing"
    :in-run="gauntlet"
    :lives="lives"
    :up-now="upNowChallenge?.id === challenge.id"
    :locked-by="lockedBy"
    :order-locked="orderIsLocked"
    @play="winnieStore.toggleChallengeTimer(challenge.id)"
    @win="win"
    @edit="winnieStore.startEdit(challenge.id)"
  >
    <template v-if="winners" #players>
      <PlayerWinners :winners="winners" />
    </template>
    <template v-else-if="chips.length || all || landing" #players>
      <PlayerChips
        :lands="landing"
        :players="chips"
        :all="all"
        :all-colours="team.colours.value"
        :at="challenge.id"
        :places="team.places.value"
        :places-of="team.placesOf"
        :several="team.several.value"
        :disabled="givenUp"
        :ghost="ghost"
        @put="team.put"
        @rename="(playerId, name) => winnieStore.renamePlayer(playerId, name)"
        @remove="playerId => winnieStore.removePlayer(playerId)"
        @press="pressChip"
      />
    </template>
    <!-- A Gauntlet always tracks Losses (spec #698) -->
    <template v-if="currentWinnie && lossesTracked(currentWinnie)" #losses>
      <ChallengeLosses :challenge="challenge" :disabled="givenUp || lockedBy !== undefined" />
    </template>
    <template v-if="challenge.target > 0" #counter>
      <ChallengeCounter
        :challenge="challenge"
        :disabled="givenUp || lockedBy !== undefined"
        @won="playWonMoment"
      />
    </template>
    <template #menu>
      <WorkspaceChallengeMenu :challenge="challenge" :disabled="givenUp" />
    </template>
    <template v-if="highlight" #highlight>
      <WorkspaceHighlight
        :key="highlight.key"
        :chip="chip"
        @done="faded(highlight.key)"
      />
    </template>
    <template v-if="isEditing" #editor="{ mood }">
      <WorkspaceChallengeEditCard
        :challenge="challenge"
        :mood="mood"
        :focus="editingFocus"
        @saved="hopName"
      />
    </template>
  </ChallengeRow>
</template>
