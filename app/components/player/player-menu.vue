<script setup lang="ts">
import type UiMenu from "~/components/ui/menu.vue";
import type { PlaceChange, PlaceTarget, PlayerPlace } from "~/utils/players";

// A Player's menu (spec #481, 03-components.md `player-menu`, frame 30d): the chip on the Bench or on a row opens it, with
// the Player's full name as its head, then Put on…, Rename and Remove. Remove acts at once.
//
// Put on… (#683) shows the menu's second list in its place: "Put {name} on…" as the head, a Back item, the Open
// Challenges in the list's order with their Win Conditions, and the Bench last. The one-Challenge rule makes them radios:
// the place the Player stands on is checked, and choosing another moves them there. ArrowRight on Put on… opens the list,
// ArrowLeft in it goes back; Esc closes the whole menu, as everywhere. On a phone the sheet shows the same two lists.
// Choosing where the Player already stands changes nothing and says nothing.
//
// "Several at once" (#684, frame 30d-phone): the places are check boxes, ticked where the Player stands, under the line
// "{name} can be on several Challenges at once.". Ticking one adds the Player there, unticking takes them off it alone;
// the Bench reads "Off every Challenge" and takes them off every one. All's menu (`all`) holds Put on… only, without
// the line. All follows the setting too (#798): with "several at once" it goes on any number of Challenges, so its
// places are check boxes; under the one-Challenge rule it stands on one, so they are radios.
//
// Presentational: the caller draws the trigger (a Bench seat or a row's chip) and does what is asked.

const props = withDefaults(defineProps<{
  /** The Player's full name: the menu's head. */
  name: string;
  /** The Open Challenges, in the list's order. */
  places: readonly PlayerPlace[];
  /** The Challenges the Player stands on; none on the Bench. */
  at: readonly string[];
  /** "A Player can be on several Challenges at once": the places are check boxes. */
  several?: boolean;
  /** All's menu: Put on… alone. */
  all?: boolean;
  /** Every item is off: the Winnie is Given up, or the server has not named the Player yet. */
  disabled?: boolean;
  /** Which edge of the trigger the menu lines up with. */
  align?: "start" | "end";
}>(), {
  several: false,
  all: false,
  disabled: false,
  align: "start",
});

const emit = defineEmits<{
  /** Put the Player on a Challenge or on the Bench, or take them off one: only what changes something. */
  put: [change: PlaceChange];
  /** Open the name field for the Player. */
  rename: [];
  /** Remove the Player, at once. */
  remove: [];
}>();

defineSlots<{
  /** The trigger: the caller binds `trigger` onto it. */
  trigger: (props: {
    /** The menu's trigger attributes. */
    trigger: Record<string, unknown>;
  }) => unknown;
}>();

const { t } = useI18n();
const menu = useTemplateRef<InstanceType<typeof UiMenu>>("menu");
/** Which of the two lists the menu shows: the Player's own items, or Put on…'s places. */
const view = ref<"main" | "put">("main");
const heading = computed(() => view.value === "put"
  ? t("workspace.bench.putOnTitle", { name: props.name })
  : props.name);

/**
 * Shows one of the two lists and gives the focus to its first stop: the place the Player stands on, or Put on….
 * @param next the list to show
 */
async function show(next: "main" | "put") {
  view.value = next;
  await nextTick();
  menu.value?.refocus();
}

/**
 * A closed menu opens on the Player's own items again.
 * @param open whether the menu is open now
 */
function onToggle(open: boolean) {
  if (!open)
    view.value = "main";
}

// Check boxes where any number of places can be ticked: "several at once", for a Player and All alike.
const checks = computed(() => props.several);

/**
 * A place was chosen. A radio puts the Player there unless they stand there alone already; a check box adds them, or
 * takes them off a ticked one. The Bench takes them off every Challenge, unless they stand on none.
 * @param target the Challenge's id, or the Bench
 */
function put(target: PlaceTarget) {
  if (target === "bench") {
    if (props.at.length)
      emit("put", { target, mode: "add" });
    return;
  }
  if (checks.value) {
    emit("put", {
      target,
      mode: props.at.includes(target)
        ? "remove"
        : "add",
    });
    return;
  }
  if (props.at.length !== 1 || props.at[0] !== target)
    emit("put", { target, mode: "add" });
}
</script>

<template>
  <UiMenu
    ref="menu"
    :align="align"
    :heading="heading"
    @toggle="onToggle"
  >
    <template #trigger="{ trigger }">
      <slot name="trigger" :trigger="trigger" />
    </template>
    <template v-if="view === 'main'">
      <UiMenuItem
        icon="arrow_forward"
        submenu
        :disabled="disabled"
        data-put-on
        @click="show('put')"
        @keydown.right.prevent="show('put')"
      >
        {{ t("workspace.bench.putOn") }}
      </UiMenuItem>
      <template v-if="!all">
        <UiMenuItem
          icon="edit"
          :disabled="disabled"
          @click="emit('rename')"
        >
          {{ t("workspace.bench.rename") }}
        </UiMenuItem>
        <UiMenuItem separator />
        <UiMenuItem
          icon="person_remove"
          danger
          :disabled="disabled"
          @click="emit('remove')"
        >
          {{ t("workspace.bench.remove") }}
        </UiMenuItem>
      </template>
    </template>
    <div
      v-else
      role="none"
      class="contents"
      @keydown.left.prevent="show('main')"
    >
      <div
        v-if="several && !all"
        role="presentation"
        data-put-several
        class="flex-none px-3.5 pt-1 pb-1.5 text-xs leading-snug [font-weight:var(--font-weight-strong)] text-text-muted"
      >
        {{ t("workspace.bench.severalNote", { name }) }}
      </div>
      <UiMenuItem
        icon="arrow_back"
        stay
        data-put-back
        @click="show('main')"
      >
        {{ t("workspace.bench.back") }}
      </UiMenuItem>
      <UiMenuItem
        v-for="place in places"
        :key="place.id"
        :radio="!checks"
        :checkbox="checks"
        :checked="at.includes(place.id)"
        :detail="place.spec || undefined"
        :disabled="disabled"
        :data-put-place="place.id"
        @click="put(place.id)"
      >
        {{ place.game }}
      </UiMenuItem>
      <UiMenuItem separator />
      <UiMenuItem
        icon="weekend"
        :radio="!checks"
        :checkbox="checks"
        :checked="at.length === 0"
        :detail="checks ? t('workspace.bench.offEveryChallenge') : undefined"
        :disabled="disabled"
        data-put-place="bench"
        @click="put('bench')"
      >
        {{ t("workspace.bench.benchPlace") }}
      </UiMenuItem>
    </div>
  </UiMenu>
</template>
