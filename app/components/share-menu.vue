<script lang="ts" setup>
// Today's Share control, moved out of the header as it is (#394); #396 replaces this file with the Share popover.
const props = defineProps<{
  /** The current Winnie's Shared View address; its Overlay is this plus `/overlay`. */
  shareUrl: string;
}>();

/**
 * Copies a link to the clipboard and says so in a toast.
 * @param url the address
 * @param done the toast's words when it worked
 */
async function copy(url: string, done: string) {
  try {
    // doesn't work without a browser I think
    if (!navigator.clipboard)
      throw new Error("Clipboard unavailable");

    await navigator.clipboard.writeText(url);
    useToast().success(done);
  }
  catch {
    useToast().error("Couldn't copy the link");
  }
}
</script>

<template>
  <div>
    <UiMenu>
      <template #trigger="{ trigger }">
        <UiIconButton
          v-bind="trigger"
          icon="share"
          label="Copy share links"
        />
      </template>
      <UiMenuItem icon="visibility" @click="copy(props.shareUrl, 'Share view link copied')">
        Shared view
      </UiMenuItem>
      <UiMenuItem icon="cast" @click="copy(`${props.shareUrl}/overlay`, 'Stream overlay link copied')">
        Stream overlay
      </UiMenuItem>
    </UiMenu>
  </div>
</template>
