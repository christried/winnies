<script setup lang="ts">
import type { ProfileWinnie } from "~/utils/profile-winnies";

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

const createWinnie = useTemplateRef("createWinnie");

/** The new Winnie is the Workspace's current one now (`useCreateWinnie`): the Owner goes there to fill it. */
async function created() {
  await navigateTo(WORKSPACE_PATH);
}
</script>

<template>
  <div class="flex flex-col gap-6 pt-4">
    <h1 class="m-0 px-2 [font-family:var(--font-display)] text-[40px] leading-(--leading-label) [font-weight:var(--font-weight-display)] text-text">
      {{ $t("profile.heading") }}
    </h1>

    <ProfileWinnies :winnies @create="createWinnie?.open()" />

    <ProfileDisplayName />

    <ProfileAvatar />

    <ProfileLinkedAccounts />

    <ProfileDeleteAccount :winnie-count="winnies.length" />

    <WorkspaceCreateWinnieModal ref="createWinnie" @created="created" />

    <WhatsNew />
  </div>
</template>
