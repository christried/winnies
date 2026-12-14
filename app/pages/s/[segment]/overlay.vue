<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { SharedWinnie } from "~/utils/shared-view";
import { DEFAULT_LANGUAGE } from "#shared/constants";
import { OVERLAY_SETTINGS_DEFAULTS } from "#shared/schemas/overlay-settings";
import { overlayPath } from "#shared/utils/share-links";
import { textTags } from "#shared/utils/text-tags";
import { overlayInLook } from "~/utils/overlay-look/in-look";
import { overlayMotion } from "~/utils/overlay-look/motion";
import { overlayPaging } from "~/utils/overlay-look/paging";
import { overlayShowsPlayers } from "~/utils/overlay-look/players";
import { overlayResetCard } from "~/utils/shared-reset";
import { runView, sharedGauntlet } from "~/utils/shared-view";

// The layout with no wrapper, padding or background: the transparency comes from the bodyAttrs below and from that
// layout having no background of its own. The page is a box the size of the browser source, and the corner card (#447)
// sits in its bottom-right corner.
// The Overlay's address is `/s/<name>-<code>/overlay` (ADR 0009, #610). The alias is the address from before 1.5.0:
// the server redirects a `/shared/<uuid>/overlay` that a Winnie has (`server/middleware/old-share-links.ts`), so what
// reaches this page under it has none and shows Gone.
definePageMeta({ layout: "overlay", alias: "/shared/:segment/overlay" });

// The Overlay's own snapshot carries its Owner's Overlay settings (#688); the Shared View's has none.
const { code, data: shared, error } = await useShareAddress("overlay");
// Only the code counts: any other name part answers a permanent redirect to the address with the current name.
if (code && shared.value)
  await leadToShareAddress(overlayPath({ name: shared.value.winnie.name, shareCode: code }));

// The Overlay speaks its Owner's language, which the snapshot carries (#545): OBS has no Preference of its own, and its
// browser's language is nobody's choice. The page tells the i18n module, so its Owner's messages are loaded before the
// server renders and before a poll's change shows, and every word on the page follows: the card's, which take it as a
// prop, and any other. Gone has no Owner and speaks English; so does a first load that has no snapshot yet.
const { $i18n } = useNuxtApp();
const language = ref<Language>(shared.value?.language ?? DEFAULT_LANGUAGE);
await $i18n.setLocale(language.value);

// Text tags (#469, #189): a title, no description and no image, and `noindex`.
useTextTags(() => textTags({ page: "overlay" }));
useHead({
  htmlAttrs: {
    // The Owner's language, not the reader's (spec #483 user story 14): the Preference plugin's `lang` is replaced here.
    "lang": language,
    // Light only (#171, spec #257 § 4): OBS has no colour scheme, and the Overlay ignores the preference and the cookie.
    "data-theme": "light",
    // Device only (spec #432): the Preference's attribute, which the preference plugin writes on every page, is dropped
    // here, so CSS and the engine read the media query alone.
    "data-motion": null,
    // The system's cursor (#630): the clay cursors of `cursors.css` stop at this attribute.
    "data-cursor": "system",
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

// A Gauntlet (spec #698, #737): its line and its rows' Lives, and its rows as they stand in the Run, with no totals
// (frame 25i), which the paging and the card both read. Null for a Standard Winnie, whose rows are as they were.
const gauntlet = computed(() => shared.value
  ? sharedGauntlet(shared.value.winnie as SharedWinnie)
  : null);
const challenges = computed(() => {
  const all = shared.value?.winnie.challenges ?? [];
  return gauntlet.value
    ? all.map(runView)
    : all;
});
// The Reset card (#737): for about 8 seconds after a Reset, by the surface clock against the Reset's moment.
const { now } = useSurfaceClock();
const resetShown = computed(() => !!gauntlet.value && overlayResetCard(gauntlet.value.reset, now.value));
const resetMotion = useMotionTransition({
  enter: (m, el) => m.resetCardIn(el),
  leave: (m, el) => m.resetCardOut(el),
});

// Poll the same endpoint the initial load used. Gone asks by nothing.
const { connection, previous } = useSharedPoll(shareSnapshotPath(code ?? "", "overlay"), shared, error);
// Gone is a 404 only, on load and from a poll (spec #432 "The poll"): any other failed load is the poll's to retry.
const gone = computed(() => connection.value === "gone");

// A change of the Owner's language shows at the next poll that brings it, without anyone touching OBS. The words change
// once the language's messages are in: until then the card keeps the language it had.
watch(() => gone.value ? DEFAULT_LANGUAGE : shared.value?.language, async (next) => {
  if (!next)
    return;
  await $i18n.setLocale(next);
  // A later change that loaded first stays.
  if ((gone.value ? DEFAULT_LANGUAGE : shared.value?.language) === next)
    language.value = next;
});

// The Owner's Overlay settings (#688, spec #477), which every poll brings: a change shows within the poll's wait, without
// anyone touching OBS. Today's look until the first snapshot.
// In Minimal the Faces, Winniebert and the confetti are off whatever their switches say (`overlayInLook`).
const settings = computed(() => overlayInLook(shared.value?.overlaySettings ?? OVERLAY_SETTINGS_DEFAULTS));
// The Overlay's own Look (spec #653, #720), from its Owner's Overlay settings, whatever the Preference of whoever opens
// it (OBS has none) or its Owner's own Look in the app; a change shows with the poll that brings it. Kawaii until the
// first snapshot, and on Gone after a load that had none. The layout provides it (`useOverlayLook`), so its particle
// layer sees it too.
const look = useOverlayLook();
watch(() => settings.value.look, (next) => {
  look.value = next;
}, { immediate: true });
// How much it moves (#693, Part 9): Full or Calm, and the confetti, on <body>, above the layout's root that holds the
// surface. The token file turns them into the motion knobs there, past the Dialect on the same element, and the engine
// reads Calm from there; a change from a poll restarts or stops the loops at once. The server renders them too, so a
// first load starts in the Owner's motion.
const motion = computed(() => overlayMotion(settings.value));
useHead({
  bodyAttrs: {
    "data-motion-preset": computed(() => motion.value["data-motion-preset"]),
    "data-confetti": computed(() => motion.value["data-confetti"]),
  },
});

// Pages in the Workspace's order (#448, #174) of the chosen count, capped at what fits the frame, turned by the chosen
// seconds, with the Won ones at the end or hidden (#688), and the WON! stamp's queue (#449). Rows that carry their
// Players' chips (#695) are taller, so fewer fit.
const { shown, rows: pageRows, tallest, pages, page, turn, fill, stamp, entrance, won } = useOverlayPaging(
  challenges,
  () => overlayPaging(settings.value, {
    players: overlayShowsPlayers(shared.value?.winnie ?? null, settings.value),
  }),
);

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
      :language="language"
      :rows="pageRows"
      :tallest="tallest"
      :settings="settings"
      :pages="pages"
      :page="page"
      :turn="turn"
      :fill="fill"
      :won="stamp?.id ?? null"
      :complete="complete"
      :entrance="entrance"
      :gauntlet="gauntlet"
    >
      <!-- While Reconnecting, the offline chip and nothing else (#451, B02), on the skeleton too; it leaves on Back live. -->
      <template #chip>
        <OverlayOfflineChip
          v-if="connection === 'reconnecting'"
          :language="language"
        />
      </template>
      <!-- The Complete banner (#450), over the card while it shows the resting Complete. Minimal has none: the card's
           pill and line say Complete (#720). -->
      <template #above>
        <OverlayCompleteBanner
          v-if="complete && look === 'kawaii'"
          :language="language"
          :won="wonCount"
          :total="shown.length"
        />
      </template>
      <template #over>
        <!-- The WON! stamp (#449); the Complete entrance (#450) plays once the last one has left. Minimal has none: the
             row wears its green ring for the stamp's time (#720). -->
        <OverlayWonStamp
          v-if="stamp && look === 'kawaii'"
          :key="stamp.id"
          :language="language"
          :game="stampGame"
          :leaving="stamp.leaving"
        />
      </template>
    </OverlayCard>

    <!-- A Gauntlet's Reset card (#737, frame 25i), in the middle of the stream. -->
    <Transition
      :css="false"
      @enter="resetMotion.onEnter"
      @leave="resetMotion.onLeave"
      @enter-cancelled="resetMotion.onEnterCancelled"
      @leave-cancelled="resetMotion.onLeaveCancelled"
    >
      <OverlayResetCard
        v-if="resetShown && gauntlet?.reset.lastReset"
        :reset="gauntlet.reset.lastReset"
        :line="gauntlet.line"
        :language="language"
      />
    </Transition>
  </div>
</template>
