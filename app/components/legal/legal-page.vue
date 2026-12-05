<script lang="ts" setup>
import { textTags } from "#shared/utils/text-tags";

// The Imprint and the Privacy Policy (#534, spec #518): public pages in the Changelog's frame, with its header and the
// footer, signed in or out. The text is content, `content/legal/<page>.md`, in German as it is published; the tab title
// is English, as the footer names the page. Both are kept out of search and name no Preview Card.
const props = defineProps<{
  /** Which of the two pages. */
  page: "imprint" | "privacy";
}>();

/** Each page's name, as the footer and the tab title give it. */
const NAMES = { imprint: "Imprint", privacy: "Privacy Policy" } as const;

const { data: text, error } = await useAsyncData(`legal-${props.page}`, () => queryCollection("legal").path(`/legal/${props.page}`).first());
if (error.value || !text.value) {
  throw createError({
    statusCode: error.value ? 500 : 404,
    fatal: true,
  });
}

const { brand } = useAppConfig();
const { appVersion } = useRuntimeConfig().public;

const tags = textTags({ page: props.page });
useSeoMeta({
  title: `${NAMES[props.page]} · ${brand.name}`,
});
useTextTags(() => tags);
</script>

<template>
  <div class="flex flex-col">
    <ChangelogHeader />

    <LegalView>
      <ContentRenderer
        v-if="text"
        :value="text"
        class="contents"
      />
    </LegalView>

    <AppFooter :version="appVersion" />
  </div>
</template>
