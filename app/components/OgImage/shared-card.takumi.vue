<script lang="ts" setup>
import type { SharedCard } from "#shared/utils/preview-card";
import { sharedCardLook } from "#shared/utils/preview-card";
import { materialIconBody } from "~/utils/material-icons";

// The Shared View's Preview Card (#471, #189, frame 19d, `OGCard.dc.html` variant `winnie`, light): the 52px wordmark
// over the card with the Winnie's name, its pips, the bar and "N / M won", and the tilted Complete! stamp with the
// gold keyline once Complete. Rendered on request from the share payload (`usePreviewCard`); what it draws comes from
// `sharedCardLook`, so this file only draws. Cut by #189: the Total Timer well, the state chip (its slot stays empty)
// and the Owner line; the running pip goes with the timer, since nothing on a card claims the present
// (docs/design-deviations.md).
// Takumi renders it from the server's HTML: inline styles with the tokens' values written out, as on the Landing's
// card. Card `--color-surface` (`--p-pink-50`), its lip `--color-lip` (`--p-pink-300`) at Showcase's `--lip-xl`, wells
// `--color-surface-sunken` (`--p-pink-100`) with `--shadow-well`, won `--color-won` (`--p-matcha-300`) and its lip
// (`--p-matcha-500`), Complete `--color-complete` (`--p-butter-300`) and its lip (`--p-butter-500`), the keyline
// `--color-keyline` and the ink `--color-on-accent` (`--p-cocoa-900`), the gold `--color-highlight-gold`
// (`--p-butter-gold`), the bar's `--texture-stripes-won`.
// The fonts are named here, as nuxt-og-image reads a template's fonts from its own file: the display font first, then
// Noto Sans JP for the CJK characters it lacks and Twemoji's colour glyphs for emoji, all from the build, none fetched
// at request time (nuxt.config.ts `fonts`).

const props = defineProps<{
  /** What the card shows. One object, so it travels in the picture's address as JSON and a name like "2024" stays text. */
  card: SharedCard;
}>();

const look = computed(() => sharedCardLook(props.card));

const check = materialIconBody("check", "w700-fill");
const trophy = materialIconBody("emoji_events", "w500-fill");
</script>

<template>
  <PreviewCardFrame>
    <div
      :style="{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        gap: '22px',
        flexGrow: 1,
        padding: '44px 60px 48px',
        fontFamily: 'Mochiy Pop One, Noto Sans JP, Twemoji',
      }"
    >
      <div :style="{ display: 'flex', alignItems: 'center', paddingBottom: '8px' }">
        <PreviewCardWordmark :size="52" />
      </div>
      <div
        :style="{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          flexGrow: 1,
          padding: '34px 40px 36px',
          borderRadius: '56px',
          backgroundColor: '#FFF8FB',
          boxShadow: look.complete
            ? '0 0 0 6px #FFC23D, 0 14px 0 -2px #E8C860, 0 30px 40px -18px rgba(220, 80, 140, 0.5)'
            : '0 16px 0 -2px #F5B8CF, 0 26px 40px -16px rgba(220, 80, 140, 0.4), inset 0 -8px 14px rgba(220, 80, 140, 0.12), inset 0 8px 12px rgba(255, 255, 255, 0.95)',
        }"
      >
        <span
          data-testid="name"
          :style="{
            display: 'block',
            maxWidth: '900px',
            fontSize: `${look.nameSize}px`,
            lineHeight: 1.28,
            overflowWrap: 'anywhere',
            overflow: 'hidden',
            lineClamp: 2,
          }"
        >{{ look.name }}</span>

        <span
          v-if="!look.progress"
          :style="{ fontSize: '26px', lineHeight: 1.4 }"
        >No Challenges yet</span>
        <div
          v-else
          :style="{ display: 'flex', flexDirection: 'column', gap: '14px', paddingBottom: '6px' }"
        >
          <div
            v-if="look.progress.pips"
            data-testid="pips"
            :style="{ display: 'flex', alignItems: 'center', gap: '10px' }"
          >
            <div
              v-for="(pip, index) in look.progress.pips"
              :key="index"
              :data-pip="pip"
              :style="{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '36px',
                height: '36px',
                borderRadius: '18px',
                backgroundColor: pip === 'won' ? '#9BE3B4' : '#FFE3EC',
                boxShadow: pip === 'won' ? '0 3px 0 -1px #6CC48D' : 'inset 0 4px 8px rgba(220, 100, 150, 0.22)',
              }"
            >
              <!-- eslint-disable-next-line vue/no-v-html -- our own committed SVG file, never user input -->
              <svg
                v-if="pip === 'won'"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 -960 960 960"
                width="22"
                height="22"
                fill="#4A2B3A"
                v-html="check"
              />
            </div>
          </div>
          <div
            :style="{
              display: 'flex',
              height: '30px',
              padding: '5px',
              borderRadius: '15px',
              backgroundColor: '#FFE3EC',
              boxShadow: 'inset 0 4px 8px rgba(220, 100, 150, 0.22)',
            }"
          >
            <div
              v-if="look.progress.barPercent > 0"
              :style="{
                width: `${look.progress.barPercent}%`,
                height: '100%',
                borderRadius: '10px',
                backgroundImage: 'repeating-linear-gradient(-45deg, #9BE3B4 0px 10px, #B9EEC9 10px 20px)',
              }"
            />
          </div>
          <span :style="{ fontSize: '26px', lineHeight: 1.4 }">{{ look.progress.count }}</span>
        </div>
      </div>

      <div
        v-if="look.complete"
        :style="{
          position: 'absolute',
          right: '48px',
          top: '118px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          height: '84px',
          padding: '0px 32px 0px 18px',
          borderRadius: '42px',
          backgroundColor: '#FFEFA1',
          color: '#4A2B3A',
          boxShadow: '0 0 0 5px #4A2B3A, 0 10px 0 0 #E8C860',
          fontSize: '44px',
          lineHeight: 1.3,
          transform: 'rotate(5deg)',
        }"
      >
        <!-- eslint-disable-next-line vue/no-v-html -- our own committed SVG file, never user input -->
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 -960 960 960"
          width="50"
          height="50"
          fill="#4A2B3A"
          v-html="trophy"
        />
        <span>Complete!</span>
      </div>
    </div>
  </PreviewCardFrame>
</template>
