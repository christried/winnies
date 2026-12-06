<script lang="ts" setup>
// The nav's account control (#394): Sign in with Discord for a visitor, the avatar and its menu for an Owner. It only
// draws and reports: the container (`app-header.vue`) signs in and out, so a story renders it without the session.
const props = withDefaults(defineProps<{
  /** The signed-in Owner; `null` draws Sign in with Discord. */
  user: NavUser | null;
  /** A sign-in is under way: the button stays pressed-off until the page leaves for Discord. */
  signingIn?: boolean;
}>(), {
  signingIn: false,
});

defineEmits<{
  /** Sign in with Discord was pressed. */
  signIn: [];
  /** Sign out was chosen in the account menu. */
  signOut: [];
}>();

const initial = computed(() => props.user
  ? avatarInitial(props.user.name)
  : "");
</script>

<template>
  <UiButton
    v-if="!user"
    variant="primary"
    :disabled="signingIn"
    @click="$emit('signIn')"
  >
    <!-- On a phone it reads "Sign in", as the Landing's nav does (#464), so the nav keeps one row (#497). -->
    <span class="max-sm:sr-only">{{ $t("account.signInWithDiscord") }}</span>
    <span aria-hidden="true" class="sm:hidden">{{ $t("account.signIn") }}</span>
  </UiButton>

  <UiMenu
    v-else
    :heading="$t('account.signedInAs', { name: user.name })"
  >
    <template #trigger="{ trigger }">
      <!-- The avatar is the glyph (03-components.md `avatar`, nav 48px): the Discord picture, else the initial on Lilac.
           The `avatar` button is its disc and Lilac lip, and lifts and presses as the clay does (#568). -->
      <UiIconButton
        v-bind="trigger"
        :label="$t('account.label', { name: user.name })"
        variant="avatar"
      >
        <span
          class="flex size-full items-center justify-center overflow-hidden rounded-full bg-pinned [font-family:var(--font-display)] text-[19px] leading-none [font-weight:var(--font-weight-display)] text-on-accent"
        >
          <img
            v-if="user.image"
            alt=""
            :src="user.image"
            class="size-full object-cover"
          >
          <template v-else>{{ initial }}</template>
        </span>
      </UiIconButton>
    </template>
    <UiMenuItem icon="logout" @click="$emit('signOut')">
      {{ $t("account.signOut") }}
    </UiMenuItem>
  </UiMenu>
</template>
