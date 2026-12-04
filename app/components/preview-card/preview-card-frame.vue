<script lang="ts" setup>
import { PREVIEW_CARD_SIZE } from "#shared/utils/preview-card";

// The ground of every Preview Card (frame 19d, `OGCard.dc.html`, light only by #189): 1200 × 630 of the page's pink with
// its dots and the two soft blobs, top left and bottom right. The card's content goes in the slot, over them.
// Inline styles with the tokens' values written out, and no utility class: the card renderer (Takumi) reads neither a
// custom property nor the app's stylesheet. Page `--p-pink-100`, dots `--p-pink-200`, ink `--p-cocoa-900`; the blobs
// are the template's own colours.
</script>

<template>
  <div
    :style="{
      position: 'relative',
      display: 'flex',
      width: `${PREVIEW_CARD_SIZE.width}px`,
      height: `${PREVIEW_CARD_SIZE.height}px`,
      overflow: 'hidden',
      backgroundColor: '#FFE3EC',
      color: '#4A2B3A',
      fontFamily: 'Mochiy Pop One',
    }"
  >
    <div
      aria-hidden="true"
      :style="{
        position: 'absolute',
        top: '0px',
        left: '0px',
        width: '100%',
        height: '100%',
        backgroundImage: 'radial-gradient(#FFCADD 18%, transparent 19%), radial-gradient(#FFCADD 18%, transparent 19%)',
        backgroundSize: '52px 52px, 52px 52px',
        backgroundPosition: '0px 0px, 26px 26px',
      }"
    />
    <div
      aria-hidden="true"
      :style="{
        position: 'absolute',
        left: '-160px',
        top: '-180px',
        width: '760px',
        height: '620px',
        borderRadius: '50%',
        backgroundImage: 'radial-gradient(closest-side, #FFC2DA, transparent)',
      }"
    />
    <div
      aria-hidden="true"
      :style="{
        position: 'absolute',
        right: '-200px',
        bottom: '-220px',
        width: '820px',
        height: '680px',
        borderRadius: '50%',
        backgroundImage: 'radial-gradient(closest-side, #E3D4FF, transparent)',
      }"
    />
    <slot />
  </div>
</template>
