<script setup lang="ts">
import type { AdminWinnieDetail } from "#shared/utils/admin-winnie";
import type { AdminWinnieActions } from "~/utils/admin-winnies";

// The admin panel's Winnie (#585, spec #566): any Owner's Winnie, to repair. The middleware hides the page from everyone
// but an Admin; the API checks the role itself, and what it refuses, or a Winnie that is not there, is the 404 page.
// Every write goes to the admin API and then loads the Winnie again, so the table shows what the server stored, with
// the Counter, Won and Complete rules applied.
definePageMeta({
  layout: "admin",
  middleware: "admin",
});

const route = useRoute();
const id = computed(() => String(route.params.id));
const { t } = useI18n();

const { data: winnie, error, refresh } = await useFetch<AdminWinnieDetail>(() => `/api/admin/winnies/${id.value}`);
if (error.value) {
  throw createError({
    statusCode: error.value.statusCode === 404 || error.value.statusCode === 400
      ? 404
      : 500,
    fatal: true,
  });
}

const actions: AdminWinnieActions = {
  async rename(name) {
    await $fetch(`/api/admin/winnies/${id.value}`, {
      method: "PATCH",
      body: { name },
    });
    await refresh();
  },
  async deleteWinnie() {
    const name = winnie.value?.name ?? "";
    await $fetch(`/api/admin/winnies/${id.value}`, { method: "DELETE" });
    useToast().success(t("workspace.deleteWinnie.deleted", { name }));
    await navigateTo("/admin");
  },
  async editChallenge(challengeId, body) {
    await $fetch(`/api/admin/challenges/${challengeId}`, { method: "PATCH", body });
    await refresh();
  },
  async deleteChallenge(challengeId) {
    await $fetch(`/api/admin/challenges/${challengeId}`, { method: "DELETE" });
    await refresh();
  },
};
</script>

<template>
  <AdminWinnieRepair
    v-if="winnie"
    :winnie
    :actions
  />
</template>
