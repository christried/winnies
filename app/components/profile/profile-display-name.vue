<script lang="ts" setup>
import { apiErrorMessage, serverFieldError } from "~/utils/api-error";

// The Profile's Display name part (#613), wired: it saves through the Owner's own route and puts the saved name into
// the session's user at once, so the account menu shows it without a reload. The drawing is
// `profile-display-name-field.vue`.

/** What the route answers. */
interface SavedName {
  /** The name as stored, trimmed. */
  name: string;
}

const user = useCurrentUser();
const { t } = useI18n();

const busy = ref(false);
const error = ref<string>();
const saves = ref(0);

/**
 * Saves the name, and on success puts it into the session's user.
 * @param name a name that fits, trimmed
 */
async function save(name: string) {
  busy.value = true;
  error.value = undefined;
  try {
    const saved = await $fetch<SavedName>("/api/user/name", {
      method: "PUT",
      body: { name },
    });
    if (user.value)
      user.value.name = saved.name;
    saves.value++;
  }
  catch (failure) {
    error.value = serverFieldError(failure, "name", t) ?? apiErrorMessage(failure, t, t("profile.displayName.saveFailed"));
  }
  finally {
    busy.value = false;
  }
}
</script>

<template>
  <ProfileDisplayNameField
    v-if="user"
    :name="user.name"
    :busy
    :error
    :saves
    @save="save"
  />
</template>
