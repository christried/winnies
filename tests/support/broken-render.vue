<script setup lang="ts">
// A page whose render always fails, for the tests of the server's 500 (tests/e2e/error-pages.spec.ts). Only the server
// under test has it: tests/support/test-pages.ts adds it to the test build, and no other build knows this file.
throw new Error("This page's render fails on purpose (a test page).");
</script>

<template>
  <div />
</template>
