// An Owner who deleted their account lands on `/?account=deleted` (#616, `utils/delete-account.ts`), loaded afresh
// as a visitor's page: the toast says the account is deleted, and the mark leaves the address, so a reload does not
// say it again. Both wait until the page has hydrated, as the failed sign-in's toast does (`sign-in-failure.client.ts`).
export default defineNuxtPlugin((nuxtApp) => {
  const route = useRoute();
  const router = useRouter();
  if (!isAccountDeletedReturn(route.path, route.query))
    return;

  nuxtApp.hook("app:suspense:resolve", async () => {
    useToast().success(useTranslate()("profile.deleteAccount.deleted"));
    await router.replace({
      query: withoutAccountDeletedMark(route.query),
    });
  });
});
