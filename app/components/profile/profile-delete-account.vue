<script setup lang="ts">
import { isAdmin } from "#shared/utils/admin";

// The Profile's Delete account part as the page mounts it (#616, spec #602 stories 73 to 77): the drawing over the
// session's user. A held confirm deletes the account; the answer ends the session, and the browser loads the Landing
// afresh as a visitor's page, where the toast says the account is deleted (`utils/delete-account.ts`). A delete that
// fails removed nothing: the confirm stays open with its error and Try again.
defineProps<{
  /** How many Winnies go with the account: the page's list of them. */
  winnieCount: number;
}>();

const user = useCurrentUser();
const admin = computed(() => isAdmin(user.value));

const pending = ref(false);
const failed = ref(false);

/** The held confirm: deletes the account, then the Landing; a failure keeps the confirm open with Try again. */
async function confirm() {
  if (pending.value)
    return;
  pending.value = true;
  failed.value = false;
  try {
    await $fetch("/api/user", { method: "DELETE" });
  }
  catch {
    pending.value = false;
    failed.value = true;
    return;
  }
  await reloadNuxtApp({ path: ACCOUNT_DELETED_PATH });
}
</script>

<template>
  <ProfileDeleteAccountPanel
    v-if="user"
    :winnie-count
    :admin
    :pending
    :failed
    @confirm="confirm"
  />
</template>
