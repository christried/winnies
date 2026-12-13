import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { Review, TimeCheckResult } from "../../shared/constants";
import type { AdminGame, AdminTimeCheck, GameFilter } from "../../shared/utils/admin-catalog";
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

// The admin panel's Catalog (spec #654, #702, #703, #705): the nav with the count of what waits, the switch between the
// Catalog's lists, and the lists of Games and of Time checks as the page hands them what the admin API answered. Small
// harnesses play the page: they take a Review or a Time check at once, and filter the Games they were given by the
// Review and the search. The hand-off has no admin panel: it is built from the kit in the Workspace's look
// (`docs/design-deviations.md`). Every name here is made up.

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
    genres: ["action", "rpg", "soulslike"],
  },
  {
    id: "00000000-0000-4000-8000-0000000000c2",
    name: "Counter-Strike 2",
    review: "approved",
    ownerCount: 12,
    challengeCount: 30,
    unreviewedWinConditionCount: 0,
    genres: ["shooter"],
  },
  {
    id: "00000000-0000-4000-8000-0000000000c3",
    name: "load the washing machine",
    review: "rejected",
    ownerCount: 1,
    challengeCount: 2,
    unreviewedWinConditionCount: 0,
    genres: [],
  },
  {
    id: "00000000-0000-4000-8000-0000000000c4",
    name: "Hollow Knight",
    review: "unreviewed",
    ownerCount: 1,
    challengeCount: 1,
    unreviewedWinConditionCount: 1,
    genres: [],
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

const TIME_CHECKS: AdminTimeCheck[] = [
  {
    id: "00000000-0000-4000-8000-0000000000e1",
    game: "Elden Ring",
    spec: "hitless",
    gameName: "Elden Ring",
    winConditionName: "Hitless",
    winConditionId: "00000000-0000-4000-8000-0000000000d1",
    seconds: 5400,
    count: 0,
    target: 0,
    winnieId: "00000000-0000-4000-8000-0000000000f1",
    countedTimeCount: 2,
    expectedSeconds: 4980,
  },
  {
    id: "00000000-0000-4000-8000-0000000000e2",
    game: "elden ring",
    spec: "Hitless",
    gameName: "Elden Ring",
    winConditionName: "Hitless",
    winConditionId: "00000000-0000-4000-8000-0000000000d1",
    seconds: 3,
    count: 0,
    target: 0,
    winnieId: "00000000-0000-4000-8000-0000000000f2",
    countedTimeCount: 2,
    expectedSeconds: 4980,
  },
  {
    id: "00000000-0000-4000-8000-0000000000e3",
    game: "Elden Rign",
    spec: "",
    gameName: "Elden Ring",
    winConditionName: "",
    winConditionId: "00000000-0000-4000-8000-0000000000d2",
    seconds: 172_800,
    count: 12,
    target: 10,
    winnieId: "00000000-0000-4000-8000-0000000000f3",
    countedTimeCount: 0,
    expectedSeconds: null,
  },
  {
    id: "00000000-0000-4000-8000-0000000000e4",
    game: "Celeste",
    spec: "Golden strawberry",
    gameName: "Celeste",
    winConditionName: "Golden Strawberry",
    winConditionId: "00000000-0000-4000-8000-0000000000d3",
    seconds: 2700,
    count: 1,
    target: 1,
    winnieId: "00000000-0000-4000-8000-0000000000f4",
    countedTimeCount: 0,
    expectedSeconds: null,
  },
];

const LONG_TIME_CHECKS: AdminTimeCheck[] = [
  {
    ...TIME_CHECKS[0]!,
    game: "A game with a name so long that somebody must have typed the whole subtitle and the edition too",
    spec: "y".repeat(80),
    gameName: "x".repeat(80),
    winConditionName: "z".repeat(80),
  },
];

const TimeChecksHarness = defineComponent({
  name: "AdminTimeChecksHarness",
  props: {
    timeChecks: { type: Array as () => AdminTimeCheck[], required: true },
    more: { type: Boolean, default: false },
  },
  setup(props) {
    const timeChecks = ref(props.timeChecks.map(timeCheck => ({ ...timeCheck })));
    const given = ref<Record<string, TimeCheckResult>>({});
    const moreAsked = ref(0);

    // As the server: Counts adds the time to its Win Condition's counted times, the first one its Expected time
    function check(timeCheck: AdminTimeCheck, result: TimeCheckResult) {
      given.value = { ...given.value, [timeCheck.id]: result };
      if (result === "counts") {
        timeCheck = timeChecks.value.find(one => one.id === timeCheck.id)!;
        timeChecks.value = timeChecks.value.map(one => one.winConditionId === timeCheck.winConditionId
          ? { ...one, countedTimeCount: one.countedTimeCount + 1, expectedSeconds: one.expectedSeconds ?? timeCheck.seconds }
          : one);
      }
    }

    return () => h(AdminTimeChecks, {
      "timeChecks": timeChecks.value,
      "given": given.value,
      "more": props.more,
      "onCheck": check,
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
      counts: { catalog: 27 },
    }),
    h("main", { style: "display:flex;flex-direction:column;gap:16px" }, [
      h(AdminCatalogTabs, {
        current: list.type === TimeChecksHarness
          ? "time-checks"
          : "games",
        counts: { "games": 23, "time-checks": 4 },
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
        count: 27,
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
      name: t("admin.nav.waiting", {
        label: t("admin.catalog.timeChecks"),
        count: 4,
      }),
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
    // Each Game's Genres by name, in the list's order (#711), and the words for none.
    const genresOf = (row: HTMLElement) => [
      ...row.querySelectorAll("[data-admin-genres] li"),
    ].map(one => one.textContent?.trim());
    expect(genresOf(rows[0]!)).toEqual([
      t("common.genres.action"),
      t("common.genres.rpg"),
      t("common.genres.soulslike"),
    ]);
    expect(genresOf(rows[1]!)).toEqual([
      t("common.genres.shooter"),
    ]);
    expect(rows[2]!.querySelector("[data-admin-genres][data-none]")).toHaveTextContent(t("admin.catalog.gameList.noGenres"));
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

/**
 * A Time check's cells as the list shows them, each line of a cell after the other.
 * @param row the Time check's row
 * @returns the texts of its first six cells
 */
function lines(row: HTMLElement) {
  return [
    ...row.querySelectorAll("th, td"),
  ].slice(0, 6).map(cell => [...cell.childNodes].map(node => node.textContent?.trim()).filter(Boolean).join(" · "));
}

// The Time checks (#705): what each Owner typed and the Catalog's names, the time, the Counter, the Win Condition's
// Expected time and counted times, a link to the Winnie, and Counts and Doesn't count.
export const TimeChecks: Story = {
  render: () => () => page(h(TimeChecksHarness, { timeChecks: TIME_CHECKS, more: true })),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", {
      level: 1,
      name: t("admin.catalog.timeCheckList.heading"),
    })).toBeVisible();
    expect(within(canvas.getByRole("navigation", {
      name: t("admin.catalog.lists"),
    })).getByRole("link", {
      name: t("admin.nav.waiting", {
        label: t("admin.catalog.timeChecks"),
        count: 4,
      }),
    })).toHaveAttribute("aria-current", "page");

    const rows = rowsOf(canvasElement);
    expect(rows.map(lines)).toEqual([
      [
        "Elden Ring · hitless",
        "Elden Ring · Hitless",
        "1:30:00",
        t("admin.catalog.timeCheckList.noCounter"),
        "1:23:00",
        "2",
      ],
      [
        "elden ring · Hitless",
        "Elden Ring · Hitless",
        "0:00:03",
        t("admin.catalog.timeCheckList.noCounter"),
        "1:23:00",
        "2",
      ],
      [
        `Elden Rign · ${t("admin.catalog.timeCheckList.noWinCondition")}`,
        `Elden Ring · ${t("admin.catalog.timeCheckList.noWinCondition")}`,
        "48:00:00",
        t("admin.catalog.timeCheckList.counter", { count: 12, target: 10 }),
        t("admin.catalog.timeCheckList.noExpectedTime"),
        "0",
      ],
      [
        "Celeste · Golden strawberry",
        "Celeste · Golden Strawberry",
        "0:45:00",
        t("admin.catalog.timeCheckList.counter", { count: 1, target: 1 }),
        t("admin.catalog.timeCheckList.noExpectedTime"),
        "0",
      ],
    ]);

    // Each row opens its Winnie in the panel, and its buttons are named with what its Owner typed.
    const named = {
      game: "Elden Rign",
      winCondition: t("admin.catalog.timeCheckList.noWinCondition"),
    };
    expect(canvas.getByRole("link", {
      name: t("admin.catalog.timeCheckList.openWinnieLabel", named),
    })).toHaveAttribute("href", `/admin/winnies/${TIME_CHECKS[2]!.winnieId}`);

    // A check given shows in its row, the buttons gone; Counts makes the first Expected time of its Win Condition.
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.timeCheckList.countsLabel", named),
    }));
    expect(within(rows[2]!).getByRole("status")).toHaveTextContent(t("admin.catalog.timeCheckList.counts"));
    expect(within(rows[2]!).queryAllByRole("button")).toEqual([]);
    expect(lines(rowsOf(canvasElement)[2]!).slice(4)).toEqual(["48:00:00", "1"]);
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.timeCheckList.doesntCountLabel", { game: "elden ring", winCondition: "Hitless" }),
    }));
    expect(within(rows[1]!).getByRole("status")).toHaveTextContent(t("admin.catalog.timeCheckList.doesntCount"));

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

export const TimeChecksLongNames: Story = {
  render: () => () => page(h(TimeChecksHarness, { timeChecks: LONG_TIME_CHECKS })),
  async play({ canvasElement }) {
    expect(rowsOf(canvasElement)).toHaveLength(1);
    expect(within(canvasElement).getByText("x".repeat(80))).toBeVisible();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

// Below 1280px (spec #654) the table scrolls inside its card.
export const TimeChecksLongNamesNarrow: Story = {
  render: () => () => page(h(TimeChecksHarness, { timeChecks: LONG_TIME_CHECKS }), "640px"),
  async play({ canvasElement }) {
    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const TimeChecksEmpty: Story = {
  render: () => () => page(h(TimeChecksHarness, { timeChecks: [], more: true })),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.getByText(t("admin.catalog.timeCheckList.empty"))).toBeVisible();
    expect(canvas.queryByRole("table")).toBeNull();
    expect(canvas.queryByRole("button", {
      name: t("admin.catalog.showMore"),
    })).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  },
};
