<script setup lang="ts">
import type { ProfileView } from "~/utils/profile-view";
import type { ProfileWinnie } from "~/utils/profile-winnies";
import { profileViewQuery, readProfileView } from "~/utils/profile-view";

// The Profile (#612, spec #602): the signed-in Owner's own page, behind the Workspace's guard; signed out it sends to
// the Landing. It is a column of parts, each a `<section>` of its own under `app/components/profile/`, in this order:
// the Winnies at a glance, then the Display name, the Avatar, the linked accounts and Delete account, which the later
// tickets add (#613 to #616). A part is one line in the column below, in its own slot; it fetches what it needs itself,
// but for the Owner's Winnies, which the page reads once and hands to every part that needs them.
definePageMeta({
  layout: "profile",
  middleware: "auth",
});

const { data, error } = await useFetch<ProfileWinnie[]>("/api/winnies");
if (error.value)
  throw createError({ statusCode: error.value.statusCode ?? 500, fatal: true });
const winnies = computed(() => data.value ?? []);

// How the Winnies show, their sort and their filter chips (#725): in the address only, so a reload and Back keep them,
// and each change is a new history entry. Nothing stores it.
const route = useRoute();
const router = useRouter();
const view = computed(() => readProfileView(route.query));
/**
 * Writes a new view into the address, as a new history entry.
 * @param next the sort and the chips that are on
 */
function showView(next: ProfileView) {
  void router.push({
    query: profileViewQuery(route.query, next),
  });
}

const createWinnie = useTemplateRef("createWinnie");

// The Profile's entrance (#729): its heading and each part come in as the Landing's parts below its hero do, as they
// scroll into view, once per page load.
const root = useTemplateRef<HTMLElement>("root");
usePageEntrance("profile", () => root.value, () => ({ heroInView: false }));

/** The new Winnie is the Workspace's current one now (`useCreateWinnie`): the Owner goes there to fill it. */
async function created() {
  await navigateTo(WORKSPACE_PATH);
}
</script>

<template>
  <div ref="root" class="flex flex-col gap-6 pt-4">
    <div data-entrance="drop" class="flex flex-wrap items-center justify-between gap-3 px-2">
      <h1 class="m-0 [font-family:var(--font-display)] text-[40px] leading-(--leading-label) [font-weight:var(--font-weight-display)] text-text max-sm:text-[34px]">
        {{ $t("profile.heading") }}
      </h1>
      <!-- Overlay settings are the Owner's own too (#688, spec #477 story 3); the hand-off draws no place for the link. -->
      <UiButton
        href="/overlay"
        icon="tune"
        data-profile-overlay-settings
      >
        {{ $t("profile.overlaySettings") }}
      </UiButton>
    </div>

    <ProfileWinnies
      data-entrance="rise"
      :winnies
      :view
      @update:view="showView"
      @create="createWinnie?.open()"
    />

    <ProfileDisplayName data-entrance="rise" />

    <ProfileAvatar data-entrance="rise" />

    <ProfileLinkedAccounts data-entrance="rise" />

    <ProfileDeleteAccount data-entrance="rise" :winnie-count="winnies.length" />

    <WorkspaceCreateWinnieModal ref="createWinnie" @created="created" />

    <WhatsNew />
  </div>
</template>
