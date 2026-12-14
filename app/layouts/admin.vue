<script lang="ts" setup>
// The admin panel's surface (#584, spec #566): the Workspace's look with no Dialect, under the nav of an Owner without
// a current Winnie (wordmark, settings, avatar), as the error page has it. A layout of its own, not `default`: that one
// loads the Admin's own Winnies into the store, which no admin page shows. The hand-off has no admin panel
// (`docs/design-deviations.md`); it is built from the kit, desktop-first, and only must not break on a phone.
useDialect(null);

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
const route = useRoute();
// Which of the panel's pages is shown, for its nav (#586).
const page = computed(() => adminPageOf(route.path));
// What waits in the Catalog, for the nav's count (spec #654, #702); none while unread or refused.
const { data: catalogCounts } = useAdminCatalogCounts();
const navCounts = computed(() => catalogCounts.value
  ? {
      catalog: waitingInCatalog(catalogCounts.value),
    }
  : {});

useHead({
  title: () => t("admin.tabTitle", { brand: brand.name }),
});
// Kept out of search (spec #566, story 31): every admin page is in this layout.
useSeoMeta({ robots: "noindex, nofollow" });
</script>

<template>
  <div ref="root" class="min-h-dvh">
    <div class="mx-auto flex max-w-[1240px] flex-col gap-2 p-4">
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
      <AdminNav
        :current="page"
        :counts="navCounts"
        class="px-1 pt-2"
      />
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
