<script lang="ts" setup>
// One Winnie in the picker (#395, frame 08a): its name, a `timer` marker when its Total runs, "created dd.mm.yy" and,
// on the current one, `UiMenuItem`'s check. A name too long for the item is cut, and only then the R2 tooltip shows it
// whole on hover, on the item's focus and on a long press (`UiClippedText`, #823). The menu mounts its items each time
// it opens, so the cut is measured then, once the panel is laid out.
//
// The caller's `@click` falls through onto the item's button. Not an emit: `UiMenu` closes in the click's capture phase,
// and under a real click the scheduler runs before the item's own listener, so this component is unmounted by then and
// an `emit` from it would reach nobody. The caller's handler lives in the picker, which stays mounted.
defineProps<{
  /** The Winnie's name. */
  name: string;
  /** "created dd.mm.yy". */
  meta: string;
  /** Its Total Timer runs. */
  running: boolean;
  /** It is the Winnie on show. */
  current: boolean;
}>();

const { t } = useI18n();
</script>

<template>
  <UiMenuItem
    :meta
    :current
  >
    <span class="flex min-w-0 items-center gap-1.5">
      <UiClippedText :text="name" />
      <template v-if="running">
        <UiIcon
          name="timer"
          size="sm"
        />
        <span class="sr-only">{{ t("workspace.picker.running") }}</span>
      </template>
    </span>
  </UiMenuItem>
</template>
