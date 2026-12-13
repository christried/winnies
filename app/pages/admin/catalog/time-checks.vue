<script setup lang="ts">
import type { TimeCheckResult } from "#shared/constants";
import type { AdminTimeCheck, AdminTimeCheckGiven } from "#shared/utils/admin-catalog";

// The Catalog's list of Time checks (spec #654 stories 44 to 56, #705): every Won Challenge that waits, a part at a
// time, and the check an Admin gives each with one click, for the time and Win Condition the row shows. Hidden as the
// rest of the panel: the middleware for everyone but an Admin, the API's own guard, and a refused read is the 404 page
// here too.
definePageMeta({
  layout: "admin",
  middleware: "admin",
});

const { rows: timeChecks, more, loadingMore, error, showMore, update, refresh } = await useAdminParts<AdminTimeCheck>(
  "/api/admin/catalog/time-checks",
  {},
);
if (error.value)
  throw createError(adminPageFailure(error.value.statusCode));

const { data: counts } = useAdminCatalogCounts();

/** The checks given since the list was read: their rows show the result. */
const given = ref<Record<string, TimeCheckResult>>({});
/** The Challenges whose check is being given. */
const pending = ref<string[]>([]);

/**
 * Gives a Time check, and shows it in its row once the server has; the rows of its Win Condition show what its counted
 * times make now. A Challenge that changed meanwhile is refused: a toast says so and the list is read again. Any other
 * refusal is a toast, and the row stays as it was.
 * @param timeCheck the row's Time check, with the time and Win Condition the Admin saw
 * @param result Counts or Doesn't count
 */
async function check(timeCheck: AdminTimeCheck, result: TimeCheckResult) {
  if (pending.value.includes(timeCheck.id))
    return;
  pending.value = [...pending.value, timeCheck.id];
  try {
    const answer = await $fetch<AdminTimeCheckGiven>(`/api/admin/catalog/time-checks/${timeCheck.id}`, {
      method: "PATCH",
      body: { result, seconds: timeCheck.seconds, winConditionId: timeCheck.winConditionId },
    });
    given.value = { ...given.value, [answer.id]: answer.result };
    const { id: winConditionId, ...times } = answer.winCondition;
    for (const row of timeChecks.value.filter(row => row.winConditionId === winConditionId))
      update(row.id, times);
    await refreshAdminCatalogCounts();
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
      :more="more"
      :loading-more="loadingMore"
      :pending="pending"
      @check="check"
      @more="showMore"
    />
  </div>
</template>
