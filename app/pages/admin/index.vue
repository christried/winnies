<script setup lang="ts">
import type { AdminWinnie } from "#shared/utils/admin-winnie";

// The admin panel's door (#584, spec #566): the list of every Winnie across all Owners. The middleware hides the page
// from everyone but an Admin; the API route checks the role itself, and what it refuses is the 404 page here too, as
// for an Admin whose role was taken away while their session still names it.
definePageMeta({
  layout: "admin",
  middleware: "admin",
});

const { data: winnies, error } = await useFetch<AdminWinnie[]>("/api/admin/winnies");
if (error.value) {
  throw createError({
    statusCode: error.value.statusCode === 404
      ? 404
      : 500,
    fatal: true,
  });
}
</script>

<template>
  <AdminWinnies :winnies="winnies ?? []" />
</template>
