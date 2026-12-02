<script lang="ts" setup>
import type { MaterialIconName } from "~/utils/material-icons";
import { clipboardBlockedMessage } from "~/utils/clipboard-copy";

// The Share menu (#396, frame 08b, #186; copy from #187 as #189 amends it): the nav's Share button opens a popover dialog
// with the current Winnie's Shared View and Overlay addresses, each with Copy and Open in a new tab. Copy reads "Copied!"
// in place for 2 seconds and shows no toast (R31). A blocked clipboard selects the address and shows a sticky error toast
// that names the key to press. Both results are said in the Workspace's live region (`useLiveRegion`). The words a
// screen reader hears are no source's: they are the visible ones, "Copied!" and the toast's text.
const props = defineProps<{
  /** The current Winnie's Shared View address; its Overlay is this plus `/overlay`. */
  shareUrl: string;
}>();

/** One of the two addresses. */
interface ShareLink {
  /** Which of the two. */
  key: "view" | "overlay";
  /** The disc's icon. */
  icon: MaterialIconName;
  /** The card's title. */
  title: string;
  /** The line under the title. */
  description: string;
  /** The address. */
  url: string;
  /** The disc's colour and lip: Sky for the Shared View, Butter for the Overlay, as the prototype has them. */
  disc: string;
}

const links = computed<ShareLink[]>(() => [
  {
    key: "view",
    icon: "visibility",
    title: "Shared View",
    description: "A read-only page anyone with the link can open.",
    url: props.shareUrl,
    disc: "bg-ready [--lip:var(--color-ready-lip)]",
  },
  {
    key: "overlay",
    icon: "cast",
    title: "Overlay",
    description: "Add it to OBS as a Browser Source at 1920 × 1080.",
    url: `${props.shareUrl}/overlay`,
    disc: "bg-complete [--lip:var(--color-complete-lip)]",
  },
]);

// How long Copy reads "Copied!" (#187).
const COPIED_MS = 2000;

const copied = ref<ShareLink["key"] | null>(null);
let copiedTimer: ReturnType<typeof setTimeout> | undefined;

const { announce } = useLiveRegion();
const m = useWinniesMotion();

/** `navigator.userAgentData`, which Chromium has and the DOM types do not. */
interface UserAgentData {
  /** e.g. "macOS", "Windows". */
  platform?: string;
}

/** The navigator, with what Chromium has beyond the DOM types. */
interface PlatformNavigator extends Navigator {
  /** Absent outside Chromium. */
  userAgentData?: UserAgentData;
}

/**
 * The browser's platform, for the toast's key.
 * @returns e.g. "macOS", "MacIntel", "Win32"
 */
function platform(): string {
  const nav = navigator as PlatformNavigator;
  return nav.userAgentData?.platform || nav.platform || "";
}

/**
 * Selects the text of an address, for the Owner to copy by hand.
 * @param key which address
 */
function selectAddress(key: ShareLink["key"]) {
  const el = document.querySelector(`[data-share-address="${key}"]`);
  const selection = window.getSelection();
  if (!el || !selection)
    return;
  const range = document.createRange();
  range.selectNodeContents(el);
  selection.removeAllRanges();
  selection.addRange(range);
}

/**
 * Copies an address. It worked: Copy reads "Copied!" for 2 seconds, its icon morphs and sparkles (R31). It did not:
 * the address is selected and a sticky toast names the key.
 * @param link the address
 * @param event the press, whose button plays R31
 */
async function copy(link: ShareLink, event: MouseEvent) {
  const button = event.currentTarget as HTMLElement | null;
  try {
    if (!navigator.clipboard)
      throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(link.url);
  }
  catch {
    selectAddress(link.key);
    const message = clipboardBlockedMessage(platform());
    useToast().error(message);
    announce(message);
    return;
  }
  copied.value = link.key;
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => (copied.value = null), COPIED_MS);
  announce("Copied!");
  await nextTick();
  // The icon is an `<svg>`; the recipe only animates it, which an SVG element does as an HTML one does.
  m.morph(button?.querySelector("svg") as unknown as HTMLElement | null);
  m.burst("resp", button, {
    n: 6,
    shapes: ["spark"],
    colors: ["var(--p-butter-300)", "var(--p-white)", "var(--p-pink-150)"],
    size: 14,
    spread: 80,
    up: false,
    gravity: 0,
  });
}

onBeforeUnmount(() => clearTimeout(copiedTimer));
</script>

<template>
  <UiPopover trap-focus>
    <template #trigger="{ trigger, open }">
      <UiButton
        v-bind="trigger"
        variant="primary"
        icon="share"
        :trailing-icon="open ? 'expand_less' : 'expand_more'"
      >
        Share
      </UiButton>
    </template>

    <template #default="{ titleId }">
      <div class="flex w-[452px] max-w-full flex-col gap-3 p-4.5">
        <div class="flex flex-col gap-0.5 px-1.5 py-0.5">
          <h2 :id="titleId" class="m-0 font-display text-lg font-normal">
            Share this Winnie
          </h2>
          <p class="m-0 text-sm font-semibold text-text-muted">
            Both links update live while you play.
          </p>
        </div>

        <section
          v-for="link in links"
          :key="link.key"
          :aria-labelledby="`${titleId}-${link.key}`"
          class="flex flex-col gap-2.5 rounded-lg bg-surface p-3.5 [box-shadow:0_4px_0_-2px_var(--color-lip)]"
        >
          <div class="flex items-start gap-3">
            <span
              class="flex size-9.5 flex-none items-center justify-center rounded-round text-on-accent [box-shadow:0_3px_0_-1px_var(--lip)]"
              :class="link.disc"
            >
              <UiIcon :name="link.icon" fill />
            </span>
            <div class="flex min-w-0 flex-col gap-px">
              <h3 :id="`${titleId}-${link.key}`" class="m-0 text-[15px] [font-weight:var(--font-weight-heavy)]">
                {{ link.title }}
              </h3>
              <p class="m-0 text-[13px] font-semibold text-pretty text-text-muted">
                {{ link.description }}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <span
              :data-share-address="link.key"
              class="block h-(--btn-h-sm) min-w-0 flex-1 truncate rounded-pill bg-surface-sunken px-4 text-sm leading-(--btn-h-sm) font-bold shadow-well select-all"
            >{{ link.url }}</span>
            <UiButton
              size="sm"
              :variant="copied === link.key ? 'won' : 'secondary'"
              :icon="copied === link.key ? 'check' : 'content_copy'"
              @click="event => copy(link, event)"
            >
              {{ copied === link.key ? "Copied!" : "Copy" }}
            </UiButton>
            <UiIconButton
              icon="open_in_new"
              label="Open in a new tab"
              variant="ghost"
              size="sm"
              :href="link.url"
              target="_blank"
              rel="noopener"
            />
          </div>
        </section>
      </div>
    </template>
  </UiPopover>
</template>
