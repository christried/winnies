<script lang="ts" setup>
import type { AvatarChoice } from "#shared/constants";
import { avatarChoiceMessage } from "~/utils/avatar";

// The Profile's Avatar part as the page mounts it (#614, spec #602): the picker over the session's user. It sends the
// upload, the choice and Remove picture, and puts what the server answered, the choice and the upload's hash, into
// the session's user, so the nav's account control and the picker draw the new Avatar at once. A saved or removed
// picture and a saved choice are said in a toast, which announces it. A refused Save picture, such as the fourth upload
// of the Avatar upload Quota (#636), is said under the preview it refused; every other failure in an error toast.

/** What a write answers: the choice and the upload's hash, as the session carries them now. */
interface SessionAvatar {
  /** Which Avatar is in force. */
  avatar: AvatarChoice;
  /** The uploaded picture's content hash, null without one. */
  avatarHash: string | null;
}

const user = useCurrentUser();
const toast = useToast();
const { t } = useI18n();

const busy = ref(false);
/** Why the server refused the last Save picture. */
const saveError = ref<string>();

/**
 * Runs one write: busy while it runs, the answer into the session's user, a failure into an error toast.
 * @param write the request
 * @param done the sentence a success says, if it says one
 * @param inline the failure goes under the picker instead of into a toast
 */
async function run(write: () => Promise<SessionAvatar>, done?: string, inline = false) {
  if (busy.value || !user.value)
    return;
  busy.value = true;
  saveError.value = undefined;
  try {
    const saved = await write();
    if (user.value) {
      user.value = {
        ...user.value,
        ...saved,
      };
    }
    if (done)
      toast.success(done);
  }
  catch (error) {
    if (inline)
      saveError.value = apiErrorMessage(error, t);
    else
      toast.error(apiErrorMessage(error, t));
  }
  finally {
    busy.value = false;
  }
}

/**
 * Sends the previewed picture as the request's body: the file itself, under its own type.
 * @param picture what the picker shrank
 * @returns the write, settled once it is saved or refused
 */
function save(picture: Blob) {
  return run(() => $fetch<SessionAvatar>("/api/user/avatar", {
    method: "PUT",
    body: picture,
    headers: { "content-type": picture.type },
  }), t("profile.avatar.saved"), true);
}

/**
 * Saves which Avatar the Owner chose, and says so.
 * @param choice the sign-in picture, the upload or the initial
 * @returns the write, settled once it is saved or refused
 */
function choose(choice: AvatarChoice) {
  return run(() => $fetch<SessionAvatar>("/api/user/avatar-choice", {
    method: "PUT",
    body: { avatar: choice },
  }), avatarChoiceMessage(choice, t));
}

/**
 * Remove picture: deletes the upload, which brings back the sign-in picture.
 * @returns the write, settled once it is done or refused
 */
function remove() {
  return run(() => $fetch<SessionAvatar>("/api/user/avatar", { method: "DELETE" }), t("profile.avatar.removed"));
}
</script>

<template>
  <ProfileAvatarPicker
    v-if="user"
    :owner="user"
    :busy
    :error="saveError"
    @save="save"
    @choose="choose"
    @remove="remove"
  />
</template>
