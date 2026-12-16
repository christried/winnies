<script lang="ts" setup>
// The Profile's surface (#612, spec #602): the Workspace's look with no Dialect, under the nav of an Owner without a
// current Winnie (wordmark, settings, avatar: no picker, no Create Winnie, no Share), as the admin panel's. A layout of
// its own, not `default`: that one loads the Owner's Winnies into the Workspace's store and selects one, which the
// Profile shows none of. The hand-off draws the Profile only on a phone (21a-phone to 21c-phone, #675); on the desktop (`docs/design-deviations.md`) it is built from the kit and is
// usable on a phone.
useDialect(null);

// A page whose meta says `wide` (the Overlay settings, #825) takes the window's full width, not the Profile's column.
const route = useRoute();
const wide = computed(() => route.meta.wide === true);

const root = useTemplateRef<HTMLElement>("root");
const clock = provideSurfaceClock();
provideWinniesMotion({ root, interval: clock.interval });

const { toasts, dismiss } = useToast();
const user = useCurrentUser();
const { appVersion } = useRuntimeConfig().public;
const { theme: preference, systemTheme, reduceMotion, deviceReducesMotion, language, look, setTheme, setReduceMotion, setLanguage, setLook } = usePreference();
// Kawaii's particles only: Minimal has none (spec #653), so the layer is not there to start a burst.
const lookInForce = useLook();
const { brand } = useAppConfig();
const { t } = useI18n();

useHead({
  title: () => t("profile.tabTitle", { brand: brand.name }),
});
</script>

<template>
  <div ref="root" class="min-h-dvh">
    <div class="mx-auto flex flex-col gap-2 p-4" :class="wide ? 'max-w-none' : 'max-w-270'">
      <header>
        <AppNav
          form="no-winnies"
          :theme-preference="preference"
          :system-theme
          :reduce-motion
          :device-reduces-motion
          :language
          :look
          :user
          @theme="setTheme"
          @motion="setReduceMotion"
          @language="setLanguage"
          @look="setLook"
          @sign-out="signOutToLanding()"
        />
      </header>
      <main>
        <slot />
      </main>
      <AppFooter :version="appVersion" />
    </div>
    <ParticleLayer v-if="lookInForce === 'kawaii'" />
    <LiveRegion />
    <UiToastStack :toasts="toasts" @dismiss="dismiss" />
  </div>
</template>
