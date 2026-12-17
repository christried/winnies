import type { Ref } from "vue";
import type { AdminPagesState } from "../../../app/utils/admin-list-view";
import type { TimeCheckCorrection } from "../../../app/utils/admin-time-check";
import type { Review, TimeCheckResult } from "../../../shared/constants";
import type { AdminGame, AdminTimeCheck, GameFilter } from "../../../shared/utils/admin-catalog";
import type { GenreSortingResult, GenreSortingState } from "../../../shared/utils/genre-sorting";
import { within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import AdminCatalogTabs from "../../../app/components/admin/admin-catalog-tabs.vue";
import AdminGames from "../../../app/components/admin/admin-games.vue";
import AdminGenreSorting from "../../../app/components/admin/admin-genre-sorting.vue";
import AdminNav from "../../../app/components/admin/admin-nav.vue";
import AdminTimeChecks from "../../../app/components/admin/admin-time-checks.vue";
import { secondsPerUnit, unitsOf } from "../../../shared/utils/expected-time";
import { migratedGenreList } from "../../support/genres";
import { ADMIN_PAGE_WIDTH } from "../support/admin-page";
import { expectAnswerColours, expectHighlightedName, expectInsideTheLayout } from "../support/admin-table";
import { finish, parkPointer } from "../support/component-checks";
import { genreName } from "../support/genres";
import { mount } from "../support/mount";
import { expectPhoneWidth } from "../support/phone";
import { t } from "../support/words";

// The admin panel's Catalog (spec #654, #702, #703, #705): the nav with the count of what waits, the switch between the
// Catalog's lists, and the lists of Games and of Time checks as the page hands them what the admin API answered, with their page controls (#832), and Sort
// into Genres above the Games (spec #655, #712). Small harnesses play the page: they take a Review, a Time check or a
// press of Sort into Genres at once, and filter the Games they were given by the Review, or whether they fit no Genre,
// and the search. The hand-off has no admin panel: it is built from the kit in the Workspace's look
// (`docs/design-deviations.md`). Every name here is made up.

const GAMES: AdminGame[] = [
  {
    id: "00000000-0000-4000-8000-0000000000c1",
    name: "Elden Ring",
    review: "unreviewed",
    ownerCount: 41,
    challengeCount: 118,
    unreviewedWinConditionCount: 4,
    genres: ["action", "rpg", "soulslike"],
    fitsNoGenre: false,
  },
  {
    id: "00000000-0000-4000-8000-0000000000c2",
    name: "Counter-Strike 2",
    review: "approved",
    ownerCount: 12,
    challengeCount: 30,
    unreviewedWinConditionCount: 0,
    genres: ["shooter"],
    fitsNoGenre: false,
  },
  {
    id: "00000000-0000-4000-8000-0000000000c3",
    name: "load the washing machine",
    review: "rejected",
    ownerCount: 1,
    challengeCount: 2,
    unreviewedWinConditionCount: 0,
    genres: [],
    fitsNoGenre: false,
  },
  {
    id: "00000000-0000-4000-8000-0000000000c4",
    name: "Hollow Knight",
    review: "unreviewed",
    ownerCount: 1,
    challengeCount: 1,
    unreviewedWinConditionCount: 1,
    genres: [],
    fitsNoGenre: false,
  },
  // Approved, and Winnies found no Genre of the list for it (#712)
  {
    id: "00000000-0000-4000-8000-0000000000c5",
    name: "Desert Bus",
    review: "approved",
    ownerCount: 1,
    challengeCount: 1,
    unreviewedWinConditionCount: 0,
    genres: [],
    fitsNoGenre: true,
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

/**
 * The page's answer to the page controls, as the page and the server give it: another page, or another size from page 1
 * with the pages it makes of the total.
 * @param paging where the harness's list stands
 * @returns the handlers to hand the list
 */
function pagingHandlers(paging: Ref<AdminPagesState | undefined>) {
  return {
    "onUpdate:page": (page: number) => {
      paging.value = { ...paging.value!, page };
    },
    "onUpdate:size": (size: AdminPagesState["size"]) => {
      paging.value = {
        ...paging.value!,
        page: 1,
        size,
        pageCount: Math.max(1, Math.ceil(paging.value!.total / size)),
      };
    },
  };
}

const Harness = defineComponent({
  name: "AdminGamesHarness",
  props: {
    games: { type: Array as () => AdminGame[], required: true },
    filter: { type: String as () => GameFilter, required: true },
    paging: { type: Object as () => AdminPagesState, default: undefined },
  },
  setup(props) {
    const games = ref(props.games.map(game => ({ ...game })));
    const filter = ref<GameFilter>(props.filter);
    const search = ref("");
    const paging = ref(props.paging);

    function shown() {
      const kept = (game: AdminGame) => filter.value === "all"
        || (filter.value === "fits-no-genre"
          ? game.fitsNoGenre
          : game.review === filter.value);
      return games.value.filter(game => kept(game) && game.name.toLowerCase().includes(search.value.trim().toLowerCase()));
    }

    function setReview(game: AdminGame, review: Review) {
      games.value = games.value.map(one => one.id === game.id
        ? { ...one, review }
        : one);
    }

    return () => h(AdminGames, {
      "games": shown(),
      "genreList": migratedGenreList(),
      "filter": filter.value,
      "search": search.value,
      "paging": paging.value,
      "onUpdate:filter": (value: GameFilter) => filter.value = value,
      "onUpdate:search": (value: string) => search.value = value,
      "onReview": setReview,
      ...pagingHandlers(paging),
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
    countable: false,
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
    countable: false,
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
    countable: false,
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
    countable: false,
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
    paging: { type: Object as () => AdminPagesState, default: undefined },
    onChecked: { type: Function as unknown as () => (id: string, result: TimeCheckResult, correction?: TimeCheckCorrection) => void, default: undefined },
  },
  setup(props) {
    const timeChecks = ref(props.timeChecks.map(timeCheck => ({ ...timeCheck })));
    const given = ref<Record<string, TimeCheckResult>>({});
    const paging = ref(props.paging);

    // As the server and the page: Counts adds the time, as the row corrected it, to its Variant's counted times, the
    // first one its Expected time per Unit, and one with a Counter makes the Variant Countable (#838); an Expected time
    // set in the row is the Variant's from then on (#839). What the row handed over is kept for the test to read.
    function check(timeCheck: AdminTimeCheck, result: TimeCheckResult, correction?: TimeCheckCorrection) {
      given.value = { ...given.value, [timeCheck.id]: result };
      props.onChecked?.(timeCheck.id, result, correction);
      if (result === "counts") {
        timeCheck = timeChecks.value.find(one => one.id === timeCheck.id)!;
        const seconds = correction?.seconds ?? timeCheck.seconds;
        const units = correction?.units ?? unitsOf(timeCheck);
        timeChecks.value = timeChecks.value.map(one => one.winConditionId === timeCheck.winConditionId
          ? {
              ...one,
              countedTimeCount: one.countedTimeCount + 1,
              expectedSeconds: correction?.expectedSeconds ?? one.expectedSeconds ?? secondsPerUnit(seconds, units),
              countable: one.countable || timeCheck.target > 0,
            }
          : one);
      }
    }

    return () => h(AdminTimeChecks, {
      timeChecks: timeChecks.value,
      given: given.value,
      paging: paging.value,
      onCheck: check,
      ...pagingHandlers(paging),
    });
  },
});

// What a press of Sort into Genres answers in these tests, as the server would for 142 Games to sort
const SORTED: GenreSortingResult = {
  sorted: 91,
  fitNoGenre: 6,
  failed: 3,
  left: 45,
};

const SortingHarness = defineComponent({
  name: "AdminGenreSortingHarness",
  props: {
    state: { type: Object as () => GenreSortingState, required: true },
    sorting: { type: Boolean, default: false },
  },
  setup(props) {
    const state = ref({ ...props.state });
    const result = ref<GenreSortingResult>();

    // As the page: the press's counts under the button, and how many are left read again
    function sort() {
      result.value = SORTED;
      state.value = { ...state.value, gamesToSort: SORTED.left };
    }

    return () => h(AdminGenreSorting, {
      state: state.value,
      sorting: props.sorting,
      result: result.value,
      onSort: sort,
    });
  },
});

/**
 * The Catalog page as the admin layout shows it: the panel's nav over the Catalog's switch and its list, at a width.
 *
 * @param list the list shown
 * @param width the page's width
 * @param sorting Sort into Genres, over the list of Games
 * @returns the page
 */
function page(list: ReturnType<typeof h>, width = ADMIN_PAGE_WIDTH, sorting?: ReturnType<typeof h>) {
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
      sorting,
      list,
    ]),
  ]);
}

const rowsOf = (canvasElement: HTMLElement) => within(canvasElement).queryAllByRole("row").slice(1);
// A Game's name is its link's text: its row's Fix name (#837) sits beside it
const namesOf = (canvasElement: HTMLElement) => rowsOf(canvasElement).map(row => row.querySelector("th a")?.textContent?.trim());

/**
 * The part of the page with Sort into Genres.
 * @param canvasElement the part's container
 * @returns the part, and its button
 */
function sortingPart(canvasElement: HTMLElement) {
  const part = within(canvasElement).getByRole("region", {
    name: t("admin.catalog.genreSorting.heading"),
  });
  return {
    part,
    button: within(part).getByRole("button"),
  };
}

/**
 * A Time check's cells as the list shows them, each line of a cell after the other, then what its fields hold (#839).
 * @param row the Time check's row
 * @returns the texts of every cell but the buttons'
 */
function lines(row: HTMLElement) {
  return [
    ...row.querySelectorAll("th, td"),
  ].slice(0, 8).map(cell => [
    ...[...cell.childNodes]
      .filter(node => node.nodeType !== Node.COMMENT_NODE && !(node instanceof Element && node.hasAttribute("data-admin-fields")))
      .map(node => node.textContent?.trim()),
    ...[
      ...cell.querySelectorAll("input"),
    ].map(input => input.value),
  ].filter(Boolean).join(" · "));
}

describe("Admin/Catalog", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  it("default", async () => {
    const canvasElement = await mount(() => page(h(Harness, {
      games: GAMES,
      filter: "all",
      paging: {
        page: 1,
        pageCount: 3,
        size: 10,
        total: 23,
      },
    })), { motion: {} });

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
    expect(rows).toHaveLength(5);
    const texts = (row: HTMLElement) => [
      ...row.querySelectorAll("th a, td"),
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
      genreName("action"),
      genreName("rpg"),
      genreName("soulslike"),
    ]);
    expect(genresOf(rows[1]!)).toEqual([
      genreName("shooter"),
    ]);
    expect(rows[2]!.querySelector("[data-admin-genres][data-none]")).toHaveTextContent(t("admin.catalog.gameList.noGenres"));
    // A Game Winnies found no Genre for says so in place of none (#712)
    expect(rows[4]!.querySelector("[data-admin-genres][data-none]")).toHaveTextContent(t("admin.catalog.gameList.fitsNoGenre"));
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

    // Under the list its pages (#832): "Page 1 of 3" with the total, and Next asks the page for the next one.
    const pages = canvas.getByRole("navigation", {
      name: t("admin.catalog.gameList.pages"),
    });
    expect(within(pages).getByText(t("common.pages.positionTotal", { page: 1, count: 3, total: 23 }))).toBeVisible();
    await userEvent.click(within(pages).getByRole("button", {
      name: t("common.pages.next"),
    }));
    expect(within(pages).getByText(t("common.pages.positionTotal", { page: 2, count: 3, total: 23 }))).toBeVisible();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // Approve and Counts in the app's green, Reject and Doesn't count in its red (spec #849 story 25, #857).
  it("answers in colour", async () => {
    const canvasElement = await mount(() => page(h(Harness, { games: GAMES, filter: "all" })), { motion: {} });

    const canvas = within(canvasElement);
    await parkPointer();
    expectAnswerColours(canvas.getByRole("button", {
      name: t("admin.catalog.gameList.approveLabel", { name: "Elden Ring" }),
    }), "won");
    expectAnswerColours(canvas.getByRole("button", {
      name: t("admin.catalog.gameList.rejectLabel", { name: "Elden Ring" }),
    }), "danger");

    await finish(canvasElement);
  });

  it("time checks answers in colour", async () => {
    const canvasElement = await mount(() => page(h(TimeChecksHarness, { timeChecks: TIME_CHECKS })), { motion: {} });

    const canvas = within(canvasElement);
    await parkPointer();
    const named = { game: "Elden Ring", winCondition: "hitless" };
    expectAnswerColours(canvas.getByRole("button", {
      name: t("admin.catalog.timeCheckList.countsLabel", named),
    }), "won");
    expectAnswerColours(canvas.getByRole("button", {
      name: t("admin.catalog.timeCheckList.doesntCountLabel", named),
    }), "danger");

    await finish(canvasElement);
  });

  it("filtered", async () => {
    const canvasElement = await mount(() => page(h(Harness, { games: GAMES, filter: "unreviewed" })), { motion: {} });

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
    // No pages handed: no page controls.
    expect(canvas.queryByRole("navigation", {
      name: t("admin.catalog.gameList.pages"),
    })).toBeNull();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // The Games Winnies found no Genre of the list for (#712): a filter of their own beside the Reviews'.
  it("fits no Genre", async () => {
    const canvasElement = await mount(() => page(h(Harness, { games: GAMES, filter: "unreviewed" })), { motion: {} });

    const canvas = within(canvasElement);
    const filter = canvas.getByRole("radiogroup", {
      name: t("admin.catalog.gameList.filter"),
    });

    await userEvent.click(within(filter).getByRole("radio", {
      name: t("admin.catalog.gameList.fitsNoGenre"),
    }));
    expect(namesOf(canvasElement)).toEqual(["Desert Bus"]);
    expect(rowsOf(canvasElement)[0]!.querySelector("[data-admin-genres][data-none]")).toHaveTextContent(t("admin.catalog.gameList.fitsNoGenre"));

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // Sort into Genres (#712): how many Approved Games Winnies may sort beside the button; a press says what it did, as a
  // status, and how many are left.
  it("genre sorting", async () => {
    const canvasElement = await mount(() => page(h(Harness, { games: GAMES, filter: "all" }), ADMIN_PAGE_WIDTH, h(SortingHarness, {
      state: { gamesToSort: 142, available: true },
    })), { motion: {} });

    const { part, button } = sortingPart(canvasElement);
    expect(part).toHaveTextContent(t("admin.catalog.genreSorting.gamesToSort", { count: 142 }, 142));
    expect(button).toHaveAccessibleName(t("admin.catalog.genreSorting.sort"));
    expect(within(part).queryByRole("status")).toBeNull();

    await userEvent.click(button);
    expect(within(part).getByRole("status")).toHaveTextContent(t("admin.catalog.genreSorting.result", {
      sorted: 91,
      fitNoGenre: 6,
      failed: 3,
      left: 45,
    }, 6));
    expect(part).toHaveTextContent(t("admin.catalog.genreSorting.gamesToSort", { count: 45 }, 45));

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // While a press is on its way the button says so and takes no other press.
  it("genre sorting busy", async () => {
    const canvasElement = await mount(() => page(h(Harness, { games: GAMES, filter: "all" }), ADMIN_PAGE_WIDTH, h(SortingHarness, {
      state: { gamesToSort: 142, available: true },
      sorting: true,
    })), { motion: {} });

    const { part, button } = sortingPart(canvasElement);
    expect(button).toHaveAccessibleName(t("admin.catalog.genreSorting.sorting"));
    expect(button).toHaveAttribute("aria-busy", "true");

    await userEvent.click(button);
    expect(within(part).queryByRole("status")).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  });

  // Without a key for Claude the button is off, keeps its focus, and says why.
  it("genre sorting off", async () => {
    const canvasElement = await mount(() => page(h(Harness, { games: GAMES, filter: "all" }), ADMIN_PAGE_WIDTH, h(SortingHarness, {
      state: { gamesToSort: 142, available: false },
    })), { motion: {} });

    const { part, button } = sortingPart(canvasElement);
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAccessibleDescription(t("admin.catalog.genreSorting.off"));

    await userEvent.click(button);
    expect(within(part).queryByRole("status")).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  });

  // Nothing to sort: the button is off, and the count says so.
  it("genre sorting nothing", async () => {
    const canvasElement = await mount(() => page(h(Harness, { games: GAMES, filter: "all" }), "640px", h(SortingHarness, {
      state: { gamesToSort: 0, available: true },
    })), { motion: {} });

    const { part, button } = sortingPart(canvasElement);
    expect(part).toHaveTextContent(t("admin.catalog.genreSorting.gamesToSort", { count: 0 }, 0));
    expect(button).toHaveAttribute("aria-disabled", "true");

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("long names", async () => {
    const canvasElement = await mount(() => page(h(Harness, { games: LONG, filter: "all" })), { motion: {} });

    expect(rowsOf(canvasElement)).toHaveLength(2);
    expect(within(canvasElement).getByText("x".repeat(80))).toBeVisible();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // Below 1280px (spec #654) the table scrolls inside its card.
  it("long names narrow", async () => {
    const canvasElement = await mount(() => page(h(Harness, { games: LONG, filter: "all" }), "640px"), { motion: {} });

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // Spec #808 stories 7 and 11 (#834): each filter pill as wide as its words, in English and in German, at the panel's
  // width and on a phone, and each Game's name in the Look's accent ink and display font.
  for (const viewport of ["desktop", "phone"] as const) {
    it(`filter pills and names ${viewport}`, async () => {
      const canvasElement = await mount(() => page(h(Harness, { games: GAMES, filter: "all" }), viewport === "phone"
        ? "100%"
        : ADMIN_PAGE_WIDTH), { motion: {}, viewport });

      const group = within(canvasElement).getByRole("radiogroup", {
        name: t("admin.catalog.gameList.filter"),
      });
      const box = group.getBoundingClientRect();
      for (const radio of within(group).getAllByRole("radio")) {
        expect(radio.scrollWidth, radio.textContent ?? "").toBeLessThanOrEqual(radio.clientWidth);
        expect(radio.getBoundingClientRect().right).toBeLessThanOrEqual(box.right + 0.5);
      }
      const widths = within(group).getAllByRole("radio").map(radio => radio.getBoundingClientRect().width);
      expect(new Set(widths.map(Math.round)).size, "the pills are as wide as their words").toBeGreaterThan(1);
      expect(rowsOf(canvasElement).length).toBeGreaterThan(0);
      for (const row of rowsOf(canvasElement))
        expectHighlightedName(row.querySelector("th a")!);

      await expectInsideTheLayout(canvasElement);
      await parkPointer();
      await finish(canvasElement);
    });
  }

  it("empty", async () => {
    const canvasElement = await mount(() => page(h(Harness, {
      games: [],
      filter: "unreviewed",
      paging: {
        page: 1,
        pageCount: 1,
        size: 10,
        total: 0,
      },
    })), { motion: {} });

    const canvas = within(canvasElement);
    expect(canvas.getByText(t("admin.catalog.gameList.empty"))).toBeVisible();
    expect(canvas.queryByRole("table")).toBeNull();
    expect(canvas.queryByRole("navigation", {
      name: t("admin.catalog.gameList.pages"),
    })).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  });

  // The Time checks (#705): what each Owner typed and the Catalog's names, the time, the Counter, the Variant's
  // Expected time and counted times, a link to the Winnie, and Counts and Doesn't count.
  it("time checks", async () => {
    const canvasElement = await mount(() => page(h(TimeChecksHarness, {
      timeChecks: TIME_CHECKS,
      paging: {
        page: 1,
        pageCount: 6,
        size: 10,
        total: 57,
      },
    })), { motion: {} });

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

    // Time and Units open with the Challenge's own, the Expected time's fields empty; the time per Unit beside them.
    const rows = rowsOf(canvasElement);
    expect(rows.map(lines)).toEqual([
      [
        "Elden Ring · hitless",
        "Elden Ring · Hitless",
        "1:30:00 · 1 · 30",
        t("admin.catalog.timeCheckList.noCounter"),
        "1",
        "1:30:00",
        "1:23:00",
        "2",
      ],
      [
        "elden ring · Hitless",
        "Elden Ring · Hitless",
        "0:00:03 · 0 · 0",
        t("admin.catalog.timeCheckList.noCounter"),
        "1",
        "0:00:03",
        "1:23:00",
        "2",
      ],
      [
        `Elden Rign · ${t("admin.catalog.timeCheckList.noWinCondition")}`,
        `Elden Ring · ${t("admin.catalog.timeCheckList.noWinCondition")}`,
        "48:00:00 · 48 · 0",
        t("admin.catalog.timeCheckList.counter", { count: 12, target: 10 }),
        "12",
        "4:00:00",
        t("admin.catalog.timeCheckList.noExpectedTime"),
        "0",
      ],
      [
        "Celeste · Golden strawberry",
        "Celeste · Golden Strawberry",
        "0:45:00 · 0 · 45",
        t("admin.catalog.timeCheckList.counter", { count: 1, target: 1 }),
        "1",
        "0:45:00",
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

    // A check given shows in its row, the buttons gone; Counts makes the first Expected time of its Variant, per Unit of
    // its Counter, which stood at 12 (#838).
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.timeCheckList.countsLabel", named),
    }));
    expect(within(rows[2]!).getByRole("status")).toHaveTextContent(t("admin.catalog.timeCheckList.counts"));
    expect(within(rows[2]!).queryAllByRole("button")).toEqual([]);
    expect(lines(rowsOf(canvasElement)[2]!).slice(4)).toEqual([
      "12",
      "4:00:00",
      t("admin.catalog.perUnit", { time: "4:00:00" }),
      "1",
    ]);
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.timeCheckList.doesntCountLabel", { game: "elden ring", winCondition: "Hitless" }),
    }));
    expect(within(rows[1]!).getByRole("status")).toHaveTextContent(t("admin.catalog.timeCheckList.doesntCount"));

    // Under the list its pages (#832): 25 a page asks the page for them, from page 1.
    const pages = canvas.getByRole("navigation", {
      name: t("admin.catalog.timeCheckList.pages"),
    });
    expect(within(pages).getByText(t("common.pages.positionTotal", { page: 1, count: 6, total: 57 }))).toBeVisible();
    await userEvent.click(within(pages).getByRole("radio", { name: "25" }));
    expect(within(pages).getByRole("radio", { name: "25" })).toHaveAttribute("aria-checked", "true");
    expect(within(pages).getByText(t("common.pages.positionTotal", { page: 1, count: 3, total: 57 }))).toBeVisible();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // Spec #808 stories 12 to 17 (#839): a row corrects the time and the Units and sets the Expected time, showing the time
  // per Unit that would count; Counts hands them all over, Doesn't count discards them, and a field out of range is
  // refused under it. A Challenge without a Counter is one Unit (ADR 0016, story 22): its row has no Units to correct.
  it("time checks corrected", async () => {
    const checked: [string, TimeCheckResult, TimeCheckCorrection?][] = [];
    const canvasElement = await mount(() => page(h(TimeChecksHarness, {
      timeChecks: TIME_CHECKS,
      onChecked: (id: string, result: TimeCheckResult, correction?: TimeCheckCorrection) => checked.push([id, result, correction]),
    })), { motion: {} });
    const canvas = within(canvasElement);
    const [first, second, third, fourth] = rowsOf(canvasElement);
    const field = (row: HTMLElement, label: string, named = { game: "Elden Ring", winCondition: "hitless" }) => within(row).getByRole("spinbutton", {
      name: t(`admin.catalog.timeCheckList.${label}` as Parameters<typeof t>[0], named),
    });

    // No Counter, one Unit: 1:30:00 was a timer left running, 1:00:00 it is; the Variant's Expected time 0:40.
    expect(within(first!).queryByRole("spinbutton", {
      name: t("admin.catalog.timeCheckList.unitsLabel", { game: "Elden Ring", winCondition: "hitless" }),
    })).toBeNull();
    await userEvent.clear(field(first!, "minutesLabel"));
    await userEvent.type(field(first!, "minutesLabel"), "0");
    expect(first!.querySelector("[data-admin-per-unit]")).toHaveTextContent("1:00:00");
    await userEvent.type(field(first!, "expectedMinutesLabel"), "40");
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.timeCheckList.countsLabel", { game: "Elden Ring", winCondition: "hitless" }),
    }));
    expect(checked).toEqual([
      [
        TIME_CHECKS[0]!.id,
        "counts",
        { seconds: 3600, units: 1, expectedSeconds: 2400 },
      ],
    ]);
    expect(within(first!).getByRole("status")).toHaveTextContent(t("admin.catalog.timeCheckList.counts"));
    expect(within(first!).queryAllByRole("spinbutton")).toEqual([]);
    expect(lines(first!).slice(2, 7)).toEqual([
      "1:30:00 · 1:00:00",
      t("admin.catalog.timeCheckList.noCounter"),
      "1",
      "1:00:00",
      "0:40:00",
    ]);
    // The Variant's other row shows its new Expected time, its own fields as they were.
    expect(lines(second!)[6]).toBe("0:40:00");

    // With a Counter that stood at 1, the Golden strawberry was played 3 times: 0:15:00 a Unit.
    const fourthNamed = { game: "Celeste", winCondition: "Golden strawberry" };
    await userEvent.clear(field(fourth!, "unitsLabel", fourthNamed));
    await userEvent.type(field(fourth!, "unitsLabel", fourthNamed), "3");
    expect(fourth!.querySelector("[data-admin-per-unit]")).toHaveTextContent("0:15:00");
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.timeCheckList.countsLabel", fourthNamed),
    }));
    expect(checked.at(-1)).toEqual([
      TIME_CHECKS[3]!.id,
      "counts",
      { seconds: 2700, units: 3 },
    ]);
    expect(lines(fourth!).slice(4, 7)).toEqual([
      "3",
      "0:15:00",
      t("admin.catalog.perUnit", { time: "0:15:00" }),
    ]);

    // Doesn't count discards what was typed.
    const secondNamed = { game: "elden ring", winCondition: "Hitless" };
    await userEvent.clear(field(second!, "minutesLabel", secondNamed));
    await userEvent.type(field(second!, "minutesLabel", secondNamed), "5");
    expect(second!.querySelector("[data-admin-per-unit]")).toHaveTextContent("0:05:00");
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.timeCheckList.doesntCountLabel", secondNamed),
    }));
    expect(checked.at(-1)).toEqual([TIME_CHECKS[1]!.id, "doesnt-count", undefined]);
    expect(lines(second!).slice(4, 6)).toEqual(["1", "0:00:03"]);

    // No Units, no time, or an Expected time out of range: refused under the fields, nothing handed over.
    const thirdNamed = {
      game: "Elden Rign",
      winCondition: t("admin.catalog.timeCheckList.noWinCondition"),
    };
    await userEvent.clear(field(third!, "unitsLabel", thirdNamed));
    await userEvent.clear(field(third!, "hoursLabel", thirdNamed));
    await userEvent.type(field(third!, "expectedMinutesLabel", thirdNamed), "75");
    expect(third!.querySelector("[data-admin-per-unit]")).toHaveTextContent(t("admin.catalog.timeCheckList.noTimePerUnit"));
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.timeCheckList.countsLabel", thirdNamed),
    }));
    expect(checked).toHaveLength(3);
    expect(within(third!).getByText(t("admin.catalog.timeCheckList.unitsOutOfRange", { max: 9999 }))).toBeVisible();
    expect(within(third!).getByText(t("admin.catalog.timeCheckList.timeOutOfRange"))).toBeVisible();
    expect(within(third!).getByText(t("errors.fields.expectedTimeOutOfRange"))).toBeVisible();
    expect(field(third!, "unitsLabel", thirdNamed)).toHaveAttribute("aria-invalid", "true");

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // On a phone the row's fields scroll with the table inside its card, and a refusal stays in its cell's reach.
  it("time checks phone", async () => {
    const canvasElement = await mount(() => page(h(TimeChecksHarness, { timeChecks: TIME_CHECKS }), "100%"), { motion: {}, viewport: "phone" });
    const [, , , fourth] = rowsOf(canvasElement);
    const named = { game: "Celeste", winCondition: "Golden strawberry" };
    await userEvent.clear(within(fourth!).getByRole("spinbutton", {
      name: t("admin.catalog.timeCheckList.unitsLabel", named),
    }));
    await userEvent.click(within(fourth!).getByRole("button", {
      name: t("admin.catalog.timeCheckList.countsLabel", named),
    }));
    expect(within(fourth!).getByText(t("admin.catalog.timeCheckList.unitsOutOfRange", { max: 9999 }))).toBeInTheDocument();

    expectPhoneWidth();
    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("time checks long names", async () => {
    const canvasElement = await mount(() => page(h(TimeChecksHarness, { timeChecks: LONG_TIME_CHECKS })), { motion: {} });

    expect(rowsOf(canvasElement)).toHaveLength(1);
    expect(within(canvasElement).getByText("x".repeat(80))).toBeVisible();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // Below 1280px (spec #654) the table scrolls inside its card.
  it("time checks long names narrow", async () => {
    const canvasElement = await mount(() => page(h(TimeChecksHarness, { timeChecks: LONG_TIME_CHECKS }), "640px"), { motion: {} });

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("time checks empty", async () => {
    const canvasElement = await mount(() => page(h(TimeChecksHarness, {
      timeChecks: [],
      paging: {
        page: 1,
        pageCount: 1,
        size: 10,
        total: 0,
      },
    })), { motion: {} });

    const canvas = within(canvasElement);
    expect(canvas.getByText(t("admin.catalog.timeCheckList.empty"))).toBeVisible();
    expect(canvas.queryByRole("table")).toBeNull();
    expect(canvas.queryByRole("navigation", {
      name: t("admin.catalog.timeCheckList.pages"),
    })).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  });
});
