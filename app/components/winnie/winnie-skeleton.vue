<script setup lang="ts">
// The skeleton of frame 01 (#428, WW 168-189, H/03 `skeleton`): what the Workspace shows instead of its content while a
// Winnie switch has taken longer than 200 ms. The summary's blocks, the add row's, "Loading…" and five rows of the
// prototype's widths. Only the summary's section speaks, as busy and "Loading your Winnie"; the rest is hidden from
// assistive technology. Under Reduce motion nothing shimmers or spins.
const { t } = useI18n();
const vLoop = useLoopDirective();

// The prototype's title widths of the five rows (WW 1154).
const ROW_WIDTHS = ["34%", "28%", "38%", "24%", "31%"];
</script>

<template>
  <section
    aria-busy="true"
    :aria-label="t('workspace.skeleton.label')"
    class="relative z-3 flex flex-wrap items-center gap-7 rounded-(--card-radius) bg-surface py-[26px] pr-[30px] pl-6 shadow-raised-lg"
  >
    <WinnieSkeletonBlock class="mx-[5px] h-[129px] w-[150px] flex-none rounded-mochi" />
    <div class="flex min-w-0 flex-[1_1_320px] flex-col gap-5">
      <WinnieSkeletonBlock class="h-11 w-[58%] rounded-[22px]" />
      <WinnieSkeletonBlock class="h-7 w-[380px] max-w-full rounded-[14px]" />
    </div>
    <div class="ml-auto flex max-w-full flex-none flex-col items-end gap-[18px]">
      <WinnieSkeletonBlock class="h-[100px] w-[340px] max-w-full rounded-[50px]" />
      <WinnieSkeletonBlock class="h-[58px] w-[270px] max-w-full rounded-[29px]" />
    </div>
  </section>

  <section aria-hidden="true" class="relative z-2 flex items-center gap-3 rounded-[38px] bg-surface p-3 shadow-raised">
    <WinnieSkeletonBlock class="h-[50px] min-w-0 flex-[1.1] rounded-[25px]" />
    <WinnieSkeletonBlock class="h-[50px] min-w-0 flex-[1.5] rounded-[25px]" />
    <WinnieSkeletonBlock class="h-[50px] w-[190px] min-w-0 flex-[0_1_190px] rounded-[25px]" />
  </section>

  <div class="flex items-center gap-2 px-3.5 text-sm font-bold text-text-muted">
    <UiIcon
      v-loop="'spin'"
      name="progress_activity"
      size="md"
    />
    {{ t("workspace.skeleton.loading") }}
  </div>

  <div class="flex flex-col gap-(--row-gap)">
    <div
      v-for="width in ROW_WIDTHS"
      :key="width"
      aria-hidden="true"
      class="flex h-(--row-h) items-center gap-[18px] rounded-(--row-radius) bg-surface pr-5 pl-[46px] shadow-raised max-sm:pl-5"
    >
      <WinnieSkeletonBlock class="size-[50px] flex-none rounded-full" />
      <span class="flex min-w-0 flex-col gap-2" :style="{ width }">
        <WinnieSkeletonBlock class="h-[18px] rounded-[9px]" />
        <WinnieSkeletonBlock class="h-3 w-[60%] rounded-[6px]" />
      </span>
      <span class="flex-1" />
      <WinnieSkeletonBlock class="h-5 w-[110px] min-w-0 shrink rounded-[10px]" />
      <span class="w-[162px] flex-none max-sm:hidden" />
    </div>
  </div>
</template>
