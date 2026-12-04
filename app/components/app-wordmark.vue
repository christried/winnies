<script lang="ts" setup>
// The nav's wordmark (#394, 03-components.md `wordmark`, the prototype's header): "winnies" as live text in Mochiy, each
// letter its own fill, lip and tilt (`--p-wm-*`, fixed, never themed), as a link home, with the version badge beside it.
defineProps<{
  /** The app's version; the badge reads `v{version}`. Absent, no badge. */
  version?: string;
  /** When navigating to "/" from a pre-rendered page we need a reload to get user session data. */
  needReload?: boolean;
}>();

/** One letter of the wordmark. */
interface Letter {
  /** The character. */
  ch: string;
  /** The custom property of its fill. */
  fill: string;
  /** The custom property of its lip. */
  lip: string;
  /** Its rotation, in degrees. */
  tilt: number;
}

/**
 * One letter of the prototype's wordmark: its colour pair is `--p-wm-{key}` and `--p-wm-{key}-lip`.
 * @param ch what it reads
 * @param key the middle of its two tokens' names, such as `n1`
 * @param tilt its rotation, in degrees
 * @returns the letter with its two tokens
 */
function letter(ch: string, key: string, tilt: number): Letter {
  return {
    ch,
    fill: `--p-wm-${key}`,
    lip: `--p-wm-${key}-lip`,
    tilt,
  };
}

// The prototype's letters and tilts.
const LETTERS: readonly Letter[] = [
  letter("w", "w", -5),
  letter("i", "i", 3),
  letter("n", "n1", -2),
  letter("n", "n2", 5),
  letter("i", "i2", -3),
  letter("e", "e", 2),
  letter("s", "s", -4),
];

/**
 * One letter's look: its fill, its three-step lip and the soft shadow under it, and its tilt.
 * @param l one of `LETTERS`
 * @returns the inline style
 */
function letterStyle(l: Letter) {
  const { fill, lip, tilt } = l;
  return {
    color: `var(${fill})`,
    rotate: `${tilt}deg`,
    textShadow: `0 2px 0 var(${lip}), 0 3px 0 var(${lip}), 0 5px 0 var(${lip}), 0 8px 9px rgb(0 0 0 / .2)`,
  };
}
</script>

<template>
  <div class="flex flex-none items-center gap-2.5">
    <NuxtLink
      to="/"
      :external="needReload"
      aria-label="winnies, go to your Workspace"
      class="flex items-baseline rounded-[14px] pb-1 [font-family:var(--font-display)] text-[30px] leading-[1.2] [font-weight:var(--font-weight-display)] no-underline focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid"
    >
      <span
        v-for="(l, index) in LETTERS"
        :key="index"
        aria-hidden="true"
        class="inline-block"
        :style="letterStyle(l)"
      >{{ l.ch }}</span>
    </NuxtLink>
    <span
      v-if="version"
      class="flex h-[26px] flex-none items-center rounded-[13px] bg-surface-sunken px-2.5 text-[12px] leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-text-muted"
    >v{{ version }}</span>
  </div>
</template>
