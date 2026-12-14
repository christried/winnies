<script setup lang="ts">
import { useWinnieStore } from "~/stores/winnies";

// The welcome's container (#399), drawn by `WelcomeCard`. Its Create Winnie opens the Create Winnie dialog with the name
// in its field, empty included (#793): the dialog creates the Winnie and selects it, so the Workspace shows it in the
// welcome's place. A cancelled dialog gives its last name back to the field. A Winnie made on another device shows too
// (#669), once the live Workspace's poll finds it, but not while a name is typed here: the welcome keeps it until the
// field is empty again.
const user = useCurrentUser();
const name = ref("");
const winnieStore = useWinnieStore();
const openCreateWinnie = useOpenCreateWinnie();
watch(() => name.value !== "", typed => winnieStore.welcomeTyped(typed), { immediate: true });
onUnmounted(() => winnieStore.welcomeTyped(false));

/** Opens Create Winnie with the field's name; a cancel puts the dialog's name in the field. */
async function create() {
  const outcome = await openCreateWinnie(name.value);
  if (!outcome.created && outcome.name !== undefined)
    name.value = outcome.name;
}
</script>

<template>
  <WelcomeCard
    v-model:name="name"
    :owner-name="user?.name ?? ''"
    @create="create()"
  />
</template>
