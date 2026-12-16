<script setup lang="ts">
import type { Role } from "#shared/constants";
import type { AdminOwner } from "#shared/utils/admin-owner";
import { readQueryText, SEARCH_KEY } from "~/utils/admin-list-view";

// The admin panel's Owners (#586, spec #566 stories 44 to 49): every Owner, a page at a time (#832), searched by Display
// name or email on the server and in the address (#833), the role switch and the delete with its confirm, after which
// the page is read again. Hidden as the door is (`index.vue`): the middleware for everyone but an Admin, the API's own
// guard, and a refused read is the 404 page here too.
definePageMeta({
  layout: "admin",
  middleware: "admin",
});

const route = useRoute();
const searched = computed(() => readQueryText(route.query[SEARCH_KEY]) ?? "");
const { rows: owners, paging, error, showPage, showSize, showView, update, refresh } = await useAdminPages<AdminOwner>(
  "/api/admin/owners",
  () => ({ text: searched.value }),
);

// The search as typed, into the address once the typing pauses
const { search } = useAdminSearch(showView);
if (error.value)
  throw createError(adminPageFailure(error.value.statusCode));

const { t } = useI18n();
const user = useCurrentUser();
const adminId = computed(() => user.value?.id ?? "");

/** The Owners whose role is being written. */
const pending = ref<string[]>([]);

/**
 * Writes an Owner's role, and shows it once the server has. A refusal is a toast, and the switch stays as it was.
 * @param owner whose role it is
 * @param role the role they get
 */
async function setRole(owner: AdminOwner, role: Role) {
  if (pending.value.includes(owner.id))
    return;
  pending.value = [...pending.value, owner.id];
  try {
    const updated = await $fetch<Pick<AdminOwner, "id" | "role">>(`/api/admin/owners/${owner.id}`, {
      method: "PATCH",
      body: { role },
    });
    update(updated.id, { role: updated.role });
  }
  catch (failure) {
    toastApiError(failure);
  }
  finally {
    pending.value = pending.value.filter(id => id !== owner.id);
  }
}

const modal = useTemplateRef("modal");
// The Owner the confirm asks about; kept while the confirm plays its leave after the delete.
const deleting = ref<AdminOwner | null>(null);
const busy = ref(false);
const failed = ref(false);

/**
 * Opens the confirm that names the Owner and how many Winnies go with them.
 * @param owner the Owner the delete button was pressed for
 */
function askDelete(owner: AdminOwner) {
  deleting.value = owner;
  failed.value = false;
  modal.value?.open();
}

/** Deletes the Owner the confirm names. A failure removes nothing and offers Try again. */
async function confirmDelete() {
  const owner = deleting.value;
  if (!owner || busy.value)
    return;

  busy.value = true;
  failed.value = false;
  try {
    await $fetch(`/api/admin/owners/${owner.id}`, { method: "DELETE" });
  }
  catch {
    failed.value = true;
    return;
  }
  finally {
    busy.value = false;
  }
  owners.value = owners.value.filter(one => one.id !== owner.id);
  modal.value?.close();
  await refresh();
  useToast().success(t("admin.deleteOwner.deleted", { name: owner.name }));
}
</script>

<template>
  <div>
    <AdminOwners
      v-model:search="search"
      :owners="owners"
      :paging="paging"
      :admin-id="adminId"
      :pending="pending"
      @role="setRole"
      @delete="askDelete"
      @update:page="showPage"
      @update:size="showSize"
    />
    <AdminDeleteOwnerModal
      ref="modal"
      :name="deleting?.name ?? ''"
      :winnie-count="deleting?.winnieCount ?? 0"
      :pending="busy"
      :failed="failed"
      @confirm="confirmDelete"
    />
  </div>
</template>
