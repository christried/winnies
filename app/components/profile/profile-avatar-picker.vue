<script lang="ts" setup>
import type { AvatarChoice } from "#shared/constants";
import type { AvatarFileRefusal, AvatarOwner } from "~/utils/avatar";
import type { MessageKey } from "~/utils/translate";
import { AVATAR_TYPES, MAX_AVATAR_FILE_BYTES } from "#shared/constants";
import { avatarFileRefusal } from "~/utils/avatar";
import { shrinkAvatar } from "~/utils/avatar-shrink";

// The Profile's Avatar part (#614, spec #602 stories 59 to 66): the Owner's Avatar on a disc, the choice between the
// sign-in picture, their uploaded picture and their initial, and the upload. A picked file is checked here, before
// anything is sent (type, then the 5 MB), and refused with the reason; one that passes is cut to its centred square
// and shrunk (`shrinkAvatar`), and the disc previews exactly what Save picture will send. A drawing only: its
// container (`profile-avatar.vue`) saves, chooses and removes. The hand-off draws the Profile only on a phone (21a-phone to 21c-phone, #675); on the desktop it is built from the kit
// in the Workspace's look (`docs/design-deviations.md`).
const props = withDefaults(defineProps<{
  /** The Owner as the session carries them: their name, sign-in picture, choice and upload. */
  owner: AvatarOwner;
  /** A save, a choice or Remove picture is under way: nothing else can be started. */
  busy?: boolean;
  /** Why the server refused the last Save picture, e.g. the Avatar upload Quota (#636); shown until another file is picked. */
  error?: string;
}>(), {
  busy: false,
  error: undefined,
});

const emit = defineEmits<{
  /** Save picture was pressed: the previewed picture, ready to send. */
  save: [picture: Blob];
  /** Another Avatar was chosen in the group. */
  choose: [choice: AvatarChoice];
  /** Remove picture was pressed. */
  remove: [];
}>();

const { t } = useI18n();

/** Why the picker refuses a file: the checks before sending, or a picture the browser cannot read. */
type Refusal = AvatarFileRefusal | "unreadable";

const REFUSAL_WORDS = {
  "wrong-type": "profile.avatar.refusal.wrongType",
  "too-big": "profile.avatar.refusal.tooBig",
  "unreadable": "profile.avatar.refusal.unreadable",
} as const satisfies Record<Refusal, MessageKey>;

const ACCEPT = AVATAR_TYPES.join(",");
const MAX_MEGABYTES = MAX_AVATAR_FILE_BYTES / (1024 * 1024);

/** A picked picture that passed the checks. */
interface Picked {
  /** The picture as it will be sent. */
  picture: Blob;
  /** The address the preview loads it from. */
  url: string;
}

const picked = shallowRef<Picked | null>(null);
const refusal = ref<Refusal | null>(null);
// The server's refusal stays with the preview it refused; picking another file or Cancel takes it away
const serverError = ref(props.error);
watch(() => props.error, (error) => {
  serverError.value = error;
});

const hasUpload = computed(() => Boolean(props.owner.avatarHash));
const choice = computed<AvatarChoice>(() => props.owner.avatar ?? "sign-in");

// The uploaded picture is a choice only for an Owner who has one.
const options = computed(() => [
  {
    value: "sign-in" as const,
    label: t("profile.avatar.choice.signIn"),
  },
  ...(hasUpload.value
    ? [
        {
          value: "upload" as const,
          label: t("profile.avatar.choice.upload"),
        },
      ]
    : []),
  {
    value: "initial" as const,
    label: t("profile.avatar.choice.initial"),
  },
]);

/**
 * Drops the preview and frees its picture.
 */
function clear() {
  serverError.value = undefined;
  if (picked.value)
    URL.revokeObjectURL(picked.value.url);
  picked.value = null;
}

/**
 * Takes a picked file: refuses it with the reason, or previews what will be sent.
 * @param file the file from the device
 */
async function pick(file: File) {
  clear();
  refusal.value = avatarFileRefusal(file);
  if (refusal.value)
    return;
  try {
    const picture = await shrinkAvatar(file);
    picked.value = {
      picture,
      url: URL.createObjectURL(picture),
    };
  }
  catch {
    refusal.value = "unreadable";
  }
}

// A saved picture is the Owner's upload now: the disc shows it, and the preview is over.
watch(() => props.owner.avatarHash, clear);
onBeforeUnmount(clear);
</script>

<template>
  <section
    data-profile-part="avatar"
    aria-labelledby="profile-avatar-heading"
    class="flex flex-col gap-5 rounded-(--card-radius) bg-surface px-7 py-8 shadow-raised-lg max-sm:gap-3.5 max-sm:px-[18px] max-sm:pt-5 max-sm:pb-[22px]"
  >
    <div class="flex flex-col gap-1.5 px-1">
      <!-- The file hint is the info popover beside the heading (#664), the Avatar's label. -->
      <div class="flex items-center gap-2">
        <h2
          id="profile-avatar-heading"
          class="m-0 [font-family:var(--font-display)] text-[28px] leading-(--leading-label) [font-weight:var(--font-weight-display)] text-text max-sm:text-[24px]"
        >
          {{ $t("profile.avatar.heading") }}
        </h2>
        <UiInfoPopover
          :label="$t('common.aboutField', { name: $t('profile.avatar.heading') })"
          :text="$t('profile.avatar.hint', { megabytes: MAX_MEGABYTES })"
        />
      </div>
      <p class="m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted max-sm:text-[15px] max-sm:leading-normal">
        {{ $t("profile.avatar.lead") }}
      </p>
    </div>

    <!-- On a phone (#675, frames 21a-phone and 21b-phone) the disc sits beside Upload picture and Remove picture, and the
         choices run under both as a list (the column below lets its parts into this row); a preview fills the part,
         centred with its caption, Save picture and Cancel at the part's width under it. -->
    <div
      class="flex items-center gap-6 px-1 max-sm:gap-4"
      :class="picked ? 'max-sm:flex-col' : 'max-sm:flex-wrap'"
    >
      <!-- The disc: the nav's avatar (03-components.md `avatar`), twice its size. It shows the Avatar in force, or the
           preview of a picked picture. -->
      <span
        role="img"
        data-avatar-disc
        :data-preview="picked ? '' : undefined"
        :aria-label="picked ? $t('profile.avatar.preview') : $t('profile.avatar.current')"
        class="flex size-24 flex-none items-center justify-center overflow-hidden rounded-full bg-pinned [font-family:var(--font-display)] text-[38px] leading-none [font-weight:var(--font-weight-display)] text-on-accent shadow-[0_var(--lip-sm)_0_0_var(--color-pinned-lip)]"
        :class="picked ? 'max-sm:size-32' : 'max-sm:size-22'"
      >
        <img
          v-if="picked"
          alt=""
          :src="picked.url"
          class="size-full object-cover"
        >
        <AvatarFace v-else :owner />
      </span>
      <!-- The phone's caption under the preview. The disc carries the same name, so a screen reader hears it once. -->
      <p
        v-if="picked"
        data-preview-caption
        aria-hidden="true"
        class="m-0 hidden text-[13px] [font-weight:var(--font-weight-strong)] text-text-muted max-sm:-mt-1 max-sm:block"
      >
        {{ $t("profile.avatar.preview") }}
      </p>

      <div class="flex min-w-0 flex-col items-start gap-4 max-sm:contents">
        <!-- A picked picture waits for Save picture or Cancel; the choice and the rest come back after. -->
        <template v-if="picked">
          <div class="flex flex-wrap gap-2.5 max-sm:flex-col max-sm:self-stretch">
            <UiButton
              variant="primary"
              icon="check"
              :busy
              :busy-label="$t('profile.avatar.saving')"
              class="max-sm:w-full"
              @click="emit('save', picked.picture)"
            >
              {{ $t("profile.avatar.save") }}
            </UiButton>
            <UiButton
              variant="ghost"
              :disabled="busy"
              class="max-sm:w-full"
              @click="clear"
            >
              {{ $t("profile.avatar.cancel") }}
            </UiButton>
          </div>
        </template>
        <template v-else>
          <UiChoiceGroup
            :model-value="choice"
            :options
            :label="$t('profile.avatar.choice.label')"
            :disabled="busy"
            class="max-sm:order-1 max-sm:basis-full"
            @update:model-value="value => emit('choose', value)"
          />
          <div class="flex flex-wrap gap-2.5 max-sm:min-w-0 max-sm:flex-1 max-sm:flex-col max-sm:items-start max-sm:gap-2">
            <UiFileButton
              :accept="ACCEPT"
              :disabled="busy"
              @pick="pick"
            >
              {{ $t("profile.avatar.upload") }}
            </UiFileButton>
            <UiButton
              v-if="hasUpload"
              variant="ghost"
              icon="delete"
              :disabled="busy"
              @click="emit('remove')"
            >
              {{ $t("profile.avatar.remove") }}
            </UiButton>
          </div>
        </template>

        <UiFieldMessage
          v-if="refusal"
          variant="error"
          class="mt-0 pl-1 max-sm:order-2 max-sm:basis-full"
        >
          {{ $t(REFUSAL_WORDS[refusal], { megabytes: MAX_MEGABYTES }) }}
        </UiFieldMessage>
        <UiFieldMessage
          v-else-if="serverError"
          variant="error"
          class="mt-0 pl-1 max-sm:order-2 max-sm:basis-full"
        >
          {{ serverError }}
        </UiFieldMessage>
      </div>
    </div>
  </section>
</template>
