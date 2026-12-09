import { PHONE_QUERY } from "~/utils/phone-width";

/**
 * Whether the window is a phone's width, below 640px (#673): for what a stylesheet cannot switch, such as an input's
 * hint. False on the server and until the component is mounted, so the server's render and the first client render
 * agree; it follows the window's width after that.
 * @returns true below 640px
 */
export function usePhone() {
  const phone = ref(false);
  let query: MediaQueryList | undefined;
  const update = () => {
    phone.value = query?.matches ?? false;
  };
  onMounted(() => {
    query = window.matchMedia(PHONE_QUERY);
    update();
    query.addEventListener("change", update);
  });
  onBeforeUnmount(() => query?.removeEventListener("change", update));
  return readonly(phone);
}
