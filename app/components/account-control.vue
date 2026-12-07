<script lang="ts" setup>
import type { SignInProvider } from "#shared/utils/sign-in-provider";

// The nav's account control (#394): Sign in for a visitor, a menu with Discord and Twitch (#575), and the avatar and
// its menu for an Owner. It only draws and reports: the container (`app-header.vue`) signs in and out, so a story renders it without the session.
// An Admin's menu also leads to the admin panel (#584), as a link; nobody else's menu has the entry. Every Owner's menu
// leads to their Profile (#612), directly above Sign out.
const props = withDefaults(defineProps<{
  /** The signed-in Owner; `null` draws Sign in. */
  user: NavUser | null;
  /** The provider the browser is leaving for, while a sign-in is under way: Sign in is busy until the page leaves. */
  signingInWith?: SignInProvider;
}>(), {
  signingInWith: undefined,
});

defineEmits<{
  /** A provider was chosen in the Sign in menu. */
  signIn: [provider: SignInProvider];
  /** Sign out was chosen in the account menu. */
  signOut: [];
}>();

const initial = computed(() => props.user
  ? avatarInitial(props.user.name)
  : "");
</script>

<template>
  <!-- One "Sign in" at every width, so the nav keeps one row on a phone (#497). -->
  <SignInMenu
    v-if="!user"
    :signing-in-with
    @sign-in="provider => $emit('signIn', provider)"
  />

  <UiMenu
    v-else
    :heading="$t('account.signedInAs', { name: user.name })"
  >
    <template #trigger="{ trigger }">
      <!-- The avatar is the glyph (03-components.md `avatar`, nav 48px): the provider's picture, else the initial on Lilac.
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
    <UiMenuItem
      v-if="isAdmin(user)"
      icon="shield"
      to="/admin"
    >
      {{ $t("account.admin") }}
    </UiMenuItem>
    <UiMenuItem
      icon="person"
      to="/profile"
    >
      {{ $t("account.profile") }}
    </UiMenuItem>
    <UiMenuItem icon="logout" @click="$emit('signOut')">
      {{ $t("account.signOut") }}
    </UiMenuItem>
  </UiMenu>
</template>
