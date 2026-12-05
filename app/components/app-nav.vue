<script lang="ts" setup>
import type { Language, ThemePreference } from "~~/shared/constants";
import type { ResolvedTheme } from "~/utils/theme-switch";

// The nav (#394, 03-components.md `site-nav`, the prototype's header): a raised pill with the wordmark on the left and
// the controls on the right. One component in the three forms of spec #384, and only a drawing: the container
// (`app-header.vue`) reads the session, the store and the runtime config and hands them in, and acts on what it emits.
// Each control is its own file, so a later ticket replaces one: `winnie-picker.vue` (#395), `share-menu.vue` (#396),
// `settings-controller.vue` (#397, spec #483) and `account-control.vue`.
//
// - `owner`: the wordmark, the picker, Create Winnie, Share, the settings cog and the avatar.
// - `no-winnies`: the wordmark, the settings cog and the avatar (#326; the handoff's frame 02 differs).
// - `signed-out`: the wordmark, the settings cog and Sign in with Discord (spec #384, user story 72).
//
// No version badge and no Report an issue (#497): the footer has both. The nav keeps one row at every width; below `lg`
// (#497 on a phone, #549 up to a laptop, where German's words did not fit) Create Winnie and Share are icon buttons with
// their names as tooltips, and below `xl` the picker shows only its caret. The kit's
// forms are props, not breakpoints, so each width renders its own and the other is `display: none`, out of the tab order
// and the accessibility tree.
const props = withDefaults(defineProps<{
  /** Which of the three forms. */
  form: NavForm;
  /** The theme preference in force. */
  themePreference: ThemePreference;
  /** What the system prefers, the theme "Match system" resolves to. */
  systemTheme?: ResolvedTheme;
  /** The Preference's Reduce motion, without the device's. */
  reduceMotion?: boolean;
  /** The device asks for reduced motion. */
  deviceReducesMotion?: boolean;
  /** The language the page speaks. */
  language?: Language;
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
  systemTheme: "light",
  reduceMotion: false,
  deviceReducesMotion: false,
  language: "en",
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
  /** Reduce motion was flipped. */
  motion: [reduceMotion: boolean];
  /** The settings controller chose a language. */
  language: [language: Language];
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

const settingsController = useTemplateRef("settingsController");

/** Closes the nav's popovers that stay open on their own: the container calls it on a page change. */
function closePopovers() {
  settingsController.value?.close();
}

defineExpose({
  /** Closes the settings popover; the focus stays where it is. */
  closePopovers,
});
</script>

<template>
  <nav
    :aria-label="$t('nav.main')"
    class="relative z-20 flex min-h-(--nav-h) items-center gap-2.5 rounded-(--nav-radius) bg-surface py-3 pr-3 pl-6 shadow-raised max-sm:gap-1 max-sm:pr-2 max-sm:pl-4"
  >
    <!-- On a phone the wordmark is smaller, as the Landing's is (#464), so the row has room for every control. -->
    <AppWordmark class="max-sm:[zoom:0.75]" />

    <WinniePicker
      v-if="owner && currentWinnie"
      :current-winnie="currentWinnie"
      :winnies="[...winnies]"
      class="ms-1.5 max-sm:ms-0"
      @update:current-winnie="winnie => $emit('select', winnie)"
      @create="$emit('create')"
    />

    <div class="min-w-2 flex-1 max-sm:min-w-0" />

    <template v-if="owner">
      <UiButton
        variant="pinned"
        icon="add"
        class="max-lg:hidden"
        @click="$emit('create')"
      >
        {{ $t("nav.createWinnie") }}
      </UiButton>
      <UiIconButton
        variant="pinned"
        icon="add"
        :label="$t('nav.createWinnie')"
        size="sm"
        class="lg:hidden"
        @click="$emit('create')"
      />
    </template>

    <template v-if="owner && currentWinnie && shareUrl">
      <ShareMenu :share-url="shareUrl" class="max-lg:hidden" />
      <ShareMenu
        :share-url="shareUrl"
        compact
        class="lg:hidden"
      />
    </template>

    <SettingsController
      ref="settingsController"
      :preference="themePreference"
      :system-theme="systemTheme"
      :reduce-motion="reduceMotion"
      :device-reduces-motion="deviceReducesMotion"
      :language="language"
      @change="preference => $emit('theme', preference)"
      @motion="value => $emit('motion', value)"
      @language="value => $emit('language', value)"
    />

    <AccountControl
      :user="accountUser"
      :signing-in="signingIn"
      @sign-in="$emit('signIn')"
      @sign-out="$emit('signOut')"
    />
  </nav>
</template>
