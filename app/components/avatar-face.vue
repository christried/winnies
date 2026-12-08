<script lang="ts" setup>
import type { AvatarOwner } from "~/utils/avatar";

// What an Avatar's disc holds (#614, spec #602): the Owner's uploaded picture, the picture their first sign-in
// brought, or their initial, as they chose (`shownAvatar`). It fills the disc its parent draws, which also sets the
// initial's type: the nav's account control and the Profile's Avatar part.
const props = defineProps<{
  /** The Owner, as the session carries them. */
  owner: AvatarOwner;
}>();

const shown = computed(() => shownAvatar(props.owner));
</script>

<template>
  <!-- Decorative: whatever holds the disc names the Owner. -->
  <img
    v-if="'picture' in shown"
    alt=""
    :src="shown.picture"
    class="size-full object-cover"
  >
  <template v-else>
    {{ shown.initial }}
  </template>
</template>
