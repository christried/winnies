import { readQueryText, SEARCH_KEY } from "~/utils/admin-list-view";

/**
 * The search of one of the admin panel's lists (#702, #833): the field's text, which goes into the address once the
 * typing pauses, over its entry, from page 1; an address changed otherwise, by Back, brings its search into the field.
 * The Games, the Winnies and the Owners search so.
 * @param showView the list's `showView` (`useAdminPages`), which writes the address
 * @returns the field's text, and the search as the address has it, which the list is asked for
 */
export function useAdminSearch(showView: (changes: Record<string, string | undefined>, how?: "replace") => void) {
  const route = useRoute();
  const searched = computed(() => readQueryText(route.query[SEARCH_KEY]) ?? "");
  const search = ref(searched.value);
  // The search last written into the address from here, so its arrival there leaves the field as it is typed now
  let written = searched.value;
  let typing: ReturnType<typeof setTimeout> | undefined;
  watch(search, (text) => {
    clearTimeout(typing);
    typing = setTimeout(() => {
      if (text === written)
        return;
      written = text;
      showView({
        [SEARCH_KEY]: text === ""
          ? undefined
          : text,
      }, "replace");
    }, 250);
  });
  watch(searched, (text) => {
    if (text === written)
      return;
    clearTimeout(typing);
    written = text;
    search.value = text;
  });
  onBeforeUnmount(() => clearTimeout(typing));

  return {
    search,
    searched,
  };
}
