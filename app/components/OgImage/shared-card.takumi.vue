<script lang="ts" setup>
import type { SharedCard } from "#shared/utils/preview-card";
import { sharedCardLook } from "#shared/utils/preview-card";
import { materialIconBody } from "~/utils/material-icons";
import { winniebertPicture } from "~/utils/winniebert-picture";

// The Shared View's Preview Card (#471, #189, #611, frame 19d, `OGCard.dc.html` variant `winnie`, light), as #598 fills
// it: the 52px wordmark with the first three Challenges at its right and "and more" under them; the card with the
// Winnie's name, Winniebert at its right, over its top edge (Locked in with the headband, Party once Complete), the Total Timer as a plain
// value in its well, the pips, the bar and "N / M won"; and the line under the card that points to Winnies. Complete
// adds the tilted stamp and the gold keyline. Rendered on request from the share payload (`usePreviewCard`), in the
// Owner's language; what it draws comes from `sharedCardLook`, so this file only draws. Never live: the timer's well
// has no running ink and no running icon, and no pip runs (docs/design-deviations.md). A Gauntlet's card (spec #698,
// #737) names the Gauntlet and its Run in a chip under the name, in the Gauntlet chip's cherry pair (`--mode-gauntlet-*`,
// `--p-cherry-100` and `--p-cherry-700`).
// Takumi renders it from the server's HTML: inline styles with the tokens' values written out, as on the Landing's
// card, and Winniebert as one SVG picture (`winniebertPicture`). Card `--color-surface` (`--p-pink-50`), its lip
// `--color-lip` (`--p-pink-300`) at Showcase's `--lip-xl`, wells `--color-surface-sunken` (`--p-pink-100`) with
// `--shadow-well`, won `--color-won` (`--p-matcha-300`) and its lip (`--p-matcha-500`), Complete `--color-complete`
// (`--p-butter-300`) and its lip (`--p-butter-500`), the keyline `--color-keyline` and the ink `--color-on-accent`
// (`--p-cocoa-900`), muted ink `--color-text-muted` (`--p-cocoa-700`), Complete's timer ink `--color-won-text`
// (`--p-matcha-900`), the still timer's disc `--p-pink-200`, the gold `--color-highlight-gold` (`--p-butter-gold`), the
// bar's `--texture-stripes-won`.
// The fonts are named here, as nuxt-og-image reads a template's fonts from its own file: the display font first, then
// Noto Sans JP for the CJK characters it lacks and Twemoji's colour glyphs for emoji, all from the build, none fetched
// at request time (nuxt.config.ts `fonts`).

const props = defineProps<{
  /** What the card shows. One object, so it travels in the picture's address as JSON and a name like "2024" stays text. */
  card: SharedCard;
}>();

// The Owner's language, which the page that renders the picture may not have loaded.
useMessagesOf(() => props.card.language);
const t = useTranslateIn(() => props.card.language);
const look = computed(() => sharedCardLook(props.card, t));
const winniebert = computed(() => winniebertPicture(look.value.figure, 190));

const check = materialIconBody("check", "w700-fill");
const timer = materialIconBody("timer", "w500-fill");
const trophy = materialIconBody("emoji_events", "w500-fill");
const fire = materialIconBody("local_fire_department", "w500-fill");

const FONTS = "Mochiy Pop One, Noto Sans JP, Twemoji";
</script>

<template>
  <PreviewCardFrame>
    <div
      :style="{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        flexGrow: 1,
        padding: '36px 60px 30px',
        fontFamily: FONTS,
      }"
    >
      <div :style="{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '40px' }">
        <PreviewCardWordmark :size="52" />
        <div
          v-if="look.challenges.length > 0"
          data-testid="challenges"
          :style="{
            display: 'flex',
            flexDirection: 'column',
            width: '460px',
            marginRight: '250px',
            paddingTop: '4px',
          }"
        >
          <span
            v-for="(game, index) in look.challenges"
            :key="index"
            :style="{
              display: 'block',
              fontSize: '24px',
              lineHeight: 1.3,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }"
          >{{ game }}</span>
          <span
            v-if="look.more"
            :style="{ fontSize: '19px', lineHeight: 1.4, color: '#7A5566' }"
          >{{ look.more }}</span>
        </div>
      </div>

      <div
        :style="{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          flexGrow: 1,
          padding: '28px 40px 30px',
          borderRadius: '56px',
          backgroundColor: '#FFF8FB',
          boxShadow: look.complete
            ? '0 0 0 6px #FFC23D, 0 14px 0 -2px #E8C860, 0 30px 40px -18px rgba(220, 80, 140, 0.5)'
            : '0 16px 0 -2px #F5B8CF, 0 26px 40px -16px rgba(220, 80, 140, 0.4), inset 0 -8px 14px rgba(220, 80, 140, 0.12), inset 0 8px 12px rgba(255, 255, 255, 0.95)',
        }"
      >
        <div :style="{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '14px' }">
          <span
            data-testid="name"
            :style="{
              display: 'block',
              maxWidth: '760px',
              fontSize: `${look.nameSize}px`,
              lineHeight: 1.28,
              overflowWrap: 'anywhere',
              overflow: 'hidden',
              // A Gauntlet's chip takes the second line's room
              lineClamp: look.gauntlet ? 1 : 2,
            }"
          >{{ look.name }}</span>
          <!-- A Gauntlet's chip (#737, not drawn: docs/design-deviations.md): the Gauntlet pair, the fire and its Run. -->
          <div
            v-if="look.gauntlet"
            data-testid="gauntlet"
            :style="{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              height: '52px',
              padding: '0px 22px 0px 14px',
              borderRadius: '26px',
              backgroundColor: '#FFE0E6',
              color: '#A3123F',
              boxShadow: '0 4px 0 -1px rgba(163, 18, 63, 0.55)',
              fontSize: '26px',
              lineHeight: 1,
            }"
          >
            <!-- eslint-disable-next-line vue/no-v-html -- our own committed SVG file, never user input -->
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 -960 960 960"
              width="30"
              height="30"
              fill="#A3123F"
              v-html="fire"
            />
            <span>{{ look.gauntlet }}</span>
          </div>
        </div>

        <div :style="{ display: 'flex', alignItems: 'flex-end', gap: '28px' }">
          <div
            data-testid="total-timer"
            :style="{
              display: 'flex',
              flexShrink: 0,
              alignItems: 'center',
              gap: '14px',
              height: '96px',
              padding: '0px 30px 0px 18px',
              borderRadius: '48px',
              backgroundColor: '#FFE3EC',
              boxShadow: 'inset 0 4px 8px rgba(220, 100, 150, 0.22)',
              color: look.complete ? '#1F5233' : '#4A2B3A',
            }"
          >
            <div
              :style="{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '58px',
                height: '58px',
                borderRadius: '29px',
                backgroundColor: look.complete ? '#FFEFA1' : '#FFCADD',
                boxShadow: look.complete ? '0 5px 0 -1px #E8C860' : '0 5px 0 -1px #F5B8CF',
              }"
            >
              <!-- eslint-disable-next-line vue/no-v-html -- our own committed SVG file, never user input -->
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 -960 960 960"
                width="34"
                height="34"
                fill="#4A2B3A"
                v-html="look.complete ? trophy : timer"
              />
            </div>
            <span :style="{ fontSize: '58px', lineHeight: 1 }">{{ look.timer }}</span>
          </div>

          <span
            v-if="look.emptyLine"
            :style="{ fontSize: '26px', lineHeight: 1.4, paddingBottom: '26px' }"
          >{{ look.emptyLine }}</span>
          <div
            v-else-if="look.progress"
            :style="{ display: 'flex', flexDirection: 'column', flexGrow: 1, gap: '12px' }"
          >
            <div
              v-if="look.progress.pips"
              data-testid="pips"
              :style="{ display: 'flex', alignItems: 'center', gap: '8px' }"
            >
              <div
                v-for="(pip, index) in look.progress.pips"
                :key="index"
                :data-pip="pip"
                :style="{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '32px',
                  height: '32px',
                  borderRadius: '16px',
                  backgroundColor: pip === 'won' ? '#9BE3B4' : '#FFE3EC',
                  boxShadow: pip === 'won' ? '0 3px 0 -1px #6CC48D' : 'inset 0 4px 8px rgba(220, 100, 150, 0.22)',
                }"
              >
                <!-- eslint-disable-next-line vue/no-v-html -- our own committed SVG file, never user input -->
                <svg
                  v-if="pip === 'won'"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 -960 960 960"
                  width="20"
                  height="20"
                  fill="#4A2B3A"
                  v-html="check"
                />
              </div>
            </div>
            <div
              :style="{
                display: 'flex',
                height: '28px',
                padding: '5px',
                borderRadius: '14px',
                backgroundColor: '#FFE3EC',
                boxShadow: 'inset 0 4px 8px rgba(220, 100, 150, 0.22)',
              }"
            >
              <div
                v-if="look.progress.barPercent > 0"
                :style="{
                  width: `${look.progress.barPercent}%`,
                  height: '100%',
                  borderRadius: '9px',
                  backgroundImage: 'repeating-linear-gradient(-45deg, #9BE3B4 0px 10px, #B9EEC9 10px 20px)',
                }"
              />
            </div>
            <span :style="{ fontSize: '26px', lineHeight: 1.3 }">{{ look.progress.count }}</span>
          </div>
        </div>

        <!-- eslint-disable-next-line vue/no-v-html -- our own drawing and committed SVG files, never user input -->
        <div
          data-testid="winniebert"
          :data-figure="look.figure"
          :style="{
            position: 'absolute',
            right: '30px',
            top: '-96px',
            display: 'flex',
            width: `${winniebert.width}px`,
            height: `${winniebert.height}px`,
          }"
          v-html="winniebert.markup"
        />

        <div
          v-if="look.complete"
          :style="{
            position: 'absolute',
            right: '36px',
            top: '136px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            height: '68px',
            padding: '0px 26px 0px 14px',
            borderRadius: '34px',
            backgroundColor: '#FFEFA1',
            color: '#4A2B3A',
            boxShadow: '0 0 0 5px #4A2B3A, 0 9px 0 0 #E8C860',
            fontSize: '36px',
            lineHeight: 1.3,
            transform: 'rotate(-6deg)',
          }"
        >
          <!-- eslint-disable-next-line vue/no-v-html -- our own committed SVG file, never user input -->
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 -960 960 960"
            width="42"
            height="42"
            fill="#4A2B3A"
            v-html="trophy"
          />
          <span>{{ look.complete }}</span>
        </div>
      </div>

      <span
        data-testid="footer"
        :style="{ display: 'block', fontSize: '22px', lineHeight: 1.3, textAlign: 'center', color: '#7A5566' }"
      >{{ look.footer }}</span>
    </div>
  </PreviewCardFrame>
</template>
