<script lang="ts" setup>
// The Catalog's list of Time checks (spec #654): for now its card with nothing in it, until its own ticket lists the
// Won Challenges that wait (#705). The same card as the list of Games (`admin-games.vue`).
</script>

<template>
  <section
    aria-labelledby="admin-time-checks-heading"
    class="flex flex-col gap-5 rounded-(--card-radius) bg-surface px-7 py-8 shadow-raised-lg max-sm:px-4"
  >
    <div class="flex flex-col gap-1.5 px-4">
      <h1
        id="admin-time-checks-heading"
        class="m-0 [font-family:var(--font-display)] text-[34px] leading-(--leading-label) [font-weight:var(--font-weight-display)] text-text"
      >
        {{ $t("admin.catalog.timeCheckList.heading") }}
      </h1>
      <p class="m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted">
        {{ $t("admin.catalog.timeCheckList.summary") }}
      </p>
    </div>
    <p
      data-admin-empty
      class="m-0 rounded-[22px] bg-surface-sunken px-5 py-6 text-center text-sm [font-weight:var(--font-weight-strong)] text-text-muted"
    >
      {{ $t("admin.catalog.timeCheckList.empty") }}
    </p>
  </section>
</template>
