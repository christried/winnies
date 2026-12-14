<script lang="ts" setup>
import type { Language, Look, ThemePreference } from "~~/shared/constants";
import type { SignInProvider } from "#shared/utils/sign-in-provider";
import type { ResolvedTheme } from "~/utils/theme-switch";

// The nav (#394, 03-components.md `site-nav`, the prototype's header): a raised pill with the wordmark on the left and
// the controls on the right. One component in the three forms of spec #384, and only a drawing: the container
// (`app-header.vue`) reads the session, the store and the runtime config and hands them in, and acts on what it emits.
// Each control is its own file, so a later ticket replaces one: `winnie-picker.vue` (#395), `share-menu.vue` (#396),
// `settings-controller.vue` (#397, spec #483) and `account-control.vue`.
//
// - `owner`: the wordmark, the picker, Create Winnie, Share, the settings cog and the avatar.
// - `no-winnies`: the wordmark, the settings cog and the avatar (#326; the handoff's frame 02 differs).
// - `signed-out`: the wordmark, the settings cog and Sign in, a menu with Discord and Twitch (spec #384, user story 72; #575).
//
// No version badge and no Report an issue (#497): the footer has both. On a phone the nav is one row 70px tall
// (#673, frame 04-phone, 03-components.md December 2026 `site-nav`): the wordmark at 65%, the picker with the Winnie's
// name cut, Share as a Pink icon button, the cog and the Avatar, every control 44px. Create Winnie is not in the nav on
// a phone: it sits at the foot of the picker and in the welcome. From `sm` up the controls keep their words, and where they and the wordmark with the picker do not fit one row, as with
// German's longer words on a tablet (#549), the controls drop to a second row. The kit's
// forms are props, not breakpoints, so each width renders its own and the other is `display: none`, out of the tab order
// and the accessibility tree.
const props = withDefaults(defineProps<{
  /** Which of the three forms. */
  form: NavForm;
  /** The theme preference in force. */
  themePreference: ThemePreference;
  /** What the system prefers, the theme System resolves to. */
  systemTheme?: ResolvedTheme;
  /** The Preference's Reduce motion, without the device's. */
  reduceMotion?: boolean;
  /** The device asks for reduced motion. */
  deviceReducesMotion?: boolean;
  /** The language the page speaks. */
  language?: Language;
  /** The Look chosen in the Preference. */
  look?: Look;
  /** The signed-in Owner; the two Owner forms need one. */
  user?: NavUser | null;
  /** The Owner's Winnies, for the picker. */
  winnies?: readonly WinnieRow[];
  /** The Winnie on show; the picker and Share need one. */
  currentWinnie?: WinnieRow | null;
  /** The current Winnie's Shared View address. */
  shareUrl?: string;
  /** The provider the browser is leaving for, while a sign-in is under way. */
  signingInWith?: SignInProvider;
}>(), {
  systemTheme: "light",
  reduceMotion: false,
  deviceReducesMotion: false,
  language: "en",
  look: "kawaii",
  user: null,
  winnies: () => [],
  currentWinnie: null,
  shareUrl: "",
  signingInWith: undefined,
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
  /** The settings controller chose a Look. */
  look: [look: Look];
  /** A provider was chosen in the Sign in menu. */
  signIn: [provider: SignInProvider];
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
    class="relative z-20 flex min-h-(--nav-h) flex-wrap items-center gap-x-2.5 gap-y-2 rounded-(--nav-radius) bg-surface py-3 pr-3 pl-6 shadow-raised max-sm:min-h-[70px] max-sm:flex-nowrap max-sm:gap-1.5 max-sm:py-2 max-sm:pr-2.5 max-sm:pl-3.5 max-sm:[--btn-h:44px] max-sm:[--icon-btn-sm:44px] max-sm:[--icon-btn:44px]"
  >
    <!-- Two groups, so the row can break between them (spec #483, #549): the wordmark and the picker, whose name gives
         way first, and the controls, which keep their words. Where both do not fit on a row the controls drop to a second
         row at the right, as a tablet's width needs for German's longer words; on a phone the row never breaks. -->
    <div class="flex min-w-0 flex-[1_1_0] items-center gap-2.5 max-sm:gap-1.5 sm:min-w-[17rem]">
      <!-- On a phone the wordmark is drawn at 65% (frame 04-phone), so the row has room for the picker's name. -->
      <AppWordmark class="flex-none max-sm:[zoom:0.65]" />

      <WinniePicker
        v-if="owner && currentWinnie"
        :current-winnie="currentWinnie"
        :winnies="[...winnies]"
        class="ms-1.5 min-w-0 max-sm:ms-0"
        @update:current-winnie="winnie => $emit('select', winnie)"
        @create="$emit('create')"
      />
    </div>

    <div class="ms-auto flex flex-none items-center gap-2.5 max-sm:gap-1.5">
      <UiButton
        v-if="owner"
        variant="pinned"
        icon="add"
        class="max-sm:hidden"
        @click="$emit('create')"
      >
        {{ $t("nav.createWinnie") }}
      </UiButton>

      <template v-if="owner && currentWinnie && shareUrl">
        <ShareMenu :share-url="shareUrl" class="max-sm:hidden" />
        <ShareMenu
          :share-url="shareUrl"
          compact
          class="sm:hidden"
        />
      </template>

      <SettingsController
        ref="settingsController"
        :preference="themePreference"
        :system-theme="systemTheme"
        :reduce-motion="reduceMotion"
        :device-reduces-motion="deviceReducesMotion"
        :language="language"
        :look="look"
        @change="preference => $emit('theme', preference)"
        @motion="value => $emit('motion', value)"
        @language="value => $emit('language', value)"
        @look="value => $emit('look', value)"
      />

      <AccountControl
        :user="accountUser"
        :signing-in-with
        @sign-in="provider => $emit('signIn', provider)"
        @sign-out="$emit('signOut')"
      />
    </div>
  </nav>
</template>
