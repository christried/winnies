<script setup lang="ts">
import type { TimeCheckResult } from "#shared/constants";
import type { AdminExpectedTime, AdminTimeCheck, AdminTimeCheckGiven } from "#shared/utils/admin-catalog";
import type { TimeCheckCorrection } from "~/utils/admin-time-check";

// The Catalog's list of Time checks (spec #654 stories 44 to 56, #705): every Won Challenge that waits, a page at a
// time (#832), and the check an Admin gives each with one click, for the time and Variant the row shows, with the time,
// Units and Expected time the Admin corrected in the row (#839). Hidden as the
// rest of the panel: the middleware for everyone but an Admin, the API's own guard, and a refused read is the 404 page
// here too.
definePageMeta({
  layout: "admin",
  middleware: "admin",
});

/** The checks given since the list was read: their rows show the result, and the list no longer has them. */
const given = ref<Record<string, TimeCheckResult>>({});

const { rows: timeChecks, paging, error, showPage, showSize, update, refresh } = await useAdminPages<AdminTimeCheck>(
  "/api/admin/catalog/time-checks",
  {},
  timeCheck => given.value[timeCheck.id] === undefined,
);
if (error.value)
  throw createError(adminPageFailure(error.value.statusCode));

const { data: counts } = useAdminCatalogCounts();

/** The Challenges whose check is being given. */
const pending = ref<string[]>([]);

/**
 * Gives a Time check, and shows it in its row once the server has; the rows of its Variant show what its counted
 * times make now. Counts carries the row's corrected time and Units beside the time and Variant loaded, and then sets
 * the Expected time typed in the row through the Variant's own endpoint (#839); the Challenge is never written. A
 * Challenge that changed meanwhile is refused: a toast says so, the list is read again and nothing is saved. Any other
 * refusal is a toast, and the row stays as it was; one of the Expected time alone leaves the check given.
 * @param timeCheck the row's Time check, with the time and Variant the Admin saw
 * @param result Counts or Doesn't count
 * @param correction what the row's fields hold, with Counts
 */
async function check(timeCheck: AdminTimeCheck, result: TimeCheckResult, correction?: TimeCheckCorrection) {
  if (pending.value.includes(timeCheck.id))
    return;
  pending.value = [...pending.value, timeCheck.id];
  try {
    const answer = await $fetch<AdminTimeCheckGiven>(`/api/admin/catalog/time-checks/${timeCheck.id}`, {
      method: "PATCH",
      body: {
        result,
        seconds: timeCheck.seconds,
        winConditionId: timeCheck.winConditionId,
        ...(result === "counts" && correction && { countedSeconds: correction.seconds, units: correction.units }),
      },
    });
    given.value = { ...given.value, [answer.id]: answer.result };
    const { id: winConditionId, ...times } = answer.winCondition;
    showTimes(winConditionId, times);
    await refreshAdminCatalogCounts();
    if (result === "counts" && correction?.expectedSeconds !== undefined) {
      const set = await $fetch<AdminExpectedTime>(`/api/admin/catalog/win-conditions/${winConditionId}/expected-time`, {
        method: "PUT",
        body: { seconds: correction.expectedSeconds },
      });
      showTimes(winConditionId, { expectedSeconds: set.expectedSeconds });
    }
  }
  catch (failure) {
    toastApiError(failure);
    if (apiErrorCode(failure) === "time-check-changed") {
      given.value = {};
      await Promise.all([
        refresh(),
        refreshAdminCatalogCounts(),
      ]);
    }
  }
  finally {
    pending.value = pending.value.filter(id => id !== timeCheck.id);
  }
}

/**
 * Shows what a Variant's times make now in each of its rows.
 * @param winConditionId the Variant
 * @param times what changed of them
 */
function showTimes(winConditionId: string, times: Partial<AdminTimeCheck>) {
  for (const row of timeChecks.value.filter(row => row.winConditionId === winConditionId))
    update(row.id, times);
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <AdminCatalogTabs
      current="time-checks"
      :counts="catalogListCounts(counts)"
      class="px-1"
    />
    <AdminTimeChecks
      :time-checks="timeChecks"
      :given="given"
      :paging="paging"
      :pending="pending"
      @check="check"
      @update:page="showPage"
      @update:size="showSize"
    />
  </div>
</template>
