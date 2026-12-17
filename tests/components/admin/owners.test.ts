import type { Role } from "../../../shared/constants";
import type { AdminOwner } from "../../../shared/utils/admin-owner";
import { within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import AdminNav from "../../../app/components/admin/admin-nav.vue";
import AdminOwners from "../../../app/components/admin/admin-owners.vue";
import { ADMIN_PAGE_WIDTH, adminPage } from "../support/admin-page";
import { expectHighlightedName, expectInsideTheLayout } from "../support/admin-table";
import { finish, parkPointer } from "../support/component-checks";
import { mount } from "../support/mount";
import { inLanguage, t } from "../support/words";

// The admin panel's list of Owners (#586, spec #566 stories 44 to 48) under the panel's nav, as the page hands it what
// the admin API answered. A small harness plays the page: it takes the role the switch asks for at once. The hand-off
// has no admin panel: it is built from the kit in the Workspace's look (`docs/design-deviations.md`). Every name and
// email here is made up.

const ADMIN_ID = "00000000-0000-4000-8000-000000000001";

const OWNERS: AdminOwner[] = [
  {
    id: "00000000-0000-4000-8000-000000000002",
    name: "kittyspeedruns",
    email: "kitty@example.com",
    createdAt: "2026-12-06T18:30:00.000Z",
    winnieCount: 7,
    role: "user",
  },
  {
    id: ADMIN_ID,
    name: "The Admin",
    email: "admin@example.com",
    createdAt: "2026-11-30T09:00:00.000Z",
    winnieCount: 2,
    role: "admin",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    name: "moth",
    email: "moth@example.com",
    createdAt: "2026-10-17T00:10:00.000Z",
    winnieCount: 0,
    role: "admin",
  },
];

// The longest names and emails, once with blanks and once as one word.
const LONG: AdminOwner[] = [
  {
    ...OWNERS[0]!,
    name: "an-owner-with-a-name-that-goes-on-and-on-and-on-and-on-and-on-and-on",
    email: `${"a-very-long-local-part-".repeat(3)}of-an-email@a-very-long-domain-name-that-keeps-going.example.com`,
  },
  {
    ...OWNERS[2]!,
    name: "A display name with many words that somebody chose on Discord and kept",
    email: `${"m".repeat(64)}@example.com`,
  },
  OWNERS[1]!,
];

const Harness = defineComponent({
  name: "AdminOwnersHarness",
  props: {
    owners: { type: Array as () => AdminOwner[], required: true },
  },
  setup(props) {
    const owners = ref(props.owners.map(owner => ({ ...owner })));
    const deleteAsked = ref<string[]>([]);

    function setRole(owner: AdminOwner, role: Role) {
      owners.value = owners.value.map(one => one.id === owner.id
        ? { ...one, role }
        : one);
    }

    return () => h("div", {}, [
      h(AdminOwners, {
        "owners": owners.value,
        "adminId": ADMIN_ID,
        "onRole": setRole,
        "onDelete": (owner: AdminOwner) => {
          deleteAsked.value = [...deleteAsked.value, owner.name];
        },
        "data-delete-asked": deleteAsked.value.join(","),
      }),
    ]);
  },
});

/**
 * The list as the admin layout shows it: the panel's nav over it, inside the page's `main`, at a width.
 *
 * @param owners what the admin API answered
 * @param width the page's width
 * @returns the page
 */
function page(owners: AdminOwner[], width = ADMIN_PAGE_WIDTH) {
  return h("div", { style: `box-sizing:border-box;width:100%;max-width:${width};padding:16px;display:flex;flex-direction:column;gap:8px` }, [
    h(AdminNav, { current: "owners" }),
    h("main", {}, [
      h(Harness, { owners }),
    ]),
  ]);
}

const rowsOf = (canvasElement: HTMLElement) => within(canvasElement).getAllByRole("row").slice(1);

describe("Admin/Owners", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  it("default", async () => {
    const canvasElement = await mount(() => page(OWNERS), { motion: {} });

    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", {
      level: 1,
      name: t("admin.owners.heading"),
    })).toBeVisible();

    // The nav leads to both pages and marks this one.
    const nav = canvas.getByRole("navigation", {
      name: t("admin.nav.label"),
    });
    expect(within(nav).getByRole("link", {
      name: t("admin.nav.winnies"),
    })).toHaveAttribute("href", "/admin");
    const current = within(nav).getByRole("link", {
      name: t("admin.nav.owners"),
    });
    expect(current).toHaveAttribute("href", "/admin/owners");
    expect(current).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", {
      name: t("admin.nav.winnies"),
    })).not.toHaveAttribute("aria-current");

    // Each Owner with their email, join date, number of Winnies and role, in the order given.
    const rows = rowsOf(canvasElement);
    expect(rows).toHaveLength(3);
    const texts = (row: HTMLElement) => [
      ...row.querySelectorAll("th, td"),
    ].slice(0, 4).map(cell => cell.textContent?.trim());
    expect(texts(rows[0]!)).toEqual([
      "kittyspeedruns",
      "kitty@example.com",
      inLanguage({ en: "06/12/26", de: "06.12.26" }),
      "7",
    ]);
    const kittyAdmin = canvas.getByRole("switch", {
      name: t("admin.owners.adminLabel", { name: "kittyspeedruns" }),
    });
    expect(kittyAdmin).toHaveAttribute("aria-checked", "false");
    expect(canvas.getByRole("switch", {
      name: t("admin.owners.adminLabel", { name: "moth" }),
    })).toHaveAttribute("aria-checked", "true");

    // The Admin's own row says so, and offers neither the switch nor the delete.
    expect(texts(rows[1]!)[0]).toBe(`The Admin (${t("admin.owners.you")})`);
    // The name stands out in the Look's accent ink and display font (spec #808 story 38, #834)
    for (const row of rows)
      expectHighlightedName(row.querySelector("[data-admin-owner-name]")!);
    const ownSwitch = within(rows[1]!).getByRole("switch");
    expect(ownSwitch).toHaveAttribute("aria-checked", "true");
    expect(ownSwitch).toBeDisabled();
    expect(within(rows[1]!).getByRole("button", {
      name: t("admin.owners.delete", { name: "The Admin" }),
    })).toBeDisabled();

    // Another Owner's switch asks for the role, and their delete for the confirm.
    await userEvent.click(kittyAdmin);
    expect(kittyAdmin).toHaveAttribute("aria-checked", "true");
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.owners.delete", { name: "moth" }),
    }));
    expect(canvasElement.querySelector("[data-delete-asked]")).toHaveAttribute("data-delete-asked", "moth");

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("long names", async () => {
    const canvasElement = await mount(() => page(LONG), { motion: {} });

    expect(rowsOf(canvasElement)).toHaveLength(3);
    // The whole email is there, wrapped, not cut.
    expect(within(canvasElement).getByText(`${"m".repeat(64)}@example.com`)).toBeVisible();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // Below 1280px (spec #566, story 51) the table scrolls inside its card.
  it("long names narrow", async () => {
    const canvasElement = await mount(() => page(LONG, "640px"), { motion: {} });

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("empty", async () => {
    const canvasElement = await mount(() => page([]), { motion: {} });

    const canvas = within(canvasElement);
    expect(canvas.getByText(t("admin.owners.empty"))).toBeVisible();
    expect(canvas.queryByRole("table")).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  });
});

// Spec #808 story 36 (#833): the search of the Owners' Display names and emails. The page asks the server; here the
// harness keeps the Owners whose name or email holds the search, as the server would.
describe("Admin/Owners searched", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  const Searched = defineComponent({
    name: "AdminOwnersSearchHarness",
    props: {
      owners: { type: Array as () => AdminOwner[], required: true },
    },
    setup(props) {
      const search = ref("");
      const found = (owner: AdminOwner) => `${owner.name} ${owner.email}`.toLowerCase().includes(search.value.trim().toLowerCase());
      return () => h(AdminOwners, {
        "owners": props.owners.filter(found),
        "adminId": ADMIN_ID,
        "search": search.value,
        "onUpdate:search": (text: string) => search.value = text,
      });
    },
  });

  // The panel's width, and a phone's, where the table scrolls inside its card (spec #566, story 51)
  for (const [width, viewport] of [
    [ADMIN_PAGE_WIDTH, "desktop"],
    ["100%", "phone"],
  ] as const) {
    it(`search on ${viewport}`, async () => {
      const canvasElement = await mount(() => adminPage(h(Searched, { owners: OWNERS }), width), { motion: {}, viewport });

      const canvas = within(canvasElement);
      const search = canvas.getByRole("searchbox", {
        name: t("admin.owners.search"),
      });
      await userEvent.type(search, "MOTH@");
      expect(rowsOf(canvasElement).map(row => within(row).getByRole("rowheader").textContent?.trim())).toEqual(["moth"]);
      await expectInsideTheLayout(canvasElement);

      // Nothing found says nothing matches, not that there are no Owners
      await userEvent.type(search, "nobody");
      expect(canvas.getByText(t("admin.owners.noMatch"))).toBeVisible();
      expect(canvas.queryByText(t("admin.owners.empty"))).toBeNull();

      await parkPointer();
      await finish(canvasElement);
    });
  }
});
