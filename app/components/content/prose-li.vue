<template>
  <!-- One item of a list: the marker's column, then the item. Which marker it draws depends on its list (`changelog-notes.vue`). -->
  <li class="grid grid-cols-[30px_minmax(0,1fr)] text-[19px] leading-[1.65] [font-weight:var(--font-weight-body)]">
    <span aria-hidden="true" data-marker />
    <div class="max-w-[66ch] min-w-0 text-pretty">
      <slot />
    </div>
  </li>
</template>
