<script setup lang="ts">
import type UiMenu from "~/components/ui/menu.vue";
import type { PlaceTarget, PlayerPlace } from "~/utils/players";

// A Player's menu (spec #481, 03-components.md `player-menu`, frame 30d): the chip on the Bench or on a row opens it, with
// the Player's full name as its head, then Put on…, Rename and Remove. Remove acts at once.
//
// Put on… (#683) shows the menu's second list in its place: "Put {name} on…" as the head, a Back item, the Open
// Challenges in the list's order with their Win Conditions, and the Bench last. The one-Challenge rule makes them radios:
// the place the Player stands on is checked, and choosing another moves them there. ArrowRight on Put on… opens the list,
// ArrowLeft in it goes back; Esc closes the whole menu, as everywhere. On a phone the sheet shows the same two lists.
// Choosing where the Player already stands changes nothing and says nothing.
//
// Presentational: the caller draws the trigger (a Bench seat or a row's chip) and does what is asked.

const props = withDefaults(defineProps<{
  /** The Player's full name: the menu's head. */
  name: string;
  /** The Open Challenges, in the list's order. */
  places: readonly PlayerPlace[];
  /** The Challenge the Player stands on, or null on the Bench. */
  at: string | null;
  /** Every item is off: the Winnie is Given up, or the server has not named the Player yet. */
  disabled?: boolean;
  /** Which edge of the trigger the menu lines up with. */
  align?: "start" | "end";
}>(), {
  disabled: false,
  align: "start",
});

const emit = defineEmits<{
  /** Put the Player on a Challenge, by id, or on the Bench: only where they do not stand yet. */
  put: [target: PlaceTarget];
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

/**
 * A place was chosen: the Player goes there, unless they stand there already.
 * @param target the Challenge's id, or the Bench
 */
function put(target: PlaceTarget) {
  if (target !== (props.at ?? "bench"))
    emit("put", target);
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
    <div
      v-else
      role="none"
      class="contents"
      @keydown.left.prevent="show('main')"
    >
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
        radio
        :checked="at === place.id"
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
        radio
        :checked="at === null"
        :disabled="disabled"
        data-put-place="bench"
        @click="put('bench')"
      >
        {{ t("workspace.bench.benchPlace") }}
      </UiMenuItem>
    </div>
  </UiMenu>
</template>
