import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { Review } from "../../shared/constants";
import type { AdminGame, GameFilter } from "../../shared/utils/admin-catalog";
import { expect, userEvent, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import AdminCatalogTabs from "../../app/components/admin/admin-catalog-tabs.vue";
import AdminGames from "../../app/components/admin/admin-games.vue";
import AdminNav from "../../app/components/admin/admin-nav.vue";
import AdminTimeChecks from "../../app/components/admin/admin-time-checks.vue";
import { ADMIN_PAGE_WIDTH } from "../support/admin-page";
import { expectInsideTheLayout } from "../support/admin-table";
import { finish, parkPointer } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { t } from "../support/words";

// The admin panel's Catalog (spec #654, #702, #703): the nav with the count of what waits, the switch between the Catalog's
// lists, and the list of Games as the page hands it what the admin API answered. A small harness plays the page: it
// takes a Review at once, and filters the Games it was given by the Review and the search. The hand-off has no admin
// panel: it is built from the kit in the Workspace's look (`docs/design-deviations.md`). Every name here is made up.

const meta = {
  title: "Admin/Catalog",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const GAMES: AdminGame[] = [
  {
    id: "00000000-0000-4000-8000-0000000000c1",
    name: "Elden Ring",
    review: "unreviewed",
    ownerCount: 41,
    challengeCount: 118,
    unreviewedWinConditionCount: 4,
  },
  {
    id: "00000000-0000-4000-8000-0000000000c2",
    name: "Counter-Strike 2",
    review: "approved",
    ownerCount: 12,
    challengeCount: 30,
    unreviewedWinConditionCount: 0,
  },
  {
    id: "00000000-0000-4000-8000-0000000000c3",
    name: "load the washing machine",
    review: "rejected",
    ownerCount: 1,
    challengeCount: 2,
    unreviewedWinConditionCount: 0,
  },
  {
    id: "00000000-0000-4000-8000-0000000000c4",
    name: "Hollow Knight",
    review: "unreviewed",
    ownerCount: 1,
    challengeCount: 1,
    unreviewedWinConditionCount: 1,
  },
];

const LONG: AdminGame[] = [
  {
    ...GAMES[0]!,
    name: "A game with a name so long that somebody must have typed the whole subtitle and the edition too",
  },
  {
    ...GAMES[3]!,
    name: "x".repeat(80),
  },
];

const Harness = defineComponent({
  name: "AdminGamesHarness",
  props: {
    games: { type: Array as () => AdminGame[], required: true },
    filter: { type: String as () => GameFilter, required: true },
    more: { type: Boolean, default: false },
  },
  setup(props) {
    const games = ref(props.games.map(game => ({ ...game })));
    const filter = ref<GameFilter>(props.filter);
    const search = ref("");
    const moreAsked = ref(0);

    function shown() {
      return games.value.filter(game => (filter.value === "all" || game.review === filter.value)
        && game.name.toLowerCase().includes(search.value.trim().toLowerCase()));
    }

    function setReview(game: AdminGame, review: Review) {
      games.value = games.value.map(one => one.id === game.id
        ? { ...one, review }
        : one);
    }

    return () => h(AdminGames, {
      "games": shown(),
      "filter": filter.value,
      "search": search.value,
      "more": props.more,
      "onUpdate:filter": (value: GameFilter) => filter.value = value,
      "onUpdate:search": (value: string) => search.value = value,
      "onReview": setReview,
      "onMore": () => moreAsked.value++,
      "data-more-asked": moreAsked.value,
    });
  },
});

/**
 * The Catalog page as the admin layout shows it: the panel's nav over the Catalog's switch and its list, at a width.
 *
 * @param list the list shown
 * @param width the page's width
 * @returns the page
 */
function page(list: ReturnType<typeof h>, width = ADMIN_PAGE_WIDTH) {
  return h("div", { style: `box-sizing:border-box;width:100%;max-width:${width};padding:16px;display:flex;flex-direction:column;gap:8px` }, [
    h(AdminNav, {
      current: "catalog",
      counts: { catalog: 23 },
    }),
    h("main", { style: "display:flex;flex-direction:column;gap:16px" }, [
      h(AdminCatalogTabs, {
        current: list.type === AdminTimeChecks
          ? "time-checks"
          : "games",
        counts: { "games": 23, "time-checks": 0 },
      }),
      list,
    ]),
  ]);
}

const rowsOf = (canvasElement: HTMLElement) => within(canvasElement).queryAllByRole("row").slice(1);
const namesOf = (canvasElement: HTMLElement) => rowsOf(canvasElement).map(row => row.querySelector("th")?.textContent?.trim());

export const Default: Story = {
  render: () => () => page(h(Harness, { games: GAMES, filter: "all", more: true })),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", {
      level: 1,
      name: t("admin.catalog.gameList.heading"),
    })).toBeVisible();

    // The nav leads to the Catalog and says, as text, how much waits there.
    const nav = canvas.getByRole("navigation", {
      name: t("admin.nav.label"),
    });
    const catalog = within(nav).getByRole("link", {
      name: t("admin.nav.waiting", {
        label: t("admin.nav.catalog"),
        count: 23,
      }),
    });
    expect(catalog).toHaveAttribute("href", "/admin/catalog");
    expect(catalog).toHaveAttribute("aria-current", "page");

    // The Catalog's lists, switched like the nav, the Games with their count.
    const lists = canvas.getByRole("navigation", {
      name: t("admin.catalog.lists"),
    });
    expect(within(lists).getByRole("link", {
      name: t("admin.nav.waiting", {
        label: t("admin.catalog.games"),
        count: 23,
      }),
    })).toHaveAttribute("aria-current", "page");
    expect(within(lists).getByRole("link", {
      name: t("admin.catalog.timeChecks"),
    })).toHaveAttribute("href", "/admin/catalog/time-checks");

    // Each Game with its Review, Owners and Challenges, in the order given.
    const rows = rowsOf(canvasElement);
    expect(rows).toHaveLength(4);
    const texts = (row: HTMLElement) => [
      ...row.querySelectorAll("th, td"),
    ].slice(0, 5).map(cell => cell.textContent?.trim());
    expect(texts(rows[0]!)).toEqual([
      "Elden Ring",
      t("admin.catalog.review.unreviewed"),
      "41",
      "118",
      "4",
    ]);
    expect(texts(rows[1]!)).toEqual([
      "Counter-Strike 2",
      t("admin.catalog.review.approved"),
      "12",
      "30",
      "0",
    ]);
    // A Game's name opens its page (#703).
    expect(within(rows[0]!).getByRole("link", { name: "Elden Ring" })).toHaveAttribute("href", `/admin/catalog/games/${GAMES[0]!.id}`);

    // Approve and Reject are named with the Game; the one the Game has already waits.
    expect(canvas.getByRole("button", {
      name: t("admin.catalog.gameList.approveLabel", { name: "Counter-Strike 2" }),
    })).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.gameList.approveLabel", { name: "Elden Ring" }),
    }));
    expect(texts(rowsOf(canvasElement)[0]!)[1]).toBe(t("admin.catalog.review.approved"));
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.gameList.rejectLabel", { name: "Hollow Knight" }),
    }));
    expect(texts(rowsOf(canvasElement)[3]!)[1]).toBe(t("admin.catalog.review.rejected"));

    // More follow: Show more asks the page for them.
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.showMore"),
    }));
    expect(canvasElement.querySelector("[data-more-asked]")).toHaveAttribute("data-more-asked", "1");

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Filtered: Story = {
  render: () => () => page(h(Harness, { games: GAMES, filter: "unreviewed" })),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    // Unreviewed at first, as the page opens.
    const filter = canvas.getByRole("radiogroup", {
      name: t("admin.catalog.gameList.filter"),
    });
    expect(within(filter).getByRole("radio", {
      name: t("admin.catalog.review.unreviewed"),
    })).toHaveAttribute("aria-checked", "true");
    expect(namesOf(canvasElement)).toEqual(["Elden Ring", "Hollow Knight"]);

    await userEvent.click(within(filter).getByRole("radio", {
      name: t("admin.catalog.review.rejected"),
    }));
    expect(namesOf(canvasElement)).toEqual(["load the washing machine"]);

    await userEvent.click(within(filter).getByRole("radio", {
      name: t("admin.catalog.review.all"),
    }));
    await userEvent.type(canvas.getByRole("searchbox", {
      name: t("admin.catalog.gameList.search"),
    }), "ring");
    expect(namesOf(canvasElement)).toEqual(["Elden Ring"]);
    // No more follow: no Show more.
    expect(canvas.queryByRole("button", {
      name: t("admin.catalog.showMore"),
    })).toBeNull();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const LongNames: Story = {
  render: () => () => page(h(Harness, { games: LONG, filter: "all" })),
  async play({ canvasElement }) {
    expect(rowsOf(canvasElement)).toHaveLength(2);
    expect(within(canvasElement).getByText("x".repeat(80))).toBeVisible();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

// Below 1280px (spec #654) the table scrolls inside its card.
export const LongNamesNarrow: Story = {
  render: () => () => page(h(Harness, { games: LONG, filter: "all" }), "640px"),
  async play({ canvasElement }) {
    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Empty: Story = {
  render: () => () => page(h(Harness, { games: [], filter: "unreviewed", more: true })),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.getByText(t("admin.catalog.gameList.empty"))).toBeVisible();
    expect(canvas.queryByRole("table")).toBeNull();
    expect(canvas.queryByRole("button", {
      name: t("admin.catalog.showMore"),
    })).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  },
};

// The Time checks' place, empty until its own ticket (#705).
export const TimeChecks: Story = {
  render: () => () => page(h(AdminTimeChecks)),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", {
      level: 1,
      name: t("admin.catalog.timeCheckList.heading"),
    })).toBeVisible();
    expect(within(canvas.getByRole("navigation", {
      name: t("admin.catalog.lists"),
    })).getByRole("link", {
      name: t("admin.catalog.timeChecks"),
    })).toHaveAttribute("aria-current", "page");
    expect(canvas.getByText(t("admin.catalog.timeCheckList.empty"))).toBeVisible();

    await parkPointer();
    await finish(canvasElement);
  },
};
