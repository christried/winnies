<script lang="ts" setup>
import type { MaterialIconName } from "~/utils/material-icons";
import { clipboardBlockedMessage } from "~/utils/clipboard-copy";

const props = defineProps<{
  /** The current Winnie's Shared View address; its Overlay is this plus `/overlay`. */
  shareUrl: string;
  /** The trigger as an icon button, for the nav on a phone. */
  compact?: boolean;
}>();

// The Share menu (#396, frame 08b, #186; copy from #187 as #189 amends it): the nav's Share button opens a popover dialog
// with the current Winnie's Shared View and Overlay addresses, each with Copy and Open in a new tab. Copy reads "Copied!"
// in place for 2 seconds and shows no toast (R31). A blocked clipboard selects the address and shows a sticky error toast
// that names the key to press. "Copied!" is said in the Workspace's live region (`useLiveRegion`); the toast is an alert and announces itself. The words a
// screen reader hears are no source's: they are the visible ones, "Copied!" and the toast's text.
// On a phone (#497) the nav draws it `compact`: its trigger is an icon button with "Share" as its name and tooltip.
// Under the Overlay's address, "Overlay settings" leads to the Owner's page for how it looks (#688, spec #477 story 2).
const { t } = useI18n();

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
    title: t("workspace.share.viewTitle"),
    description: t("workspace.share.viewDescription"),
    url: props.shareUrl,
    disc: "bg-ready [--lip:var(--color-ready-lip)]",
  },
  {
    key: "overlay",
    icon: "cast",
    title: t("workspace.share.overlayTitle"),
    description: t("workspace.share.overlayDescription"),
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
    // The sticky toast is an alert, which a screen reader reads out: the live region does not say it a second time.
    useToast().error(clipboardBlockedMessage(t));
    return;
  }
  copied.value = link.key;
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => (copied.value = null), COPIED_MS);
  announce(t("workspace.share.copied"));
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
  <UiPopover trap-focus :sheet-title="t('workspace.share.title')">
    <template #trigger="{ trigger, open }">
      <UiIconButton
        v-if="compact"
        v-bind="trigger"
        variant="primary"
        icon="share"
        :label="t('workspace.share.button')"
        size="sm"
      />
      <UiButton
        v-else
        v-bind="trigger"
        variant="primary"
        icon="share"
        :trailing-icon="open ? 'expand_less' : 'expand_more'"
      >
        {{ t("workspace.share.button") }}
      </UiButton>
    </template>

    <!-- On a phone the sheet's header carries the title (frame 08b-phone), so the heading here stays out. -->
    <template #default="{ titleId, sheet }">
      <div class="flex w-[452px] max-w-full flex-col gap-3 p-4.5 max-sm:w-full max-sm:p-0 max-sm:pb-1">
        <div class="flex flex-col gap-0.5 px-1.5 py-0.5 max-sm:px-0">
          <h2
            v-if="!sheet"
            :id="titleId"
            class="m-0 font-display text-lg font-normal"
          >
            {{ t("workspace.share.title") }}
          </h2>
          <p class="m-0 text-sm font-semibold text-text-muted">
            {{ t("workspace.share.lead") }}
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
              class="block h-(--btn-h-sm) min-w-0 flex-1 rounded-pill bg-surface-sunken px-4 text-sm leading-(--btn-h-sm) font-bold shadow-well select-all"
            ><UiClippedText
              :text="link.url"
              :tab-stop="false"
              copyable
            /></span>
            <UiButton
              size="sm"
              :variant="copied === link.key ? 'won' : 'secondary'"
              :icon="copied === link.key ? 'check' : 'content_copy'"
              @click="event => copy(link, event)"
            >
              {{ copied === link.key ? t("workspace.share.copied") : t("workspace.share.copy") }}
            </UiButton>
            <UiIconButton
              icon="open_in_new"
              :label="t('workspace.share.openInNewTab')"
              variant="ghost"
              size="sm"
              :href="link.url"
              target="_blank"
              rel="noopener"
            />
          </div>
          <UiButton
            v-if="link.key === 'overlay'"
            href="/overlay"
            size="sm"
            variant="ghost"
            icon="tune"
            data-share-overlay-settings
            class="self-start"
          >
            {{ t("workspace.share.overlaySettings") }}
          </UiButton>
        </section>
      </div>
    </template>
  </UiPopover>
</template>
