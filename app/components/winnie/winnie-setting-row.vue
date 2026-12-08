<script setup lang="ts">
import type { MaterialIconName } from "~/utils/material-icons";

// One Winnie setting with its switch (#618), as the hand-off's `settings-section` draws its Players row (frame 01a,
// `WinnieSettings.dc.html`): a raised card with the setting's icon on a Pinned disc, its title and what it does, the
// switch's word and the switch. The switch is the kit's `UiSwitch` (`docs/design-deviations.md`); it is named by the
// title and described by the line under it. It only draws and says what was asked: the caller saves.
const props = defineProps<{
  /** The setting's icon, on the disc. */
  icon: MaterialIconName;
  /** The setting's name, also the switch's. */
  title: string;
  /** What the setting does, in one or two sentences. */
  description: string;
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
</script>

<template>
  <div class="flex items-center gap-4 rounded-[30px] bg-surface-raised py-3.5 pr-4 pl-3.5 shadow-[0_4px_0_-1px_var(--color-lip)] max-sm:gap-3">
    <span
      aria-hidden="true"
      class="flex size-[46px] flex-none items-center justify-center rounded-full bg-pinned text-on-accent shadow-[0_4px_0_-1px_var(--color-pinned-lip)]"
    >
      <UiIcon
        :name="props.icon"
        size="lg"
        fill
      />
    </span>
    <div class="flex min-w-0 flex-1 flex-col gap-0.5">
      <span class="[font-family:var(--font-display)] text-[19px] leading-[1.4] [font-weight:var(--font-weight-display)] text-text">
        {{ title }}
      </span>
      <span :id="descriptionId" class="text-sm leading-[1.45] font-semibold [text-wrap:pretty] text-text-muted">
        {{ description }}
      </span>
    </div>
    <!-- The switch says it is on itself: the word is for the eye. -->
    <span aria-hidden="true" class="flex-none text-sm font-extrabold text-text-muted max-sm:hidden">
      {{ modelValue ? $t("workspace.winnieSettings.on") : $t("workspace.winnieSettings.off") }}
    </span>
    <UiSwitch
      :model-value="modelValue"
      :label="title"
      :disabled="disabled"
      :aria-describedby="descriptionId"
      @update:model-value="emit('update:modelValue', $event)"
    />
  </div>
</template>
