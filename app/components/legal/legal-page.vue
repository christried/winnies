<script lang="ts" setup>
import { LANGUAGES } from "~~/shared/constants";
import { textTags } from "#shared/utils/text-tags";

// The Imprint and the Privacy Policy (#534, spec #518): public pages in the Changelog's frame, with its header and the
// footer, signed in or out. Each has a German and an English text (#548, spec #483), `content/legal/<language>/<page>.md`,
// and the page shows the reader's, changing in place when they choose another language. The German text is the binding
// one; the English text says so in its first line. The text's `lang` and the tab title follow the text shown; the text
// tags stay English (`LEGAL_PAGE_NAMES`). Both pages are kept out of search and name no Preview Card.
const props = defineProps<{
  /** Which of the two pages. */
  page: "imprint" | "privacy";
}>();

const { language } = usePreference();
const { t } = useI18n();

// Keyed by the language, so a choice in the cog fetches the other text.
const { data: text, error } = await useAsyncData(
  () => `legal-${language.value}-${props.page}`,
  () => queryCollection("legal").path(`/legal/${language.value}/${props.page}`).first(),
);
if (error.value || !text.value) {
  throw createError({
    statusCode: error.value ? 500 : 404,
    fatal: true,
  });
}

// The language of the text on screen, read off its path: during a change it is the text still shown.
const textLanguage = computed(() => LANGUAGES.find(each => text.value?.path.startsWith(`/legal/${each}/`)) ?? language.value);

const { brand } = useAppConfig();
const { appVersion } = useRuntimeConfig().public;

const tags = textTags({ page: props.page });
useSeoMeta({
  title: () => t(`legal.tabTitle.${props.page}`, { brand: brand.name }),
});
useTextTags(() => tags);
</script>

<template>
  <div class="flex flex-col">
    <ChangelogHeader />

    <LegalView :lang="textLanguage">
      <ContentRenderer
        v-if="text"
        :value="text"
        class="contents"
      />
    </LegalView>

    <AppFooter :version="appVersion" />
  </div>
</template>
