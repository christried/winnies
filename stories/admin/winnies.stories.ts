import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { AdminWinnie } from "../../shared/utils/admin-winnie";
import { expect, within } from "storybook/test";
import { h } from "vue";
import AdminWinnies from "../../app/components/admin/admin-winnies.vue";
import { finish, parkPointer, settled } from "../support/component-checks";
import { inLanguage, t } from "../support/words";

// The admin panel's list of Winnies (#584, spec #566 story 34), as the page hands it what the admin API answered. The
// hand-off has no admin panel: it is built from the kit in the Workspace's look (`docs/design-deviations.md`). Every
// name here is made up.

const meta = {
  title: "Admin/Winnies",
  tags: ["frame:workspace"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const WINNIES: AdminWinnie[] = [
  {
    id: "00000000-0000-4000-8000-0000000000a1",
    name: "Kitty vs. the world",
    createdAt: "2026-12-06T18:30:00.000Z",
    owner: { id: "00000000-0000-4000-8000-000000000001", name: "kittyspeedruns" },
    challengeCount: 7,
    state: "running",
  },
  {
    id: "00000000-0000-4000-8000-0000000000a2",
    name: "Sunday backlog",
    createdAt: "2026-11-30T09:00:00.000Z",
    owner: { id: "00000000-0000-4000-8000-000000000002", name: "moth" },
    challengeCount: 3,
    state: "paused",
  },
  {
    id: "00000000-0000-4000-8000-0000000000a3",
    name: "Souls marathon",
    createdAt: "2026-11-02T21:45:00.000Z",
    owner: { id: "00000000-0000-4000-8000-000000000001", name: "kittyspeedruns" },
    challengeCount: 50,
    state: "complete",
  },
  {
    id: "00000000-0000-4000-8000-0000000000a4",
    name: "Untitled",
    createdAt: "2026-10-17T00:10:00.000Z",
    owner: { id: "00000000-0000-4000-8000-000000000003", name: "pip" },
    challengeCount: 0,
    state: "not-started",
  },
];

// The longest a Winnie's name can be, once with blanks and once as one word, and an Owner's name that has no end.
const LONG: AdminWinnie[] = [
  {
    ...WINNIES[0]!,
    name: "The very long name of a Winnie that somebody typed until the field said stop and then some more",
    owner: { id: WINNIES[0]!.owner.id, name: "an-owner-with-a-name-that-goes-on-and-on-and-on-and-on-and-on-and-on" },
  },
  {
    ...WINNIES[1]!,
    name: "W".repeat(100),
    owner: {
      id: WINNIES[1]!.owner.id,
      name: "o".repeat(80),
    },
  },
  WINNIES[2]!,
];

/**
 * The list as the admin layout shows it: inside the page's `main`, at a width.
 *
 * @param winnies what the admin API answered
 * @param width the page's width
 * @returns the page
 */
function page(winnies: AdminWinnie[], width = "1240px") {
  return h("main", { style: `box-sizing:border-box;width:100%;max-width:${width};padding:16px` }, [
    h(AdminWinnies, { winnies }),
  ]);
}

const rowsOf = (canvasElement: HTMLElement) => within(canvasElement).getAllByRole("row").slice(1);

/**
 * Expects nothing to stick out of the card sideways: the page does not scroll, and the card holds its table.
 *
 * @param canvasElement the story's canvas
 */
async function expectInsideTheLayout(canvasElement: HTMLElement) {
  await document.fonts.ready;
  await settled();
  const root = document.documentElement;
  expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
  const card = canvasElement.querySelector("section")!.getBoundingClientRect();
  for (const cell of canvasElement.querySelectorAll("th, td")) {
    const box = cell.getBoundingClientRect();
    // A cell may be scrolled out of sight inside the table's own scroll container, never drawn over the card's edge.
    const scroller = cell.closest("[data-admin-scroll]")!.getBoundingClientRect();
    expect(scroller.left).toBeGreaterThanOrEqual(card.left);
    expect(scroller.right).toBeLessThanOrEqual(card.right);
    expect(box.height).toBeGreaterThan(0);
  }
}

export const Default: Story = {
  render: () => () => page(WINNIES),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", {
      level: 1,
      name: t("admin.winnies.heading"),
    })).toBeVisible();
    expect(canvas.getAllByRole("columnheader").map(th => th.textContent?.trim())).toEqual([
      t("admin.winnies.columns.name"),
      t("admin.winnies.columns.owner"),
      t("admin.winnies.columns.created"),
      t("admin.winnies.columns.challenges"),
      t("admin.winnies.columns.state"),
    ]);

    // Each Winnie with its Owner, created date, number of Challenges and Winnie state, in the order given.
    const rows = rowsOf(canvasElement);
    expect(rows).toHaveLength(4);
    const cells = (row: HTMLElement) => [
      ...row.querySelectorAll("th, td"),
    ].map(cell => cell.textContent?.trim());
    expect(cells(rows[0]!)).toEqual([
      "Kitty vs. the world",
      "kittyspeedruns",
      inLanguage({ en: "06/12/26", de: "06.12.26" }),
      "7",
      t("admin.winnies.state.running"),
    ]);
    expect(cells(rows[1]!).at(-1)).toBe(t("admin.winnies.state.paused"));
    expect(cells(rows[2]!).slice(-2)).toEqual([
      "50",
      t("admin.winnies.state.complete"),
    ]);
    expect(cells(rows[3]!).slice(-2)).toEqual([
      "0",
      t("admin.winnies.state.notStarted"),
    ]);
    expect(within(rows[0]!).getByRole("rowheader", { name: "Kitty vs. the world" })).toBeVisible();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const LongNames: Story = {
  render: () => () => page(LONG),
  async play({ canvasElement }) {
    expect(rowsOf(canvasElement)).toHaveLength(3);
    // The whole name is there, wrapped, not cut.
    expect(within(canvasElement).getByRole("rowheader", {
      name: "W".repeat(100),
    })).toBeVisible();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

// 1280px is the width the panel has to be usable at (spec #566, story 51); below it the table scrolls inside its card.
export const LongNamesNarrow: Story = {
  render: () => () => page(LONG, "640px"),
  async play({ canvasElement }) {
    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Empty: Story = {
  render: () => () => page([]),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", {
      level: 1,
      name: t("admin.winnies.heading"),
    })).toBeVisible();
    expect(canvas.getByText(t("admin.winnies.empty"))).toBeVisible();
    expect(canvas.queryByRole("table")).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  },
};
