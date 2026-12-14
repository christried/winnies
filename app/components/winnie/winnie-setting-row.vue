<script setup lang="ts">
import type { MaterialIconName } from "~/utils/material-icons";

// One Winnie setting with its switch, a row of the hand-off's `setting-list` (#727, `phone-part7.md`, frames 20a and
// 13a): at least 64px, the setting's icon on a 40px disc in its event's colours, its title and what it does, the switch's
// word and the switch. The whole row is the switch's tap area; the keyboard has the switch. A switch out of reach dims the
// row, and an optional note says why, in the kit's ⓘ beside the title, never a line in the row (#796): the disc fades and
// the title takes the muted colour, where the hand-off fades the whole row to half, so every word keeps its contrast. The
// switch is the kit's `UiSwitch`. Both are in `docs/design-deviations.md`. The switch is named by the title and described
// by the line under it and the note. It only draws and says what was asked: the caller saves. The Overlay settings' What
// shows (#688, frame 29a) draws its rows with it too, where a part may have no line under its name.
const props = defineProps<{
  /** The setting's icon, on the disc. */
  icon: MaterialIconName;
  /**
   * The disc's colours: its event's (Won, the finish, a Loss, giving up), Lilac for Players (#682), or the kit's plain
   * sunken disc for "several at once" (#684, frame 30f), Cocoa for a Gauntlet's Reset (spec #698, frame 25j).
   */
  tone: "won" | "complete" | "danger" | "mist" | "lilac" | "plain" | "cocoa";
  /** The setting's name, also the switch's. */
  title: string;
  /** What the setting does, in one or two sentences; none for a setting its name says enough of. */
  description?: string;
  /** Why the switch is out of reach: the ⓘ beside the title, which describes the switch too (#796). */
  note?: string;
  /** Whether the setting is on. */
  modelValue: boolean;
  /** The switch takes no press, e.g. while the Winnie is being created. */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  /** The value asked for by a press. */
  "update:modelValue": [value: boolean];
}>();

const descriptionId = useId();
const noteId = useId();
/** The lines under the title that describe the switch. */
const describedBy = computed(() => [
  props.description && descriptionId,
  props.note && noteId,
].filter(Boolean).join(" ") || undefined);

const TONES = {
  won: "bg-won-surface text-won-text",
  complete: "bg-complete-surface text-text",
  danger: "bg-danger-surface text-danger-text",
  mist: "bg-gone-surface text-gone-text",
  lilac: "bg-pinned text-on-accent",
  plain: "bg-surface-sunken text-text",
  cocoa: "bg-text text-surface",
} as const;

/**
 * A press on the row outside the switch presses the switch; the switch's own press is its own, and so is the ⓘ's.
 * @param event the click, wherever on the row it landed
 */
function press(event: MouseEvent) {
  if (props.disabled || (event.target as Element).closest("[role=switch], button"))
    return;
  emit("update:modelValue", !props.modelValue);
}
</script>

<template>
  <!-- The switch is the keyboard's stop: the row's press is the pointer's larger target for the same action. -->
  <div
    data-setting-row
    class="flex min-h-16 items-center gap-3.5 px-1.5 py-2.5 max-sm:gap-3"
    :class="disabled ? 'cursor-default' : 'cursor-pointer'"
    @click="press"
  >
    <span class="flex min-w-0 flex-1 items-center gap-3.5 max-sm:gap-3">
      <span
        aria-hidden="true"
        class="flex size-10 flex-none items-center justify-center rounded-full"
        :class="[TONES[tone], disabled && 'opacity-50']"
      >
        <UiIcon
          :name="props.icon"
          fill
          :weight="600"
        />
      </span>
      <span class="flex min-w-0 flex-1 flex-col gap-0.5">
        <!-- The title, what it belongs to and the ⓘ on one line, centred on each other (#796). -->
        <span class="flex flex-wrap items-center gap-x-1.5 gap-y-1 [&>button]:-my-1">
          <span class="text-base leading-[1.3] font-extrabold" :class="disabled ? 'text-text-muted' : 'text-text'">{{ title }}</span>
          <!-- What the setting belongs to, after its name, e.g. the Reset switch's Gauntlet chip (frame 25j). -->
          <slot name="badge" />
          <UiInfoPopover
            v-if="note"
            :label="$t('common.aboutField', { name: title })"
            :text="note"
            :bubble-id="noteId"
          />
        </span>
        <span
          v-if="description"
          :id="descriptionId"
          class="text-sm leading-normal font-semibold [text-wrap:pretty] text-text-muted"
        >
          {{ description }}
        </span>
      </span>
    </span>
    <span class="flex flex-none items-center gap-2">
      <!-- The switch says it is on itself: the word is for the eye. -->
      <span aria-hidden="true" class="min-w-6 text-right text-sm font-extrabold text-text-muted max-sm:hidden">
        {{ modelValue ? $t("workspace.winnieSettings.on") : $t("workspace.winnieSettings.off") }}
      </span>
      <UiSwitch
        :model-value="modelValue"
        :label="title"
        :disabled="disabled"
        :class="disabled && 'cursor-not-allowed'"
        :aria-describedby="describedBy"
        @update:model-value="emit('update:modelValue', $event)"
      />
    </span>
  </div>
</template>
