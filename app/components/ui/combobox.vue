<!-- app/components/ui/combobox.vue -->
<script setup lang="ts">
import { catalogKey } from "#shared/utils/catalog-key";
import { moveIndex } from "~/utils/menu-nav";
import { suggestionMark } from "~/utils/suggestion-mark";

// A `UiTextInput` with the Catalog's suggestions under it (spec #213, #679; 03-components.md `combobox`, boards 24a–d):
// the WAI-ARIA combobox with a list. The field keeps the focus and every key but these: ↓ and ↑ move the highlight
// (from none ↓ is the first, ↑ the last, wrapping), Enter picks the highlighted option, Esc closes the list and keeps the
// text, Tab closes it and moves on. Nothing is highlighted while typing, so Enter without a highlight, Esc without a list
// and every other key reach the caller's `onKeydown` and the form as before. A click or a tap picks, on release inside
// the option. Picking puts the option's text in the field and closes the list; nothing else changes.
//
// With `openOnFocus` (the Variant's, #680, boards 24b and 24c) the list opens as the field takes the focus, with
// the options for no typed text, also when the field already holds text: it filters from the first key typed, and a
// field typed empty shows the unfiltered options again.
//
// It asks `suggest` a moment after the typing stops; an answer for a text typed over since is dropped, a failed one
// shows nothing, and the field never waits for one. A list with no options is not shown. Its size goes to the page's
// polite live region (R3 `useLiveRegion`), half a second after it opens or changes, never when it closes.
//
// Motion: R36, `suggestionsIn` and `suggestionsOut`; a list typing leaves empty goes at once. The pressed option's text
// sinks over `--dur-instant`, CSS on the tokens like every press.
//
// Everything but `class` and `style` goes to the field's input, as with `UiTextInput`.
defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{
  /** The field's accessible name, as `UiTextInput`'s `label`. */
  label: string;
  /** The list's accessible name, such as "Game suggestions". */
  listLabel: string;
  /** The options for what is typed: at most 8, best first. A request whose signal aborts is no longer wanted. */
  suggest: (text: string, signal: AbortSignal) => Promise<string[]>;
  /** What the options are: a game's name is set in the display face, a Variant in the body face. */
  kind?: "game" | "winCondition";
  /** The list opens on focus with the options for no typed text (the Variant's, #680). */
  openOnFocus?: boolean;
}>(), { kind: "game", openOnFocus: false });

const model = defineModel<string>({ required: true });

// How long the typing has to rest before the Catalog is asked, and the live region after a list opens or changes.
const ASK_AFTER_MS = 150;
const ANNOUNCE_AFTER_MS = 500;
// The room the list keeps below itself, above the keyboard or the bottom edge, and above the field on a phone.
const EDGE_GAP = 12;

const attrs = useAttrs();
const { t } = useI18n();
const { announce } = useLiveRegion();
const phone = usePhone();
const uid = useId();
const listId = `${uid}-list`;
const field = useTemplateRef("field");
const panel = useTemplateRef<HTMLElement>("panel");
const scroller = useTemplateRef<HTMLElement>("scroller");

const options = ref<string[]>([]);
// The text the options answer, which their marks show, and the field's text when they were asked for
const answered = ref("");
let answeredField = "";
const open = ref(false);
const active = ref(-1);
const maxHeight = ref<number>();
const faded = ref(false);
let focused = false;
// The next close goes at once: typing left nothing to suggest
let atOnce = false;

let askTimer: ReturnType<typeof setTimeout> | undefined;
let announceTimer: ReturnType<typeof setTimeout> | undefined;
let controller: AbortController | undefined;
// Every typed text gets a number; an answer counts only while its text's is the latest
let latest = 0;
// The text the Owner typed last, which the caller hands back as the model
let lastTyped: string | undefined;

const hooks = useMotionTransition({
  enter: (m, el) => m.suggestionsIn(el),
  leave: (m, el) => atOnce
    ? undefined
    : m.suggestionsOut(el),
});

const optionId = (index: number) => `${listId}-o${index}`;

// Each option's text cut around the typed part it starts a word with
const marks = computed(() => options.value.map(option => suggestionMark(option, answered.value)));

/** The caller's own key handler, which gets every key the combobox does not take. */
const callerKeydown = computed(() => [attrs.onKeydown].flat().filter((listener): listener is (event: KeyboardEvent) => void => typeof listener === "function"));

/**
 * Everything the caller put on the combobox but `class`, `style` and `onKeydown`, then the combobox's own ARIA.
 * @returns the bindings of the inner `UiTextInput`
 */
function fieldBindings() {
  const rest = Object.fromEntries(Object.entries(attrs).filter(([key]) => ![
    "class",
    "style",
    "onKeydown",
    "onFocus",
    "onBlur",
  ].includes(key)));
  return {
    ...rest,
    "role": "combobox",
    "aria-autocomplete": "list" as const,
    "aria-expanded": open.value
      ? ("true" as const)
      : ("false" as const),
    "aria-controls": listId,
    "aria-activedescendant": open.value && active.value >= 0
      ? optionId(active.value)
      : undefined,
  };
}

/**
 * The caller's listeners of an event the combobox listens to as well.
 * @param name the listener's attribute, such as `onFocus`
 * @param event what happened to the field, handed on as it is
 */
function callCaller(name: "onFocus" | "onBlur", event: FocusEvent) {
  for (const listener of [attrs[name]].flat()) {
    if (typeof listener === "function")
      listener(event);
  }
}

/** Forgets a request on its way and the one the typing would make. */
function forgetRequests() {
  clearTimeout(askTimer);
  controller?.abort();
  controller = undefined;
  latest++;
}

/**
 * Closes the list.
 * @param quiet it goes at once, without R36's leave
 */
function close(quiet = false) {
  clearTimeout(announceTimer);
  atOnce = quiet;
  open.value = false;
  active.value = -1;
}

/**
 * Where the list may end: above the on-screen keyboard and the bottom edge, and on a phone above a bar that rides on
 * the keyboard, which the caller marks `data-suggestions-floor` inside its `data-suggestions-scope` (the edit card's
 * Cancel and Save).
 * @returns the bottom, in the viewport's px
 */
function floor(): number {
  const viewport = window.visualViewport;
  let bottom = viewport
    ? viewport.offsetTop + viewport.height
    : window.innerHeight;
  const bar = phone.value
    ? panel.value?.closest("[data-suggestions-scope]")?.querySelector("[data-suggestions-floor]")
    : null;
  if (bar)
    bottom = Math.min(bottom, bar.getBoundingClientRect().top);
  return bottom;
}

/** Fits the list into what is left of the screen below it, and fades its foot while more is below. */
function place() {
  if (!panel.value)
    return;
  maxHeight.value = Math.max(floor() - panel.value.getBoundingClientRect().top - EDGE_GAP, 0);
  void nextTick(updateFade);
}

/** The fade shows while the list scrolls and its end is not in sight. */
function updateFade() {
  const el = scroller.value;
  faded.value = Boolean(el && el.scrollHeight - el.scrollTop - el.clientHeight > 1);
}

/** On a phone, opening scrolls the field (with its label) to 12px under the top of what the keyboard leaves. */
function scrollFieldUp() {
  const root = field.value?.$el as HTMLElement | undefined;
  if (!phone.value || !root)
    return;
  const top = window.visualViewport?.offsetTop ?? 0;
  window.scrollBy({ top: root.getBoundingClientRect().top - top - EDGE_GAP, behavior: "instant" });
}

/** Says the list's size in the live region, once it has rested half a second. */
function announceSize() {
  clearTimeout(announceTimer);
  const count = options.value.length;
  announceTimer = setTimeout(() => announce(t("ui.combobox.count", { count }, count)), ANNOUNCE_AFTER_MS);
}

/**
 * Shows the options, and says their number when the list opens or their number changes.
 * @param before how many options were shown, 0 when the list was closed
 */
async function show(before: number) {
  const opening = !open.value;
  open.value = true;
  if (opening || before !== options.value.length)
    announceSize();
  await nextTick();
  if (opening)
    scrollFieldUp();
  place();
}

/**
 * Asks the Catalog for a typed text; the answer counts only while the field still holds that text.
 * @param text what was typed
 */
async function ask(text: string) {
  controller?.abort();
  controller = new AbortController();
  const asked = ++latest;
  const fieldText = model.value;
  let names: string[];
  try {
    names = await props.suggest(text, controller.signal);
  }
  catch {
    names = [];
  }
  if (asked !== latest)
    return;
  const before = open.value
    ? options.value.length
    : 0;
  options.value = names;
  answered.value = text;
  answeredField = fieldText;
  active.value = -1;
  if (names.length === 0 || !focused) {
    close(true);
    return;
  }
  await show(before);
}

/**
 * The Owner typed: the highlight goes, and the Catalog is asked once the typing rests. A text with nothing to look for
 * closes the list at once.
 * @param value the field's text
 */
function typed(value: string) {
  model.value = value;
  lastTyped = value;
  forgetRequests();
  active.value = -1;
  if (catalogKey(value)) {
    askTimer = setTimeout(() => void ask(value), ASK_AFTER_MS);
  }
  else if (props.openOnFocus) {
    askTimer = setTimeout(() => void ask(""), ASK_AFTER_MS);
  }
  else {
    options.value = [];
    close(true);
  }
}

/**
 * Puts an option's text in the field and closes the list; the focus stays in the field.
 * @param index the option
 */
function pick(index: number) {
  const name = options.value[index];
  if (name === undefined)
    return;
  forgetRequests();
  model.value = name;
  close();
}

/** Keeps the highlighted option in sight inside the list. */
async function revealActive() {
  await nextTick();
  if (active.value >= 0)
    document.getElementById(optionId(active.value))?.scrollIntoView({ block: "nearest" });
}

/**
 * The keys the combobox takes; every other one goes to the caller.
 * @param event the key pressed in the field
 */
function onKeydown(event: KeyboardEvent) {
  if (!event.isComposing && takes(event))
    return;
  for (const listener of callerKeydown.value)
    listener(event);
}

/**
 * Handles a key when it is the combobox's.
 * @param event the key pressed in the field
 * @returns true when the key was taken
 */
function takes(event: KeyboardEvent): boolean {
  const count = options.value.length;
  switch (event.key) {
    case "ArrowDown":
    case "ArrowUp":
      // A list closed by Esc comes back with the arrows, while its text is still in the field
      if (!open.value && (count === 0 || answeredField !== model.value))
        return false;
      event.preventDefault();
      if (!open.value)
        void show(0);
      active.value = moveIndex(options.value.map(() => true), active.value, event.key);
      void revealActive();
      return true;
    case "Enter":
      if (!open.value || active.value < 0)
        return false;
      event.preventDefault();
      event.stopPropagation();
      pick(active.value);
      return true;
    case "Escape":
      if (!open.value)
        return false;
      event.preventDefault();
      event.stopPropagation();
      close();
      return true;
    case "Tab":
      if (open.value)
        close();
      return false;
    default:
      return false;
  }
}

/**
 * The field took the focus.
 * @param event the field's focus, handed on to the caller
 */
function onFocus(event: FocusEvent) {
  focused = true;
  if (props.openOnFocus) {
    forgetRequests();
    void ask("");
  }
  callCaller("onFocus", event);
}

/**
 * The field lost the focus: the list closes and nothing is asked any more.
 * @param event the field's blur, handed on to the caller
 */
function onBlur(event: FocusEvent) {
  focused = false;
  forgetRequests();
  if (open.value)
    close();
  callCaller("onBlur", event);
}

/** While a list is open the keyboard can come, go or scroll the page: the list keeps to what is left. */
function onViewportChange() {
  if (open.value)
    place();
}

onMounted(() => {
  window.visualViewport?.addEventListener("resize", onViewportChange);
  window.visualViewport?.addEventListener("scroll", onViewportChange);
  window.addEventListener("resize", onViewportChange);
});

onBeforeUnmount(() => {
  forgetRequests();
  clearTimeout(announceTimer);
  window.visualViewport?.removeEventListener("resize", onViewportChange);
  window.visualViewport?.removeEventListener("scroll", onViewportChange);
  window.removeEventListener("resize", onViewportChange);
});

// A text the caller replaced (the add row clearing itself after an add) is no answer's text any more.
watch(model, (value) => {
  if (value === lastTyped)
    return;
  if (value !== answered.value && !catalogKey(value)) {
    forgetRequests();
    options.value = [];
    close(true);
  }
});

defineExpose({
  /**
   * Puts the caret in the field.
   * @returns nothing
   */
  focus: () => field.value?.focus(),
  /**
   * Selects the field's whole text.
   * @returns nothing
   */
  select: () => field.value?.select(),
  /**
   * Shakes the field's well (R33).
   * @returns nothing
   */
  shake: () => field.value?.shake(),
});
</script>

<template>
  <UiTextInput
    ref="field"
    :class="attrs.class"
    :style="attrs.style"
    :model-value="model"
    :label="label"
    v-bind="fieldBindings()"
    @update:model-value="typed(String($event ?? ''))"
    @keydown="onKeydown"
    @focus="onFocus"
    @blur="onBlur"
  >
    <template #below>
      <Transition :css="false" v-bind="hooks">
        <!-- The pointer's press never takes the focus from the field: a click picks on release. -->
        <div
          v-if="open"
          ref="panel"
          data-suggestions
          class="absolute z-(--z-popover) mt-2.5 box-border flex w-[max(100%,360px)] origin-[28px_0] flex-col overflow-hidden rounded-(--radius-xl) bg-surface-raised p-2 shadow-popover max-sm:mt-2 max-sm:w-full"
          :style="{ maxHeight: maxHeight === undefined ? undefined : `${maxHeight}px` }"
          @pointerdown.prevent
          @mousedown.prevent
        >
          <div
            :id="listId"
            ref="scroller"
            role="listbox"
            :aria-label="listLabel"
            class="flex min-h-0 flex-col gap-0.5 overflow-y-auto overscroll-contain"
            @scroll="updateFade"
          >
            <div
              v-for="(option, index) in options"
              :id="optionId(index)"
              :key="option"
              role="option"
              :aria-selected="index === active ? 'true' : 'false'"
              class="group relative flex min-h-12 flex-none cursor-pointer items-center gap-2.5 rounded-[22px] pr-3.5 pl-4 text-text active:bg-surface-sunken active:shadow-well max-sm:min-h-13"
              :class="index === active
                ? 'bg-surface-sunken shadow-[inset_0_0_0_3px_var(--color-focus)]'
                : 'hover:bg-surface-sunken'"
              @click="pick(index)"
            >
              <!-- Two lines, then cut; a cut option shows itself whole on hover, on a long press and while highlighted (#823). -->
              <UiCutText
                :text="option"
                :lines="2"
                :active="index === active"
                class="flex-[1_1_0] py-[11px] [overflow-wrap:anywhere] transition-transform duration-(--dur-instant) ease-(--ease-spring) group-active:translate-y-0.5 max-sm:py-[13px]"
                :class="kind === 'game'
                  ? '[font:400_17px/1.35_var(--font-display)]'
                  : '[font:700_16px/1.35_var(--font-body)]'"
              >
                <span v-if="marks[index]">{{ marks[index]![0] }}<mark class="rounded-[6px] bg-complete [box-decoration-break:clone] px-px text-on-accent">{{ marks[index]![1] }}</mark>{{ marks[index]![2] }}</span>
                <span v-else>{{ option }}</span>
              </UiCutText>
            </div>
          </div>
          <div
            v-if="faded"
            aria-hidden="true"
            class="pointer-events-none absolute right-2 bottom-2 left-2 h-[34px] rounded-b-[22px] bg-linear-to-b from-transparent to-surface-raised"
          />
        </div>
      </Transition>
    </template>
  </UiTextInput>
</template>
