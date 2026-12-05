<script setup lang="ts">
// The Landing for a signed-in Owner (#533, spec #518): `/` is their Workspace, so the wordmarks and the footers' Home
// link lead here. A visitor who opens it lands on `/`, their Landing. Kept out of search, with no text tags and no
// Preview Card: `/` stays the indexed Landing.
definePageMeta({
  layout: "showcase",
  middleware: "auth",
});

useTextTags(() => null, { keepOutOfSearch: true });
</script>

<template>
  <LandingPage />
</template>
