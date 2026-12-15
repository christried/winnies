<script lang="ts" setup>
import type { SignInProvider } from "#shared/utils/sign-in-provider";

// The nav's account control (#394): Sign in for a visitor, a menu with Discord and Twitch (#575), and the avatar and
// its menu for an Owner. It only draws and reports: the container (`app-header.vue`) signs in and out, so a component test renders it without the session.
// An Admin's menu also leads to the admin panel (#584), as a link; nobody else's menu has the entry. Every Owner's menu
// leads to their Profile (#612) and to their Overlay settings (#819), in that order, directly above Sign out.
withDefaults(defineProps<{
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
      <!-- The avatar is the glyph (03-components.md `avatar`, the icon button's 52px, #638): the Owner's Avatar (#614), which is their
           uploaded picture, the provider's picture or the initial on Lilac, as they chose.
           The `avatar` button is its disc and Lilac lip, and lifts and presses as the clay does (#568).
           `align-top`: a picture's bottom is the button's baseline, and on the menu's line it would leave a descender's
           room under the disc, so the nav would centre the disc higher than the cog beside it (#662). -->
      <UiIconButton
        v-bind="trigger"
        :label="$t('account.label', { name: user.name })"
        variant="avatar"
        class="align-top"
      >
        <span
          class="flex size-full items-center justify-center overflow-hidden rounded-full bg-pinned [font-family:var(--font-display)] text-[19px] leading-none [font-weight:var(--font-weight-display)] text-on-accent"
        >
          <AvatarFace :owner="user" />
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
    <UiMenuItem
      icon="tune"
      to="/overlay"
    >
      {{ $t("account.overlaySettings") }}
    </UiMenuItem>
    <UiMenuItem icon="logout" @click="$emit('signOut')">
      {{ $t("account.signOut") }}
    </UiMenuItem>
  </UiMenu>
</template>
