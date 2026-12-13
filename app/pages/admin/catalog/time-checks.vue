<script setup lang="ts">
// The Catalog's list of Time checks (spec #654): an empty place until its own ticket fills it (#705). Hidden as the
// rest of the panel.
definePageMeta({
  layout: "admin",
  middleware: "admin",
});

const { data: counts } = useAdminCatalogCounts();
</script>

<template>
  <div class="flex flex-col gap-4">
    <AdminCatalogTabs
      current="time-checks"
      :counts="{ games: counts?.unreviewedGames }"
      class="px-1"
    />
    <AdminTimeChecks />
  </div>
</template>
