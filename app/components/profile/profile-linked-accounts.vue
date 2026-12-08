<script lang="ts" setup>
import type { SignInProvider } from "#shared/utils/sign-in-provider";
import type { AccountRefusal, ListedAccount } from "~/utils/linked-accounts";
import {
  ACCOUNT_WORDS,
  carriesLinkResult,
  linkedAccounts,
  linkErrorPath,
  linkRefusal,
  PROFILE_PATH,
  unlinkRefusal,
  withoutLinkResult,
} from "~/utils/linked-accounts";

// The linked accounts' container (#615, spec #602): Better Auth's list, link and unlink behind the drawing
// (`ProfileAccounts`). A link leaves for the provider and comes back to the Profile; when it failed, to the Profile with
// the provider it tried and Better Auth's error in the address (`linkErrorPath`), which is read once and then dropped
// from the address, so a reload does not say it again. A Cancel at the provider says nothing.
const { data, error, refresh } = await useFetch<ListedAccount[]>("/api/auth/list-accounts", {
  key: "profile-accounts",
});
if (error.value)
  throw createError({ statusCode: error.value.statusCode ?? 500, fatal: true });
const accounts = computed(() => linkedAccounts(data.value ?? []));

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const { announce } = useLiveRegion();
const toast = useToast();

// The server and the browser read the same address, so both draw the same refusal.
const refusal = ref<AccountRefusal | undefined>(linkRefusal(route.query));
const linking = ref<SignInProvider>();
const unlinking = ref<SignInProvider>();

/**
 * The browser's Back from Discord or Twitch can show this page again as it was left, Link still on its way out.
 * @param event the page is shown, from the back-forward cache when `persisted`
 */
function onPageShow(event: PageTransitionEvent) {
  if (event.persisted)
    linking.value = undefined;
}

onMounted(async () => {
  window.addEventListener("pageshow", onPageShow);
  // The refusal came with the page, where an alert is not reliably spoken: the live region says it.
  if (refusal.value)
    announce(t(ACCOUNT_WORDS[refusal.value.provider].refusals[refusal.value.reason]));
  if (carriesLinkResult(route.query)) {
    await router.replace({
      query: withoutLinkResult(route.query),
    });
  }
});
onBeforeUnmount(() => window.removeEventListener("pageshow", onPageShow));

/**
 * Leaves for the provider to link its account, or says that the link could not start.
 * @param provider Discord or Twitch
 */
async function link(provider: SignInProvider) {
  if (linking.value || unlinking.value)
    return;
  refusal.value = undefined;
  linking.value = provider;
  const { error: refused } = await authClient.linkSocial({
    provider,
    callbackURL: PROFILE_PATH,
    errorCallbackURL: linkErrorPath(provider),
  });
  if (refused) {
    linking.value = undefined;
    refusal.value = { provider, reason: "link-failed" };
  }
}

/**
 * Unlinks the provider's account and reads the list again, or says why the server refused.
 * @param provider Discord or Twitch
 */
async function unlink(provider: SignInProvider) {
  const account = accounts.value.find(entry => entry.provider === provider)?.account;
  if (!account || linking.value || unlinking.value)
    return;
  refusal.value = undefined;
  unlinking.value = provider;
  const { error: refused } = await authClient.unlinkAccount({ accountId: account.id });
  if (refused) {
    refusal.value = unlinkRefusal(provider, refused.code);
  }
  else {
    await refresh();
    toast.success(t(ACCOUNT_WORDS[provider].unlinked));
  }
  unlinking.value = undefined;
}
</script>

<template>
  <ProfileAccounts
    :accounts
    :linking
    :unlinking
    :refusal
    @link="link"
    @unlink="unlink"
  />
</template>
