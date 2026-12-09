<script lang="ts" setup>
import type { Language } from "#shared/constants";
import { DEFAULT_LANGUAGE } from "#shared/constants";
import { materialIconBody } from "~/utils/material-icons";
import { SITE_HOST } from "~/utils/site-links";

// The Landing's Preview Card (#470, #189, frame 19d, `OGCard.dc.html` variant `landing`, light): the 128px wordmark,
// "Challenge runs, but make it a party." and the chip with the site's address, on the cards' ground. The Landing, the
// Changelog and Gone name it; the build prerenders it once (`LANDING_CARD_PATH`). Derived in code from the template:
// no second line ("Free for streamers", #189), the chip reads the site's address (`SITE_HOST`), and the template's right-hand
// column (the mock Winnie card, the WON! chip and the mochi Winniebert) is not drawn (docs/design-deviations.md).
// Takumi renders it from the server's HTML: inline styles with the tokens' values written out, as the frame says.
// Accent `--p-pink-500`, its lip `--p-pink-600`, the ink on it `--p-cocoa-900`. The font is named here as well as on
// the frame: nuxt-og-image reads a template's fonts from its own file only, and with none named it fetches the
// default sans stack's fonts at build time.

// Its line speaks a language (#641): English on the Landing and Gone, the page's on the Changelog, the Landing hero's
// headline in that language (`landing.hero.headline`). Each language's card is its own prerendered picture
// (`landingCardPath`).
const props = withDefaults(defineProps<{
  /** The language of the line. */
  language?: Language;
}>(), { language: DEFAULT_LANGUAGE });

// The card's language, which the page that renders the picture may not have loaded.
useMessagesOf(() => props.language);
const t = useTranslateIn(() => props.language);

// The filled timer at the template's weight, the icon of the address chip.
const timer = materialIconBody("timer", "w500-fill");
</script>

<template>
  <PreviewCardFrame>
    <div
      :style="{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: '16px',
        flexGrow: 1,
        padding: '56px 64px 52px 72px',
        fontFamily: 'Mochiy Pop One',
      }"
    >
      <div :style="{ display: 'flex', paddingBottom: '20px', marginLeft: '-6px' }">
        <PreviewCardWordmark :size="128" />
      </div>
      <span :style="{ maxWidth: '560px', fontSize: '46px', lineHeight: 1.3 }">{{ t("landing.hero.headline") }}</span>
      <div :style="{ display: 'flex', alignItems: 'center', marginTop: '14px' }">
        <div
          :style="{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            height: '58px',
            padding: '0px 26px 0px 18px',
            borderRadius: '29px',
            backgroundColor: '#FF6FAE',
            color: '#4A2B3A',
            boxShadow: '0 9px 0 -1px #D9478A',
            fontSize: '21px',
            lineHeight: 1.4,
          }"
        >
          <!-- eslint-disable-next-line vue/no-v-html -- our own committed SVG file, never user input -->
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 -960 960 960"
            width="28"
            height="28"
            fill="#4A2B3A"
            v-html="timer"
          />
          <span>{{ SITE_HOST }}</span>
        </div>
      </div>
    </div>
  </PreviewCardFrame>
</template>
