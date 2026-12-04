<script lang="ts" setup>
import { exampleShareAddress } from "~/utils/example-run";

// Made for going live (frame 19a, the prototype's `#lp-streamers`; spec #456, #461): the two links of a Winnie, the
// Shared View for chat and the Overlay for OBS. The Shared View card shows its address and a still of the board; the
// Overlay card has the three OBS steps and what the Overlay does. This is the one page whose copy addresses Streamers.
//
// Nothing here copies a link (#191): the address bar is text, there is no link field and no Copy button, so nobody pastes
// a demo link into a real OBS. The address is the site's own, with the page's one made-up Share Link cut short (#191): the example run's.
// The still speaks Broadcast as a `<DialectPart>`, so its progress bar and faces move on a Broadcast engine. Dropped
// from the prototype (#187, #189, #191, spec #456): "both free" in the lead line, the "Calm preset" chip (not in 1.0,
// #184) and the demo's Copy buttons.

/** The Shared View's address as the picture's bar shows it: the one the example run's Shared View part shows. */
const address = exampleShareAddress();

/** What the Overlay does, one chip each. */
const overlayFeatures = [
  { icon: "contrast", text: "Transparent" },
  { icon: "view_carousel", text: "5 Challenges per page" },
  { icon: "timer", text: "Live Total Timer" },
  { icon: "emoji_events", text: "Complete celebration" },
] as const;

/** The three steps of putting the Overlay into OBS. */
const obsSteps = [
  ["Copy your Overlay link", "It lives in the Share menu of every Winnie."],
  ["Add a Browser Source", "In OBS, paste the link and set it to 1920 × 1080. Leave the background alone, it’s already transparent."],
  ["Go live", "It keeps itself up to date for hours. Pages flip, stamps stamp, you play."],
] as const;

/** The board's Challenges in the Shared View's picture: still, none running. */
const boardRows = [
  {
    game: "Super Mario 64",
    count: "87 / 120",
    time: "4:01:10",
    mood: "grumpy",
    won: false,
  },
  {
    game: "Cuphead",
    count: "12 / 19",
    time: "1:48:02",
    mood: "sweating",
    won: false,
  },
  {
    game: "Celeste",
    count: null,
    time: "00:00",
    mood: "ready",
    won: false,
  },
  {
    game: "Hades",
    count: null,
    time: "0:52:40",
    mood: "won",
    won: true,
  },
] as const;
</script>

<template>
  <section
    aria-labelledby="landing-live-heading"
    class="flex flex-col gap-10 px-6 pt-24 pb-8 max-sm:px-0 max-sm:pt-16"
  >
    <LandingSectionHeading
      id="landing-live-heading"
      icon="videocam"
      kicker="For streamers"
      title="Made for going live"
    >
      Two links. One for chat, one for OBS. Both update on their own while you play.
    </LandingSectionHeading>

    <div class="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-start gap-9 max-lg:grid-cols-1">
      <!-- The Shared View -->
      <article
        aria-labelledby="landing-shared-heading"
        class="flex flex-col gap-[22px] rounded-(--card-radius) bg-surface p-10 shadow-raised-lg max-sm:p-5"
      >
        <div class="flex items-center gap-4">
          <span
            aria-hidden="true"
            class="flex size-[62px] flex-none items-center justify-center rounded-round bg-ready text-on-accent shadow-[0_6px_0_-1px_var(--color-ready-lip)] max-sm:size-[52px]"
          >
            <UiIcon
              name="visibility"
              fill
              class="text-[32px]!"
            />
          </span>
          <div class="flex min-w-0 flex-col gap-0.5">
            <h3
              id="landing-shared-heading"
              class="m-0 font-display text-4xl/[1.3] [font-weight:var(--font-weight-display)] max-sm:text-[28px]/[1.3]"
            >
              Shared View for chat
            </h3>
            <span class="font-body text-base/[1.4] font-bold text-text-muted">Read-only. Refreshes itself. Nobody has to mash F5.</span>
          </div>
        </div>

        <!-- A browser window around a still of the Shared View: a picture, so assistive technology skips it. -->
        <div
          aria-hidden="true"
          class="overflow-hidden rounded-[36px] bg-page shadow-[0_0_0_3px_var(--color-border),0_10px_0_-2px_var(--color-lip)]"
        >
          <div class="flex h-[52px] items-center gap-2.5 border-b-3 border-solid border-b-border bg-surface-raised pr-2.5 pl-[18px]">
            <span class="flex gap-[7px]">
              <span class="size-[13px] rounded-round bg-accent" />
              <span class="size-[13px] rounded-round bg-complete-lip" />
              <span class="size-[13px] rounded-round bg-won-lip" />
            </span>
            <span class="flex h-[34px] min-w-0 flex-1 items-center gap-1.5 overflow-hidden rounded-[17px] bg-surface-sunken px-3.5 font-mono text-sm/none font-bold whitespace-nowrap">
              <UiIcon
                name="lock"
                size="sm"
                class="flex-none text-text-muted"
              />
              <span>{{ address }}</span>
            </span>
          </div>

          <DialectPart
            dialect="broadcast"
            class="flex flex-col gap-3.5 bg-page px-5 pt-5 pb-[22px] max-sm:px-3"
          >
            <span class="flex h-[34px] items-center gap-1.5 self-start rounded-[17px] bg-pinned pr-3.5 pl-2.5 font-body text-sm/none font-[800] text-on-accent shadow-[0_3px_0_-1px_var(--color-pinned-lip)]">
              <UiIcon
                name="visibility"
                size="sm"
                fill
              />View only
            </span>
            <div class="flex items-center gap-3.5 rounded-[32px] bg-surface py-3.5 pr-4 pl-[18px] shadow-[0_0_0_3px_var(--color-keyline),0_7px_0_0_var(--color-lip)] max-sm:flex-wrap max-sm:pl-4">
              <div class="flex min-w-0 flex-1 flex-col gap-1.5 max-sm:basis-full">
                <span class="truncate font-display text-[23px]/[1.35] [font-weight:var(--font-weight-display)]">Kitty vs. the world</span>
                <div class="flex items-center gap-2.5">
                  <div class="min-w-0 flex-1">
                    <UiProgressBar
                      :won="4"
                      :total="8"
                      label="Progress"
                    />
                  </div>
                  <span class="flex-none font-display text-[15px]/[1.4] [font-weight:var(--font-weight-display)]">4 / 8 won · 50%</span>
                </div>
              </div>
              <span class="flex h-16 flex-none items-center rounded-[32px] bg-surface-sunken px-5 font-display text-4xl/none [font-weight:var(--font-weight-display)] text-running-text shadow-well max-sm:h-12 max-sm:px-4 max-sm:text-[26px]/none">14:32:43</span>
            </div>
            <div class="flex flex-col gap-2">
              <div
                v-for="row in boardRows"
                :key="row.game"
                class="grid min-h-[52px] grid-cols-[38px_minmax(0,1fr)_auto_auto] items-center gap-2.5 rounded-[26px] py-[5px] pr-4 pl-[7px]"
                :class="row.won
                  ? 'bg-won-surface shadow-[0_4px_0_-1px_var(--color-won-surface-lip)]'
                  : 'bg-surface shadow-raised'"
              >
                <UiFace
                  :mood="row.mood"
                  :size="38"
                />
                <span class="truncate font-display text-base/[1.4] [font-weight:var(--font-weight-display)]">{{ row.game }}</span>
                <span class="flex justify-end max-sm:hidden">
                  <span
                    v-if="row.count"
                    class="flex h-[30px] items-center rounded-[15px] bg-surface-sunken px-[11px] font-display text-sm/none whitespace-nowrap shadow-well"
                  >{{ row.count }}</span>
                </span>
                <span class="flex min-w-[76px] justify-end font-display text-[17px]/none [font-weight:var(--font-weight-display)]">{{ row.time }}</span>
              </div>
            </div>
          </DialectPart>
        </div>
      </article>

      <!-- The Overlay -->
      <article
        aria-labelledby="landing-overlay-heading"
        class="flex flex-col gap-6 rounded-(--card-radius) bg-surface p-10 shadow-raised-lg max-sm:p-5"
      >
        <div class="flex items-center gap-4">
          <span
            aria-hidden="true"
            class="flex size-[62px] flex-none items-center justify-center rounded-round bg-accent text-on-accent shadow-[0_6px_0_-1px_var(--color-accent-lip)] max-sm:size-[52px]"
          >
            <UiIcon
              name="cast"
              fill
              class="text-[32px]!"
            />
          </span>
          <div class="flex min-w-0 flex-col gap-0.5">
            <h3
              id="landing-overlay-heading"
              class="m-0 font-display text-4xl/[1.3] [font-weight:var(--font-weight-display)] max-sm:text-[28px]/[1.3]"
            >
              Overlay for OBS
            </h3>
            <span class="font-body text-base/[1.4] font-bold text-text-muted">Transparent, glanceable, and fine running for hours.</span>
          </div>
        </div>

        <ol class="m-0 flex list-none flex-col gap-[18px] p-0">
          <li
            v-for="([title, what], k) in obsSteps"
            :key="title"
            class="grid grid-cols-[52px_minmax(0,1fr)] items-start gap-1"
          >
            <LandingCallout
              :n="k + 1"
              :size="40"
            />
            <span class="flex flex-col gap-[3px] pt-1">
              <span class="font-display text-xl/[1.4] [font-weight:var(--font-weight-display)]">{{ title }}</span>
              <span class="font-body text-base/[1.55] font-semibold text-pretty text-text-muted">{{ what }}</span>
            </span>
          </li>
        </ol>

        <ul class="m-0 flex list-none flex-wrap gap-2.5 p-0">
          <li
            v-for="feature in overlayFeatures"
            :key="feature.text"
            class="flex h-[42px] items-center gap-[7px] rounded-[21px] bg-surface-raised pr-4 pl-[11px] font-body text-[15px]/none font-[800] whitespace-nowrap shadow-[0_4px_0_-1px_var(--color-lip),inset_0_0_0_2px_var(--color-border)]"
          >
            <UiIcon
              :name="feature.icon"
              size="md"
              fill
              class="text-text-accent"
            />{{ feature.text }}
          </li>
        </ul>
      </article>
    </div>
  </section>
</template>
