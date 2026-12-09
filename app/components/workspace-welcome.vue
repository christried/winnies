<script setup lang="ts">
import { useWinnieStore } from "~/stores/winnies";

// The welcome's container (#399): the Create Winnie form wired to the product (`useCreateWinnie`, as the modal's), drawn
// by `WelcomeCard`. Creating selects the new Winnie, so the Workspace shows it in the welcome's place. A Winnie made on
// another device does too (#669), once the live Workspace's poll finds it, but not while a name is typed here: the welcome
// keeps it until the field is empty again.
const user = useCurrentUser();
const form = useCreateWinnie();
const winnieStore = useWinnieStore();
watch(() => form.name.value !== "", typed => winnieStore.welcomeTyped(typed), { immediate: true });
onUnmounted(() => winnieStore.welcomeTyped(false));
</script>

<template>
  <WelcomeCard
    :owner-name="user?.name ?? ''"
    :form
  />
</template>
