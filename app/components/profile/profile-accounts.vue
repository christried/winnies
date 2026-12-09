<script lang="ts" setup>
import type { Language } from "#shared/constants";
import type { SignInProvider } from "#shared/utils/sign-in-provider";
import type { AccountRefusal, LinkedAccount } from "~/utils/linked-accounts";
import { ACCOUNT_WORDS, linkedSinceLine, mayUnlink } from "~/utils/linked-accounts";
import { PROVIDER_MARKS } from "~/utils/provider-marks";

// The Profile's linked accounts (#615, spec #602 stories 68 to 72): Discord and Twitch, each with "Linked since
// {date}" or Link. With both linked each has Unlink; with one linked there is none, so one way to sign in always stays,
// and a line says so. A link or an unlink that did not happen says why under its provider. A drawing only: its
// container (`ProfileLinkedAccounts`) fetches the accounts, starts a link and unlinks. The hand-off draws the Profile only on a phone (21a-phone to 21c-phone, #675); on the desktop it is
// built from the kit in the Workspace's look (`docs/design-deviations.md`).
const props = withDefaults(defineProps<{
  /** Discord and Twitch as the Profile lists them (`linkedAccounts`). */
  accounts: readonly LinkedAccount[];
  /** The provider the browser is leaving for, from a press on Link until the page has left. */
  linking?: SignInProvider;
  /** The provider whose unlink is under way. */
  unlinking?: SignInProvider;
  /** A link or an unlink that did not happen, said under its provider. */
  refusal?: AccountRefusal;
}>(), {
  linking: undefined,
  unlinking: undefined,
  refusal: undefined,
});

defineEmits<{
  /** Link was pressed for a provider. */
  link: [provider: SignInProvider];
  /** Unlink was pressed for a provider. */
  unlink: [provider: SignInProvider];
}>();

const { t, locale } = useI18n();

// The mark's disc in the provider's brand colour, as the sign-in button's (`UiButton`), the same in both themes.
const MARK_DISCS = {
  discord: "bg-[#5865F2]",
  twitch: "bg-[#9146FF]",
} as const satisfies Record<SignInProvider, string>;

const unlinkable = computed(() => mayUnlink(props.accounts));
const linked = computed(() => props.accounts.filter(entry => entry.account !== null).length);
const busy = computed(() => props.linking !== undefined || props.unlinking !== undefined);

const rows = computed(() => props.accounts.map(({ provider, account }) => ({
  provider,
  account,
  words: ACCOUNT_WORDS[provider],
  state: account
    ? linkedSinceLine(t, locale.value as Language, account.linkedSince)
    : t("profile.accounts.notLinked"),
  refusal: props.refusal?.provider === provider
    ? t(ACCOUNT_WORDS[provider].refusals[props.refusal.reason])
    : undefined,
})));

// An unlink takes both Unlink buttons away, the pressed one too: the focus it held goes to the part's heading, not to
// the top of the page.
const section = useTemplateRef<HTMLElement>("section");
const heading = useTemplateRef<HTMLElement>("heading");
watch(unlinkable, async (now, before) => {
  if (!before || now || !section.value?.contains(document.activeElement))
    return;
  await nextTick();
  heading.value?.focus();
});
</script>

<template>
  <section
    ref="section"
    data-profile-part="accounts"
    aria-labelledby="profile-accounts-heading"
    class="flex flex-col gap-5 rounded-(--card-radius) bg-surface px-7 py-8 shadow-raised-lg max-sm:gap-3.5 max-sm:px-[18px] max-sm:pt-5 max-sm:pb-[22px]"
  >
    <div class="flex flex-col gap-1.5 px-1">
      <h2
        id="profile-accounts-heading"
        ref="heading"
        tabindex="-1"
        class="m-0 [font-family:var(--font-display)] text-[28px] leading-(--leading-label) [font-weight:var(--font-weight-display)] text-text outline-none max-sm:text-[24px]"
      >
        {{ $t("profile.accounts.heading") }}
      </h2>
      <p class="m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted max-sm:text-[15px] max-sm:leading-normal">
        {{ $t("profile.accounts.summary") }}
      </p>
    </div>

    <ul class="m-0 flex list-none flex-col gap-3 p-0">
      <li
        v-for="row in rows"
        :key="row.provider"
        :data-account="row.provider"
        :data-linked="row.account !== null"
        class="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-3 rounded-[22px] bg-surface-raised px-5 py-4 shadow-raised max-sm:grid max-sm:grid-cols-[40px_minmax(0,1fr)_auto] max-sm:gap-x-3 max-sm:gap-y-1 max-sm:rounded-[24px] max-sm:pt-3 max-sm:pr-2.5 max-sm:pb-3.5 max-sm:pl-3.5"
      >
        <!-- On a phone (#675, `phone-part2.md` "Linked account row") the row is a grid: the 40px mark, the name and the
             button on the first line, "Linked since …" alone on the second, under the name. -->
        <span
          aria-hidden="true"
          data-account-mark
          class="grid size-11 flex-none place-items-center rounded-pill text-(--p-white) max-sm:col-start-1 max-sm:row-start-1 max-sm:size-10"
          :class="MARK_DISCS[row.provider]"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            focusable="false"
            class="size-6"
          >
            <path :d="PROVIDER_MARKS[row.provider]" />
          </svg>
        </span>

        <div class="flex min-w-0 flex-1 flex-col gap-0.5 max-sm:contents">
          <h3 class="m-0 [font-family:var(--font-display)] text-xl leading-(--leading-label) [font-weight:var(--font-weight-display)] text-text max-sm:col-start-2 max-sm:row-start-1 max-sm:min-w-0 max-sm:text-lg">
            {{ $t(row.words.name) }}
          </h3>
          <p
            data-account-state
            class="m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted max-sm:col-start-2 max-sm:col-end-4 max-sm:row-start-2 max-sm:text-[13px]"
          >
            {{ row.state }}
          </p>
        </div>

        <!-- Each button shows its short word and is named with its provider ("Link Twitch"), which holds the word.
             While a link is on its way the button's name is its "Redirecting to Twitch…". -->
        <UiButton
          v-if="!row.account"
          :variant="row.provider"
          size="sm"
          class="flex-none max-sm:col-start-3 max-sm:row-start-1"
          :busy="linking === row.provider"
          :disabled="busy && linking !== row.provider"
          :busy-label="$t(row.words.redirecting)"
          :aria-label="linking === row.provider ? undefined : $t(row.words.link)"
          data-account-link
          @click="$emit('link', row.provider)"
        >
          {{ $t("profile.accounts.link") }}
        </UiButton>
        <UiButton
          v-else-if="unlinkable"
          variant="secondary"
          size="sm"
          icon="link_off"
          class="flex-none max-sm:col-start-3 max-sm:row-start-1"
          :busy="unlinking === row.provider"
          :disabled="busy && unlinking !== row.provider"
          :aria-label="$t(row.words.unlink)"
          data-account-unlink
          @click="$emit('unlink', row.provider)"
        >
          {{ $t("profile.accounts.unlink") }}
        </UiButton>

        <UiFieldMessage
          v-if="row.refusal"
          variant="error"
          data-account-refusal
          class="mt-0 basis-full pl-0 max-sm:col-span-full"
        >
          {{ row.refusal }}
        </UiFieldMessage>
      </li>
    </ul>

    <p
      v-if="linked === 1"
      data-accounts-keep-one
      class="m-0 px-1 text-sm [font-weight:var(--font-weight-strong)] text-text-muted"
    >
      {{ $t("profile.accounts.keepOne") }}
    </p>
  </section>
</template>
