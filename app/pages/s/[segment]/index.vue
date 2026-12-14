<script setup lang="ts">
import type SharedView from "~/components/shared/shared-view.vue";
import type { FreshnessLook } from "~/utils/freshness-line";
import type { SharedWinnie } from "~/utils/shared-view";
import { DEFAULT_LANGUAGE } from "#shared/constants";
import { sharedCard } from "#shared/utils/preview-card";
import { shareLinks, sharePath } from "#shared/utils/share-links";
import { sharedTextTags, textTags } from "#shared/utils/text-tags";
import { winnieState } from "#shared/utils/winnie-state";
import SharedReconnectBanner from "~/components/shared/shared-reconnect-banner.vue";
import { freshnessAfter } from "~/utils/freshness-line";
import { sharedSentence } from "~/utils/live-sentences";
import { PLAY_MARKER } from "~/utils/play-myself-prompt";
import { reconnectBanner } from "~/utils/reconnect-banner";
import { resetBannerWords } from "~/utils/shared-reset";
import { snapshotComparison } from "~/utils/snapshot-comparison";

// The Shared View's address is `/s/<name>-<code>` (ADR 0009, #610). The alias is the address from before 1.5.0: the
// server redirects a `/shared/<uuid>` that a Winnie has (`server/middleware/old-share-links.ts`), so what reaches this
// page under it has none and shows Gone.
definePageMeta({ layout: "shared", alias: "/shared/:segment" });

const { t } = useI18n();

const route = useRoute();

const { code, data: shared, error } = await useShareAddress();
// Only the code counts: any other name part answers a permanent redirect to the address with the current name.
if (code && shared.value)
  await leadToShareAddress(sharePath({ name: shared.value.winnie.name, shareCode: code }));

// Loading (#445, frame 17a): the page is in the browser without its data, and the wait has lasted 200 ms. The server's
// render waits for the data, so a load never shows it. A first load that failed shows it at once, while the poll
// fetches the first snapshot.
const waited = useDelayed(computed(() => !shared.value && !error.value));
const loading = computed(() => waited.value || !!error.value);

const clock = useServerClock();
watch(shared, (value) => {
  if (value)
    clock.sync(new Date(value.serverNow).getTime());
}, { immediate: true });

const { now } = useSurfaceClock();
const { theme: themePreference, systemTheme, reduceMotion, deviceReducesMotion, language, look, setTheme, setReduceMotion, setLanguage, setLook } = usePreference();
useRefreshOnReturn();

// The route's inferred payload, as the one type the Shared View's parts name: JSON has turned its dates into strings.
const winnie = computed(() => shared.value?.winnie as SharedWinnie | undefined);

// Poll the same endpoint the initial load used. Gone asks by nothing.
const { connection, lastGoodAt, backLiveAt, catchingUp, retryNow } = useSharedPoll(shareSnapshotPath(code ?? "", "view"), shared, error);
// Gone is a 404 only, on load and from a poll (spec #432 "The poll"): any other failed load is the poll's to retry.
const gone = computed(() => connection.value === "gone");
useSharedTab(() => shared.value?.winnie, () => gone.value);
// Text tags (#469, #189): Gone's from the same 404 the page shows, decided on the server before the HTML goes out; the
// Winnie's name and won count otherwise, in its Owner's language (#611), whatever the Viewer's is. A Share Link's page
// is kept out of search whatever its first load brought.
const ownerLanguage = computed(() => shared.value?.language);
// The served HTML waits for them; in the browser the tags follow once they are in.
const ownerMessages = useMessagesOf(() => ownerLanguage.value);
if (import.meta.server)
  await ownerMessages;
const tOwner = useTranslateIn(() => ownerLanguage.value ?? DEFAULT_LANGUAGE);
useTextTags(() => {
  if (gone.value)
    return textTags({ page: "gone" });
  return winnie.value
    ? sharedTextTags(winnie.value, tOwner)
    : null;
}, {
  keepOutOfSearch: true,
  // The card's own address is the Share Link the shared builder makes, with the Winnie's current name.
  path: () => code && winnie.value
    ? sharePath({ name: winnie.value.name, shareCode: code })
    : undefined,
});
// Gone names the Landing's Preview Card (#470, #189), from the same 404 as its tags; a Winnie its own card (#471, #611),
// made of the share payload as it stood on the first load. A first load that failed otherwise names none.
usePreviewCard(() => {
  if (gone.value)
    return "landing";
  return shared.value
    ? sharedCard(shared.value)
    : null;
});

// The Share Link the page hands out: the address with the Winnie's current name, which follows a rename the poll
// brings. Without a Winnie, the address as it was asked for: Gone shows it, and Loading's Copy link leads back here.
const origin = useRequestURL().origin;
const shareUrl = computed(() => code && winnie.value
  ? shareLinks(origin, { name: winnie.value.name, shareCode: code }).view
  : `${origin}${route.path}`);

/** Copy link (#442): the clipboard refused and the link is selected; the sticky toast names the key to press. */
function onCopyRefused() {
  useToast().error(clipboardBlockedMessage(t));
}

// Reconnecting and Back live (#441): the banner, the muted content, and the snapshot held until Back live has left.
// Back live and Reconnecting are said in the live region at once; what the held snapshot brings is said as it shows.
const bannerEl = useTemplateRef<InstanceType<typeof SharedReconnectBanner>>("bannerRef");
const { phase, missed, shown } = useReconnectBanner({
  winnie: () => winnie.value,
  connection: () => connection.value,
  backLiveAt: () => backLiveAt.value,
  banner: () => bannerEl.value?.pill ?? null,
});
// Without a snapshot on show there is no last update to name.
const banner = computed(() => phase.value && reconnectBanner(t, phase.value, shown.value
  ? lastGoodAt.value
  : null, now.value));

// Play this myself! (#489): the header's button opens the prompt, which copies by this page's Share Link. The prompt
// keeps the last snapshot shown, so a poll that finds the Winnie Gone does not pull it from under an open prompt.
const playMyself = useTemplateRef("playMyself");
const runsDialog = useTemplateRef("runsDialog");
const playSource = ref<SharedWinnie>();
watch(shown, (value) => {
  if (value)
    playSource.value = value;
}, { immediate: true });

// Back from the sign-in the prompt started (#492): the address carries the marker. It is read once and taken out of
// the address, so a reload or a copied address does not open the prompt again. The prompt opens in 04e only for a
// signed-in Viewer on a Winnie that has the button; a marker anyone else arrives with is only removed.
// The marker stays until the page can act on it: a signed-in Viewer who arrives while the first snapshot is still on
// its way (a first load that failed, Loading) gets the prompt once the Winnie is there, or loses the marker to Gone.
// After the render, so the prompt the first snapshot brings is mounted.
const user = useCurrentUser();
const router = useRouter();
onMounted(() => {
  if (!(PLAY_MARKER in route.query))
    return;
  let taken = false;
  watch([playSource, gone], async ([source, isGone]) => {
    const waiting = !!user.value && !source && !isGone;
    if (taken || waiting)
      return;
    taken = true;
    await router.replace(withoutQueryMarker(route, PLAY_MARKER));
    if (user.value && source && source.challenges.length > 0 && !isGone)
      playMyself.value?.openBack();
  }, { immediate: true, flush: "post" });
});

// A Won (#439) and Complete (#440): a snapshot's Wons and a Winnie become Complete are announced in one sentence, and
// the one that shows first completed at go from empty to set plays C05 (#182). The first load has no snapshot before
// it, so a load or a reload of a Complete Winnie shows only the resting state. Read off the snapshot the page shows,
// so after Back live the catch-up speaks and celebrates once the banner has left, against the snapshot shown before
// the outage (#441). After the render, so the Complete card is there to unfurl.
const view = useTemplateRef<InstanceType<typeof SharedView>>("view");
// The Shared View's entrance (#729): the Landing's, in the Broadcast Dialect as it is, with no variant of its own. Its
// parts come in as they scroll into view, once per page load: from the mount, or once a first load that waited shows the
// Winnie. The Overlay has none.
usePageEntrance("shared", () => view.value?.$el as HTMLElement | undefined, () => ({ heroInView: false }));
const { announce } = useLiveRegion();
watch(shown, (after, before) => {
  if (!before || !after || before === after)
    return;

  // The pair the rows' highlight and Back live's banner compared: one comparison between them (`snapshotComparison`).
  const comparison = snapshotComparison(before, after);
  const games = new Map(after.challenges.map(c => [c.id, c.game]));
  const sentence = sharedSentence(t, {
    from: winnieState(before),
    to: winnieState(after),
    wonGames: comparison.wons.map(id => games.get(id)!),
    won: after.challenges.filter(c => c.status === "won").length,
    total: after.challenges.length,
    // A changed, new or removed Briefing (#766)
    briefing: comparison.briefing !== null,
  });
  // A Gauntlet's Reset (#737) is said once, with its banner: which Run ended, who took the last Life, the next Run
  const reset = comparison.summary?.kind === "run" && after.lastReset
    ? resetBannerWords(after.lastReset, t).announced
    : null;
  const said = [sentence, reset].filter(Boolean).join(" ");
  if (said)
    announce(said);
  if (comparison.firstCompletion)
    view.value?.celebrate();
  // A give up while the Viewer watches (C07, spec #763); a load of a Given up Winnie shows only Glum.
  if (comparison.summary?.kind === "givenUp")
    view.value?.sigh();
}, { flush: "post" });

// The freshness line (#437): from the age of the last good answer, held while the tab catches up.
const freshness = computed<FreshnessLook>(shown => freshnessAfter(t, shown, {
  ageMs: now.value - lastGoodAt.value,
  connection: connection.value,
  catchingUp: catchingUp.value,
  backLive: phase.value === "back-live"
    ? { missed: missed.value }
    : null,
}));
</script>

<template>
  <div class="contents">
    <!-- One root for the page: `contents` leaves the layout's own flow as it was. -->
    <div v-if="gone" class="relative flex flex-col gap-6">
      <!-- Gone (#443, frame 17j): the Shared View's header without "View only", over the Gone card. On a phone it keeps
           Copy link (D51, #672), which copies the address that led here. -->
      <SharedHeader
        :share-url="shareUrl"
        copy-on-phone
        :theme-preference="themePreference"
        :system-theme="systemTheme"
        :reduce-motion="reduceMotion"
        :device-reduces-motion="deviceReducesMotion"
        :language="language"
        :look="look"
        :view-only="false"
        @theme="setTheme"
        @motion="setReduceMotion"
        @language="setLanguage"
        @look="setLook"
        @copy-refused="onCopyRefused"
      />
      <SharedGone :url="shareUrl" />
    </div>

    <SharedLoading
      v-else-if="!shown && loading"
      :reconnecting="phase === 'reconnecting'"
      :share-url="shareUrl"
      :theme-preference="themePreference"
      :system-theme="systemTheme"
      :reduce-motion="reduceMotion"
      :device-reduces-motion="deviceReducesMotion"
      :language="language"
      :look="look"
      @theme="setTheme"
      @motion="setReduceMotion"
      @language="setLanguage"
      @look="setLook"
      @copy-refused="onCopyRefused"
    >
      <template v-if="banner" #banner>
        <SharedReconnectBanner
          ref="bannerRef"
          :look="banner"
          @retry="retryNow"
        />
      </template>
    </SharedLoading>

    <SharedView
      v-else-if="shown"
      ref="view"
      :winnie="shown"
      :share-url="shareUrl"
      :muted="phase === 'reconnecting'"
      :theme-preference="themePreference"
      :system-theme="systemTheme"
      :reduce-motion="reduceMotion"
      :device-reduces-motion="deviceReducesMotion"
      :language="language"
      :look="look"
      playable
      @theme="setTheme"
      @motion="setReduceMotion"
      @language="setLanguage"
      @look="setLook"
      @copy-refused="onCopyRefused"
      @play="playMyself?.open()"
      @runs="runsDialog?.open()"
    >
      <template v-if="banner" #banner>
        <SharedReconnectBanner
          ref="bannerRef"
          :look="banner"
          @retry="retryNow"
        />
      </template>

      <!-- The freshness bar of frames 17b and 17d. Copy link is in the header (#442). -->
      <template #footer>
        <SharedFreshnessLine data-entrance="rise" :look="freshness" />
      </template>
    </SharedView>

    <!-- A Gauntlet's Runs, read-only (#736, #737): the summary's Run chip opens them. -->
    <SharedRunsModal
      v-if="code && shown?.gameMode === 'gauntlet'"
      ref="runsDialog"
      :code="code"
      :name="shown.name"
    />

    <SharedPlayMyselfModal
      v-if="playSource"
      ref="playMyself"
      :code="code!"
      :winnie="playSource"
    />
  </div>
</template>
