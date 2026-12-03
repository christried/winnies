<script setup lang="ts">
import { textTags } from "#shared/utils/text-tags";

// The layout with no wrapper, padding or background: the transparency comes from the bodyAttrs below and from that
// layout having no background of its own. The page is a box the size of the browser source, and the corner card (#447)
// sits in its bottom-right corner.
definePageMeta({ layout: "overlay" });

const route = useRoute();
const slug = route.params.slug as string;
const { data: shared, error } = await useFetch(`/api/share/${slug}`, { lazy: true });

// Text tags (#469, #189): a title, no description and no image, and `noindex`.
useTextTags(() => textTags({ page: "overlay" }));
useHead({
  htmlAttrs: {
    // Light only (#171, spec #257 § 4): OBS has no colour scheme, and the Overlay ignores the preference and the cookie.
    "data-theme": "light",
    // Device only (spec #432): the Preference's attribute, which the preference plugin writes on every page, is dropped
    // here, so CSS and the engine read the media query alone.
    "data-motion": null,
  },
  bodyAttrs: {
    // A transparent page for OBS (spec #257 § 4): bg-none clears the backdrop's gradients, bg-transparent the
    // colour the base rule's `background` shorthand sets. Utilities beat the base layer.
    class: "bg-none bg-transparent",
  },
});
// The Overlay speaks Broadcast like the Shared View (spec #257 § 5).
useDialect("broadcast");

const clock = useServerClock();
watch(shared, (value) => {
  if (value)
    clock.sync(new Date(value.serverNow).getTime());
}, { immediate: true });

useRefreshOnReturn();

const challenges = computed(() => shared.value?.winnie.challenges ?? []);

// Poll the same endpoint the initial load used.
const { connection, previous } = useSharedPoll(slug, shared, error);
// Gone is a 404 only, on load and from a poll (spec #432 "The poll"): any other failed load is the poll's to retry.
const gone = computed(() => connection.value === "gone");

// Pages of 5 in the Workspace's order, turned every 10 s (#448, #174), and the WON! stamp's queue (#449).
const { shown, rows: pageRows, pages, page, turn, fill, stamp, entrance, won } = useOverlayPaging(challenges);

// A new Won (#449, B05): every Challenge a snapshot made Won gets its stamp, one after another, also one that was added
// and Won since the snapshot before. The first snapshot has
// none, and after a lost connection `previous` is the last good one before the outage. A pre-flush watcher, so the
// queue holds a Won row in its slot before the snapshot renders. The snapshot that shows first completed at go from
// empty to set makes the Complete entrance (C03, #450, #182) follow the stamps; a load, a reload and a Complete again
// after an un-win have none, and show only the resting Complete.
watch(shared, (now) => {
  if (!now)
    return;
  const before = previous.value?.winnie;
  const comparison = before
    ? compareSnapshots(before, now.winnie)
    : null;
  won(comparison?.wons ?? [], comparison?.firstCompletion ?? false);
});

// The Winnie as the card shows it: a Won counts, and makes the Winnie Complete, once its stamp is on. The resting
// Complete (#450, 18f) shows once the last stamp has left.
const cardWinnie = computed(() => shared.value
  ? { ...shared.value.winnie, challenges: shown.value }
  : null);
const complete = computed(() => !!cardWinnie.value && !stamp.value && isWinnieComplete(cardWinnie.value.challenges));
const wonCount = computed(() => shown.value.filter(c => c.status === "won").length);
const stampGame = computed(() => challenges.value.find(c => c.id === stamp.value?.id)?.game ?? "");

// Loading (18a): only when the page has no data in the browser, and only after 200 ms. The server renders it with its
// data, so a first load never shows it. A first load that failed shows it at once, while the poll fetches the first
// snapshot: never an error page on stream.
const waited = useDelayed(computed(() => !shared.value && !error.value));
const loading = computed(() => waited.value || !!error.value);

// The Overlay keeps the static default icon and gets no Winnie state (#444, spec #432).
useFavicon({ state: "not-started", seconds: null });
</script>

<template>
  <div
    v-if="gone"
    class="fixed inset-0"
  >
    <!-- Gone (#451, frame 18h): a 404 on load or from a poll, in the card's corner; never the 404 or 500 page. -->
    <OverlayGone />
  </div>

  <div
    v-else-if="shared || loading"
    class="fixed inset-0"
  >
    <OverlayCard
      :winnie="cardWinnie"
      :rows="pageRows"
      :pages="pages"
      :page="page"
      :turn="turn"
      :fill="fill"
      :won="stamp?.id ?? null"
      :complete="complete"
      :entrance="entrance"
    >
      <!-- While Reconnecting, the offline chip and nothing else (#451, B02), on the skeleton too; it leaves on Back live. -->
      <template #chip>
        <OverlayOfflineChip v-if="connection === 'reconnecting'" />
      </template>
      <!-- The Complete banner (#450), over the card while it shows the resting Complete. -->
      <template #above>
        <OverlayCompleteBanner
          v-if="complete"
          :won="wonCount"
          :total="shown.length"
        />
      </template>
      <template #over>
        <!-- The WON! stamp (#449); the Complete entrance (#450) plays once the last one has left. -->
        <OverlayWonStamp
          v-if="stamp"
          :key="stamp.id"
          :game="stampGame"
          :leaving="stamp.leaving"
        />
      </template>
    </OverlayCard>
  </div>
</template>
