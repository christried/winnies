<script setup lang="ts">
import type { Language } from "#shared/constants";

// The Overlay's offline chip (#451, B02, #173): while the poll is Reconnecting, the card's header shows the kit's
// `offline` state pill, `cloud_off` and "Offline", and nothing else: never a banner over gameplay. It scale-pops in
// (`m.pop`, B02's "chip scale-pops in"); under reduced motion it appears without the pop. On Back live it simply leaves.
const props = defineProps<{
  /** The language its word is in: the card's (#545) */
  language: Language;
}>();

const m = useWinniesMotion();
const chip = useTemplateRef<HTMLElement>("chip");

onMounted(() => {
  m.pop(chip.value);
});
</script>

<template>
  <span
    ref="chip"
    data-offline-chip
    class="flex flex-none"
  >
    <UiStatePill
      variant="offline"
      :language="props.language"
    />
  </span>
</template>
