// "Open my Winnie" (#490) opens the Workspace at `/?winnie=<id>`; the default layout selects that Winnie while the
// server renders. Once the page has hydrated the Winnie leaves the address, so a reload or a copied address selects as
// any other visit does, and the selection cookie keeps the Copy. As `sign-in-failure.client.ts` does with its error.
export default defineNuxtPlugin((nuxtApp) => {
  const route = useRoute();
  const router = useRouter();
  if (route.path !== "/" || !(OPEN_WINNIE_PARAM in route.query))
    return;

  nuxtApp.hook("app:suspense:resolve", async () => {
    const { [OPEN_WINNIE_PARAM]: _winnie, ...query } = route.query;
    await router.replace({ query });
  });
});
