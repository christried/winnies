<script lang="ts" setup>
// The notes of a release or of What's next? (#465), in the handoff's `markdown-prose` (Changelog.dc.html's element
// spec, ChangelogPage.dc.html's body): 18px between blocks, at most 740px wide. The page puts Nuxt Content's renderer
// in it, whose prose components (`components/content/prose-*.vue`) draw each element; what depends on where an element
// sits (a list item's marker, an h3's sprinkle colour) is drawn here. The notes speak the page's language (#641), so the
// block declares none of its own; the legal pages mark their text's language on the article around it.
</script>

<template>
  <div
    data-changelog-notes
    class="relative flex max-w-[740px] flex-col gap-[18px]"
  >
    <slot />
  </div>
</template>

<style>
/* A ul item: a 12px Bubblegum clay dot with a 3px lip. */
[data-changelog-notes] ul > li > [data-marker] {
  width: 12px;
  height: 12px;
  margin-top: 10px;
  border-radius: 50%;
  background: var(--color-accent);
  box-shadow: 0 3px 0 var(--color-accent-lip);
}

/* A nested ul: a hollow Lilac ring, a shape change and not just a colour, 28px gutter, 8px apart. */
[data-changelog-notes] li ul {
  margin-top: 10px;
  gap: 8px;
}

[data-changelog-notes] li ul > li {
  grid-template-columns: 28px minmax(0, 1fr);
}

[data-changelog-notes] li ul > li > [data-marker] {
  box-sizing: border-box;
  background: var(--color-surface);
  box-shadow: inset 0 0 0 3px var(--color-pinned-lip);
}

/* An ol item: a 32px Butter disc with its number in Mochiy 15, 48px gutter. */
[data-changelog-notes] ol {
  counter-reset: changelog-ol;
}

[data-changelog-notes] ol > li {
  grid-template-columns: 48px minmax(0, 1fr);
  align-items: start;
  counter-increment: changelog-ol;
}

[data-changelog-notes] ol > li > [data-marker] {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--color-complete);
  color: var(--color-on-accent);
  box-shadow: 0 4px 0 -1px var(--color-complete-lip);
  font: var(--font-weight-display) 15px/1 var(--font-display);
}

[data-changelog-notes] ol > li > [data-marker]::before {
  content: counter(changelog-ol);
}

/* The h3 sprinkle cycles Bubblegum, Lilac, Sky, Butter. */
[data-changelog-notes] h3 > [data-sprinkle] {
  background: var(--color-accent);
  box-shadow: 0 3px 0 -1px var(--color-accent-lip);
}

[data-changelog-notes] h3:nth-of-type(4n + 2) > [data-sprinkle] {
  background: var(--color-pinned);
  box-shadow: 0 3px 0 -1px var(--color-pinned-lip);
}

[data-changelog-notes] h3:nth-of-type(4n + 3) > [data-sprinkle] {
  background: var(--color-ready);
  box-shadow: 0 3px 0 -1px var(--color-ready-lip);
}

[data-changelog-notes] h3:nth-of-type(4n + 4) > [data-sprinkle] {
  background: var(--color-complete);
  box-shadow: 0 3px 0 -1px var(--color-complete-lip);
}

/* The first block sits at the top of the notes, with no heading's extra gap above it. */
[data-changelog-notes] > :first-child,
[data-changelog-notes] > .contents > :first-child {
  margin-top: 0;
}
</style>
