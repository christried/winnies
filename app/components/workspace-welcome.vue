<script setup lang="ts">
// The welcome's container (#399): the Create Winnie form wired to the product (`useCreateWinnie`, as the modal's), drawn
// by `WelcomeCard`. Creating selects the new Winnie, so the Workspace shows it in the welcome's place.
const user = useCurrentUser();
const form = useCreateWinnie();
const { name, error, refusals, formError, pending, quota } = form;
</script>

<template>
  <WelcomeCard
    :owner-name="user?.name ?? ''"
    :name="name"
    :error="error"
    :refusals="refusals"
    :form-error="formError"
    :pending="pending"
    :quota="quota"
    @update:name="form.input"
    @submit="form.submit"
  />
</template>
