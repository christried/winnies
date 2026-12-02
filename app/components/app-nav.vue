<script lang="ts" setup>
import type { ThemePreference } from "~~/shared/constants";

// The nav (#394, 03-components.md `site-nav`, the prototype's header): a raised pill with the wordmark on the left and
// the controls on the right. One component in the three forms of spec #384, and only a drawing: the container
// (`app-header.vue`) reads the session, the store and the runtime config and hands them in, and acts on what it emits.
// Each control is its own file, so a later ticket replaces one: `winnie-picker.vue` (#395), `share-menu.vue` (#396),
// `theme-controller.vue` (#397) and `account-control.vue`.
//
// - `owner`: the picker, Report an issue, Create Winnie, Share, the theme control and the avatar.
// - `no-winnies`: the wordmark, Report an issue, the theme control and the avatar (#326; the handoff's frame 02 differs).
// - `signed-out`: the wordmark, the theme control and Sign in with Discord (spec #384, user story 72; the prototype
//   also has Report an issue).
const props = withDefaults(defineProps<{
  /** Which of the three forms. */
  form: NavForm;
  /** The app's version, for the wordmark's badge. */
  version: string;
  /** The theme preference in force. */
  themePreference: ThemePreference;
  /** The signed-in Owner; the two Owner forms need one. */
  user?: NavUser | null;
  /** The Owner's Winnies, for the picker. */
  winnies?: readonly WinnieRow[];
  /** The Winnie on show; the picker and Share need one. */
  currentWinnie?: WinnieRow | null;
  /** The current Winnie's Shared View address. */
  shareUrl?: string;
  /** A sign-in is under way. */
  signingIn?: boolean;
}>(), {
  user: null,
  winnies: () => [],
  currentWinnie: null,
  shareUrl: "",
  signingIn: false,
});

defineEmits<{
  /** Another Winnie was picked. */
  select: [winnie: WinnieRow];
  /** Create Winnie was pressed. */
  create: [];
  /** The theme control chose a preference. */
  theme: [preference: ThemePreference];
  /** Sign in with Discord was pressed. */
  signIn: [];
  /** Sign out was chosen. */
  signOut: [];
}>();

const owner = computed(() => props.form === "owner");
// An Owner form without a user has nobody to show: it draws as signed out rather than as an empty avatar.
const accountUser = computed(() => props.form === "signed-out"
  ? null
  : props.user);
</script>

<template>
  <nav
    aria-label="Main"
    class="relative z-20 flex min-h-(--nav-h) flex-wrap items-center gap-2.5 rounded-(--nav-radius) bg-surface py-3 pr-3 pl-6 shadow-raised"
  >
    <AppWordmark :version />

    <WinniePicker
      v-if="owner && currentWinnie"
      :current-winnie="currentWinnie"
      :winnies="[...winnies]"
      class="ms-1.5"
      @update:current-winnie="winnie => $emit('select', winnie)"
      @create="$emit('create')"
    />

    <div class="min-w-2 flex-1" />

    <UiButton
      v-if="form !== 'signed-out'"
      variant="ghost"
      icon="bug_report"
      :href="REPORT_ISSUE_URL"
      target="_blank"
      rel="noopener"
    >
      Report an issue
    </UiButton>

    <UiButton
      v-if="owner"
      variant="pinned"
      icon="add"
      @click="$emit('create')"
    >
      Create Winnie
    </UiButton>

    <ShareMenu v-if="owner && currentWinnie && shareUrl" :share-url="shareUrl" />

    <ThemeController :preference="themePreference" @change="preference => $emit('theme', preference)" />

    <AccountControl
      :user="accountUser"
      :signing-in="signingIn"
      @sign-in="$emit('signIn')"
      @sign-out="$emit('signOut')"
    />
  </nav>
</template>
