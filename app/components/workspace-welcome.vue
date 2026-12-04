<script setup lang="ts">
// The welcome's container (#399): the Create Winnie form wired to the product (`useCreateWinnie`, as the modal's), drawn
// by `WelcomeCard`. Creating selects the new Winnie, so the Workspace shows it in the welcome's place.
const user = useCurrentUser();
const form = useCreateWinnie();
</script>

<template>
  <WelcomeCard
    :owner-name="user?.name ?? ''"
    :form
  />
</template>
