<script setup lang="ts">
const props = defineProps<{
  /** The absolute share URL */
  url: string;
}>();

const isUrlCopied = ref(false);
const urlInput = useTemplateRef("urlInput");

/** Copies the link to clipboard. */
async function copyUrl() {
  try {
    // not available outside browser
    if (!navigator.clipboard)
      throw new Error("Clipboard unavailable");

    await navigator.clipboard.writeText(props.url);

    isUrlCopied.value = true;
    setTimeout(() => (isUrlCopied.value = false), 2000);
  }
  catch {
    urlInput.value?.select();
    useToast().error(clipboardBlockedMessage(browserPlatform()));
  }
}
</script>

<template>
  <div class="flex items-center gap-2">
    <UiTextInput
      ref="urlInput"
      :model-value="url"
      readonly
      label="Share link"
      hide-label
      class="min-w-0 flex-1"
    />

    <UiButton
      variant="secondary"
      @click="copyUrl"
    >
      {{ isUrlCopied ? "Copied!" : "Copy link" }}
    </UiButton>
  </div>
</template>
