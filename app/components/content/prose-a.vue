<script lang="ts" setup>
// The handoff's `markdown-prose` a: 800, the accent text, a 3px Bubblegum underline 5px below; on hover the running
// surface behind it and the underline in the accent text. An external link opens in a new tab and says so with
// `open_in_new`.
// @nuxt/content passes rel="nofollow"/target which would override
defineOptions({ inheritAttrs: false });

const props = defineProps<{
  /** Link target as written in the markdown */
  href?: string;
}>();

const isExternal = computed(() => /^https?:\/\//.test(props.href ?? ""));
</script>

<template>
  <NuxtLink
    :to="href"
    class="-mx-[3px] rounded-[8px] px-[3px] [font-weight:var(--font-weight-heavy)] text-text-accent underline decoration-accent decoration-3 underline-offset-[5px] transition-[background-color,text-decoration-color] duration-(--dur-fast) ease-out focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid hovering:bg-running-surface hovering:decoration-text-accent"
    :target="isExternal ? '_blank' : undefined"
    :rel="isExternal ? 'noopener' : undefined"
  >
    <slot /><UiIcon
      v-if="isExternal"
      name="open_in_new"
      size="sm"
      class="ms-[3px] align-[-0.14em]"
    />
  </NuxtLink>
</template>
