import type { CatalogTarget } from "../../../app/utils/admin-catalog-target";
import type { ExpectedTimeTarget } from "../../../app/utils/admin-expected-time";
import type { Review } from "../../../shared/constants";
import type { AdminGameDetail, AdminWinCondition } from "../../../shared/utils/admin-catalog";
import { within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import AdminGame from "../../../app/components/admin/admin-game.vue";
import { migratedGenreList } from "../../support/genres";
import { adminPage } from "../support/admin-page";
import { expectAnswerColours, expectInsideTheLayout } from "../support/admin-table";
import { finish, parkPointer } from "../support/component-checks";
import { genreName } from "../support/genres";
import { mount } from "../support/mount";
import { t } from "../support/words";

// A Game's page in the admin panel (spec #654, #703): its name, its Review, its Variants with theirs and their
// counted times and Expected time (#705), "no Variant" among them, and the spellings its Challenges use. A small
// harness plays the page: it takes a Review at once, with approving a Variant approving the Game, as the server
// does, and clears a fixed name at once (#704) and hands the Game back to Winnies at once (#711); what Merge into… (#707)
// and Set Genres ask the page for is kept for the test to look at.
// The hand-off has no admin panel: it is
// built from the kit in the Workspace's look (`docs/design-deviations.md`). Every name here is made up.

const GAME: AdminGameDetail = {
  id: "00000000-0000-4000-8000-0000000000c1",
  name: "Elden Ring",
  nameFixed: false,
  review: "unreviewed",
  genres: [],
  genresSetBy: "none",
  fitsNoGenre: false,
  spellings: [
    { spelling: "Elden Ring", challengeCount: 96 },
    { spelling: "elden ring", challengeCount: 19 },
    { spelling: "Elden Rign", challengeCount: 3 },
  ],
  winConditions: [
    {
      id: "00000000-0000-4000-8000-0000000000d1",
      name: "Hitless",
      nameFixed: false,
      review: "unreviewed",
      ownerCount: 23,
      challengeCount: 51,
      countedTimeCount: 7,
      medianSeconds: 5400,
      adminExpectedSeconds: null,
      expectedSeconds: 5400,
      adminCountable: null,
      countable: false,
    },
    {
      id: "00000000-0000-4000-8000-0000000000d2",
      name: "",
      nameFixed: false,
      review: "approved",
      ownerCount: 18,
      challengeCount: 40,
      countedTimeCount: 12,
      medianSeconds: 2700,
      adminExpectedSeconds: null,
      expectedSeconds: 2700,
      adminCountable: null,
      countable: false,
    },
    {
      id: "00000000-0000-4000-8000-0000000000d3",
      name: "All bosses",
      nameFixed: false,
      review: "unreviewed",
      ownerCount: 9,
      challengeCount: 24,
      countedTimeCount: 0,
      medianSeconds: null,
      adminExpectedSeconds: null,
      expectedSeconds: null,
      adminCountable: null,
      countable: false,
    },
    {
      id: "00000000-0000-4000-8000-0000000000d4",
      name: "load the washing machine",
      nameFixed: false,
      review: "rejected",
      ownerCount: 1,
      challengeCount: 3,
      countedTimeCount: 1,
      medianSeconds: null,
      adminExpectedSeconds: null,
      expectedSeconds: null,
      adminCountable: null,
      countable: false,
    },
  ],
};

const REJECTED: AdminGameDetail = {
  id: "00000000-0000-4000-8000-0000000000c3",
  name: "load the washing machine",
  nameFixed: false,
  review: "rejected",
  genres: [],
  genresSetBy: "none",
  fitsNoGenre: false,
  spellings: [
    { spelling: "load the washing machine", challengeCount: 2 },
  ],
  winConditions: [
    {
      id: "00000000-0000-4000-8000-0000000000d5",
      name: "",
      nameFixed: false,
      review: "unreviewed",
      ownerCount: 1,
      challengeCount: 2,
      countedTimeCount: 0,
      medianSeconds: null,
      adminExpectedSeconds: null,
      expectedSeconds: null,
      adminCountable: null,
      countable: false,
    },
  ],
};

const LONG: AdminGameDetail = {
  ...GAME,
  name: "A game with a name so long that somebody must have typed the whole subtitle and the edition too",
  spellings: [
    {
      spelling: "x".repeat(80),
      challengeCount: 1,
    },
  ],
  winConditions: [
    {
      ...GAME.winConditions[0]!,
      name: "y".repeat(80),
    },
  ],
};

// A Game whose name and one of whose Variants' an Admin fixed (#704).
const FIXED: AdminGameDetail = {
  ...GAME,
  nameFixed: true,
  winConditions: GAME.winConditions.map(one => one.name === "Hitless"
    ? { ...one, nameFixed: true }
    : one),
};

// A Game whose Variants an Admin gave an Expected time (#706): one far from its median, one with no median yet.
const TIMED: AdminGameDetail = {
  ...GAME,
  winConditions: GAME.winConditions.map(one => ({
    ...one,
    ...(one.name === "Hitless" && { adminExpectedSeconds: 7200, expectedSeconds: 7200 }),
    ...(one.name === "All bosses" && { adminExpectedSeconds: 3600, expectedSeconds: 3600 }),
  })),
};

// A Game whose Variants are Countable or not (#838): Hitless not, by the rule, as none of its counted times had a Counter;
// "no Variant" by the rule, as one had, with an Admin's time beside its median; All bosses by an Admin's choice, over a
// rule that says not, with an Admin's time and no median.
const COUNTED: AdminGameDetail = {
  ...GAME,
  winConditions: GAME.winConditions.map(one => ({
    ...one,
    ...(one.name === "" && { countable: true, adminExpectedSeconds: 1800, expectedSeconds: 1800 }),
    ...(one.name === "All bosses" && {
      adminCountable: true,
      countable: true,
      adminExpectedSeconds: 3600,
      expectedSeconds: 3600,
    }),
  })),
};

// A Game Winnies sorted into Genres, and one an Admin set (spec #655, #711).
const BY_WINNIES: AdminGameDetail = {
  ...GAME,
  review: "approved",
  genres: ["action", "rpg", "soulslike"],
  genresSetBy: "winnies",
};
const BY_ADMIN: AdminGameDetail = {
  ...GAME,
  review: "approved",
  genres: ["soulslike"],
  genresSetBy: "admin",
};

/** What Set Expected time was pressed on, for the tests to look at. */
const emitted: ExpectedTimeTarget[] = [];
/** What Merge into… was pressed on (#707). */
const mergeAsked: CatalogTarget[] = [];
/** How often Set Genres was pressed (#711). */
let genresAsked = 0;

const Harness = defineComponent({
  name: "AdminGameHarness",
  props: {
    game: { type: Object as () => AdminGameDetail, required: true },
  },
  setup(props) {
    const game = ref<AdminGameDetail>(structuredClone(props.game));
    // What the rule makes of each Variant without an Admin's choice: as the fixture has it, and not Countable under one
    const ruled = new Map(props.game.winConditions.map(one => [one.id, one.adminCountable === null && one.countable]));

    function reviewWinCondition(winCondition: AdminWinCondition, review: Review) {
      game.value = {
        ...game.value,
        review: review === "approved"
          ? "approved"
          : game.value.review,
        winConditions: game.value.winConditions.map(one => one.id === winCondition.id
          ? { ...one, review }
          : one),
      };
    }

    function clearName(target: CatalogTarget) {
      game.value = target.kind === "game"
        ? { ...game.value, nameFixed: false }
        : {
            ...game.value,
            winConditions: game.value.winConditions.map(one => one.id === target.id
              ? { ...one, nameFixed: false }
              : one),
          };
    }

    /** Removing the Admin's time brings the median back, as the server does. */
    function removeExpectedTime(target: ExpectedTimeTarget) {
      game.value = {
        ...game.value,
        winConditions: game.value.winConditions.map(one => one.id === target.id
          ? { ...one, adminExpectedSeconds: null, expectedSeconds: one.medianSeconds }
          : one),
      };
    }

    /** An Admin's choice holds; clearing it gives the Variant back to the rule, as the server does (#838). */
    function setCountable(winCondition: AdminWinCondition, countable: boolean | null) {
      game.value = {
        ...game.value,
        winConditions: game.value.winConditions.map(one => one.id === winCondition.id
          ? { ...one, adminCountable: countable, countable: countable ?? ruled.get(one.id)! }
          : one),
      };
    }

    return () => h(AdminGame, {
      game: game.value,
      genreList: migratedGenreList(),
      onSetCountable: setCountable,
      onClearName: clearName,
      onRemoveExpectedTime: removeExpectedTime,
      onSetExpectedTime: (target: ExpectedTimeTarget) => emitted.push(target),
      onMerge: (target: CatalogTarget) => mergeAsked.push(target),
      onSetGenres: () => genresAsked++,
      // Handing back to Winnies: no Genres, nobody set them, as the server does (#711)
      onHandBack: () => game.value = { ...game.value, genres: [], genresSetBy: "none" },
      onReviewGame: (review: Review) => game.value = { ...game.value, review },
      onReviewWinCondition: reviewWinCondition,
    });
  },
});

const rowsOf = (table: HTMLElement) => within(table).queryAllByRole("row").slice(1);
function texts(row: HTMLElement) {
  return [
    ...row.querySelectorAll("th, td"),
  ].slice(0, 6).map(cell => cell.textContent?.trim());
}

/** The table of a part of the page, by the heading that names it. */
function tableOf(canvasElement: HTMLElement, heading: string): HTMLElement {
  return within(within(canvasElement).getByRole("group", { name: heading })).getByRole("table");
}

/**
 * The Genres part of the Game's page (#711): the names it lists and the line that says who set them.
 * @param canvasElement the part's container
 * @returns the Genres' names and the line
 */
function genresPart(canvasElement: HTMLElement) {
  const part = canvasElement.querySelector<HTMLElement>("[data-admin-game-genres]")!;
  return {
    part,
    names: [
      ...part.querySelectorAll("[data-admin-genres] li"),
    ].map(one => one.textContent?.trim()),
  };
}

describe("Admin/Game", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  it("default", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness, { game: GAME })), { motion: {} });

    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", { level: 1, name: "Elden Ring" })).toBeVisible();
    expect(canvas.getByRole("link", {
      name: t("admin.catalog.game.back"),
    })).toHaveAttribute("href", "/admin/catalog");

    // The Variants, "no Variant" among them, each with its Review, Owners, Challenges, counted times and
    // Expected time (#705), none without a counted time that counts.
    const winConditions = tableOf(canvasElement, t("admin.catalog.game.winConditions"));
    const rows = rowsOf(winConditions);
    expect(rows.map(texts)).toEqual([
      [
        "Hitless",
        t("admin.catalog.review.unreviewed"),
        "23",
        "51",
        "7",
        "1:30:00",
      ],
      [
        t("admin.catalog.game.noWinCondition"),
        t("admin.catalog.review.approved"),
        "18",
        "40",
        "12",
        "0:45:00",
      ],
      [
        "All bosses",
        t("admin.catalog.review.unreviewed"),
        "9",
        "24",
        "0",
        t("admin.catalog.game.noExpectedTime"),
      ],
      [
        "load the washing machine",
        t("admin.catalog.review.rejected"),
        "1",
        "3",
        "1",
        t("admin.catalog.game.noExpectedTime"),
      ],
    ]);

    // The spellings, with how often.
    expect(rowsOf(tableOf(canvasElement, t("admin.catalog.game.spellings"))).map(row => texts(row).slice(0, 2))).toEqual([
      ["Elden Ring", "96"],
      ["elden ring", "19"],
      ["Elden Rign", "3"],
    ]);

    // Approve and Reject are named with the Game and the Variant; the one it has already waits.
    expect(canvas.getByRole("button", {
      name: t("admin.catalog.game.approveLabel", {
        game: "Elden Ring",
        winCondition: t("admin.catalog.game.noWinCondition"),
      }),
    })).toBeDisabled();
    const review = canvas.getByRole("radiogroup", {
      name: t("admin.catalog.game.review"),
    });
    expect(within(review).getByRole("radio", {
      name: t("admin.catalog.review.unreviewed"),
    })).toHaveAttribute("aria-checked", "true");

    // Approving a Variant approves the Game.
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.game.approveLabel", { game: "Elden Ring", winCondition: "Hitless" }),
    }));
    expect(texts(rowsOf(winConditions)[0]!)[1]).toBe(t("admin.catalog.review.approved"));
    expect(within(review).getByRole("radio", {
      name: t("admin.catalog.review.approved"),
    })).toHaveAttribute("aria-checked", "true");

    // The Game's Review goes back to Unreviewed too.
    await userEvent.click(within(review).getByRole("radio", {
      name: t("admin.catalog.review.unreviewed"),
    }));
    expect(within(review).getByRole("radio", {
      name: t("admin.catalog.review.unreviewed"),
    })).toHaveAttribute("aria-checked", "true");

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // Fixed names (#704): the Game's says it holds, a Variant's is marked, and each can be cleared; "no Variant"
  // has no name to fix.
  // A Variant's Approve in the app's green, its Reject in its red (spec #849 story 25, #857).
  it("answers in colour", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness, { game: GAME })), { motion: {} });

    const canvas = within(canvasElement);
    await parkPointer();
    const named = { game: "Elden Ring", winCondition: "Hitless" };
    expectAnswerColours(canvas.getByRole("button", {
      name: t("admin.catalog.game.approveLabel", named),
    }), "won");
    expectAnswerColours(canvas.getByRole("button", {
      name: t("admin.catalog.game.rejectLabel", named),
    }), "danger");

    await finish(canvasElement);
  });

  it("name fixed", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness, { game: FIXED })), { motion: {} });

    const canvas = within(canvasElement);
    expect(canvas.getByText(t("admin.catalog.game.nameFixedNote"))).toBeVisible();
    expect(canvas.getByRole("button", {
      name: t("admin.catalog.game.fixName"),
    })).toBeEnabled();
    const rows = rowsOf(tableOf(canvasElement, t("admin.catalog.game.winConditions")));
    expect(texts(rows[0]!)[0]?.replace(/\s+/g, " ")).toBe(`Hitless (${t("admin.catalog.game.fixedMark")})`);
    expect(canvas.getByRole("button", {
      name: t("admin.catalog.game.fixWinConditionLabel", { game: "Elden Ring", winCondition: "All bosses" }),
    })).toBeEnabled();
    expect(canvas.queryByRole("button", {
      name: t("admin.catalog.game.fixWinConditionLabel", {
        game: "Elden Ring",
        winCondition: t("admin.catalog.game.noWinCondition"),
      }),
    })).toBeNull();
    expect(canvas.queryByRole("button", {
      name: t("admin.catalog.game.clearWinConditionLabel", { game: "Elden Ring", winCondition: "All bosses" }),
    })).toBeNull();

    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.game.clearWinConditionLabel", { game: "Elden Ring", winCondition: "Hitless" }),
    }));
    expect(texts(rows[0]!)[0]).toBe("Hitless");
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.game.clearName"),
    }));
    expect(canvas.queryByText(t("admin.catalog.game.nameFixedNote"))).toBeNull();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // Merge into… (#707): on the Game, and on a Variant with a name while the Game has another with one; "no Variant"
  // neither merges nor takes another. Each asks the page for the one to merge into.
  it("merge", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness, { game: GAME })), { motion: {} });

    const canvas = within(canvasElement);
    mergeAsked.length = 0;
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.game.merge"),
    }));
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.game.mergeWinConditionLabel", { game: "Elden Ring", winCondition: "All bosses" }),
    }));
    expect(mergeAsked).toEqual([
      { kind: "game", id: GAME.id, name: "Elden Ring" },
      { kind: "win-condition", id: "00000000-0000-4000-8000-0000000000d3", name: "All bosses" },
    ]);
    const rows = rowsOf(tableOf(canvasElement, t("admin.catalog.game.winConditions")));
    expect(rows.map(row => within(row).queryAllByRole("button", {
      name: new RegExp(`^${t("admin.catalog.game.merge")}`),
    }).length)).toEqual([1, 0, 1, 1]);

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // The Admin's Expected time (#706): it is the Expected time, with the median beside it, none when nothing is counted;
  // a Variant without one says nothing of it. Removing it brings the median back, setting it asks the page.
  it("admin time", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness, { game: TIMED })), { motion: {} });

    const canvas = within(canvasElement);
    const winConditions = tableOf(canvasElement, t("admin.catalog.game.winConditions"));
    const rows = rowsOf(winConditions);
    // The Expected time, then the note under it when the Admin set it
    const expected = (row: HTMLElement) => [
      ...row.querySelectorAll("[data-admin-expected] span"),
    ].map(one => one.textContent!.trim());
    expect(expected(rows[0]!)).toEqual([
      "2:00:00",
      t("admin.catalog.game.adminTime", { median: "1:30:00" }),
    ]);
    expect(expected(rows[1]!)).toEqual(["0:45:00"]);
    expect(expected(rows[2]!)).toEqual([
      "1:00:00",
      t("admin.catalog.game.adminTimeNoMedian"),
    ]);
    expect(expected(rows[3]!)).toEqual([
      t("admin.catalog.game.noExpectedTime"),
    ]);

    // Only a Variant with the Admin's time can have it removed.
    expect(canvas.queryByRole("button", {
      name: t("admin.catalog.game.removeExpectedTimeLabel", {
        game: "Elden Ring",
        winCondition: t("admin.catalog.game.noWinCondition"),
      }),
    })).toBeNull();

    // Set Expected time asks the page, with the time set now.
    emitted.length = 0;
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.game.setExpectedTimeLabel", { game: "Elden Ring", winCondition: "Hitless" }),
    }));
    expect(emitted).toEqual([
      {
        id: "00000000-0000-4000-8000-0000000000d1",
        name: "Elden Ring, Hitless",
        seconds: 7200,
        countable: false,
      },
    ]);

    // Removing it brings the median back, and the note goes.
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.game.removeExpectedTimeLabel", { game: "Elden Ring", winCondition: "Hitless" }),
    }));
    expect(expected(rows[0]!)).toEqual(["1:30:00"]);
    expect(canvas.queryByRole("button", {
      name: t("admin.catalog.game.removeExpectedTimeLabel", { game: "Elden Ring", winCondition: "Hitless" }),
    })).toBeNull();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // Countable (#838): a switch in each row, with the line that says why it stands as it does, and a Countable Variant's
  // Expected time and median per Unit. Flipping the switch is the Admin's choice, which the hand-back gives to the rule
  // again; Set Expected time tells the page the Variant is Countable.
  it("countable", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness, { game: COUNTED })), { motion: {} });

    const canvas = within(canvasElement);
    const rows = rowsOf(tableOf(canvasElement, t("admin.catalog.game.winConditions")));
    const expected = (row: HTMLElement) => [
      ...row.querySelectorAll("[data-admin-expected] span"),
    ].map(one => one.textContent!.trim());
    const switchOf = (winCondition: string) => canvas.getByRole("switch", {
      name: t("admin.catalog.game.countableLabel", { game: "Elden Ring", winCondition }),
    });
    const noteOf = (row: HTMLElement) => row.querySelector("[data-admin-countable-note]")!.textContent!.trim();
    const handBack = (winCondition: string) => canvas.queryByRole("button", {
      name: t("admin.catalog.game.handBackCountableLabel", { game: "Elden Ring", winCondition }),
    });
    const none = t("admin.catalog.game.noWinCondition");

    expect(canvas.getByRole("button", {
      name: t("common.aboutField", {
        name: t("admin.catalog.game.winConditionColumns.countable"),
      }),
    })).toBeVisible();

    expect(expected(rows[0]!)).toEqual(["1:30:00"]);
    expect(switchOf("Hitless")).toHaveAttribute("aria-checked", "false");
    expect(noteOf(rows[0]!)).toBe(t("admin.catalog.game.countableByNoCounter"));

    expect(expected(rows[1]!)).toEqual([
      t("admin.catalog.perUnit", { time: "0:30:00" }),
      t("admin.catalog.game.adminTime", {
        median: t("admin.catalog.perUnit", { time: "0:45:00" }),
      }),
    ]);
    expect(switchOf(none)).toHaveAttribute("aria-checked", "true");
    expect(noteOf(rows[1]!)).toBe(t("admin.catalog.game.countableByCounter"));

    expect(expected(rows[2]!)).toEqual([
      t("admin.catalog.perUnit", { time: "1:00:00" }),
      t("admin.catalog.game.adminTimeNoMedian"),
    ]);
    expect(switchOf("All bosses")).toHaveAttribute("aria-checked", "true");
    expect(noteOf(rows[2]!)).toBe(t("admin.catalog.game.countableByAdmin"));

    // Only an Admin's choice is handed back.
    expect(handBack("All bosses")).toBeVisible();
    expect(handBack("Hitless")).toBeNull();
    expect(handBack(none)).toBeNull();

    // The switch is the Admin's choice, and the Expected time reads per Unit at once.
    await userEvent.click(switchOf("Hitless"));
    expect(switchOf("Hitless")).toHaveAttribute("aria-checked", "true");
    expect(noteOf(rows[0]!)).toBe(t("admin.catalog.game.countableByAdmin"));
    expect(expected(rows[0]!)).toEqual([
      t("admin.catalog.perUnit", { time: "1:30:00" }),
    ]);

    // Handed back, the rule says again.
    await userEvent.click(handBack("Hitless")!);
    expect(switchOf("Hitless")).toHaveAttribute("aria-checked", "false");
    expect(noteOf(rows[0]!)).toBe(t("admin.catalog.game.countableByNoCounter"));
    expect(handBack("Hitless")).toBeNull();

    // An Admin's choice against the rule.
    await userEvent.click(switchOf(none));
    expect(switchOf(none)).toHaveAttribute("aria-checked", "false");
    expect(expected(rows[1]!)[0]).toBe("0:30:00");

    // Set Expected time tells the page whether the time is per Unit.
    emitted.length = 0;
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.game.setExpectedTimeLabel", { game: "Elden Ring", winCondition: "All bosses" }),
    }));
    expect(emitted).toEqual([
      {
        id: "00000000-0000-4000-8000-0000000000d3",
        name: "Elden Ring, All bosses",
        seconds: 3600,
        countable: true,
      },
    ]);

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // A Game without Genres (#711): it says Winnies sorts it when an Admin asks, and Set Genres asks the page; there is
  // nothing to hand back.
  it("genres none", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness, { game: GAME })), { motion: {} });

    const canvas = within(canvasElement);
    const { part, names } = genresPart(canvasElement);
    expect(within(part).getByRole("heading", {
      level: 2,
      name: t("admin.catalog.game.genres"),
    })).toBeVisible();
    expect(names).toEqual([]);
    expect(part).toHaveTextContent(t("admin.catalog.game.noGenres"));
    expect(canvas.queryByRole("button", {
      name: t("admin.catalog.game.handBack"),
    })).toBeNull();

    genresAsked = 0;
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.game.setGenres"),
    }));
    expect(genresAsked).toBe(1);

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // Genres Winnies set (#711): named in the list's order, said to be Winnies'; an Admin can change them, and there is
  // nothing to hand back.
  it("genres by Winnies", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness, { game: BY_WINNIES })), { motion: {} });

    const canvas = within(canvasElement);
    const { part, names } = genresPart(canvasElement);
    expect(names).toEqual([
      genreName("action"),
      genreName("rpg"),
      genreName("soulslike"),
    ]);
    expect(part).toHaveTextContent(t("admin.catalog.game.genresByWinnies"));
    expect(canvas.getByRole("button", {
      name: t("admin.catalog.game.setGenres"),
    })).toBeEnabled();
    expect(canvas.queryByRole("button", {
      name: t("admin.catalog.game.handBack"),
    })).toBeNull();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // Genres an Admin set (#711): said to hold against any sorting; handing the Game back to Winnies leaves it none.
  it("genres by Admin", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness, { game: BY_ADMIN })), { motion: {} });

    const canvas = within(canvasElement);
    expect(genresPart(canvasElement).names).toEqual([
      genreName("soulslike"),
    ]);
    expect(genresPart(canvasElement).part).toHaveTextContent(t("admin.catalog.game.genresByAdmin"));

    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.catalog.game.handBack"),
    }));
    expect(genresPart(canvasElement).names).toEqual([]);
    expect(genresPart(canvasElement).part).toHaveTextContent(t("admin.catalog.game.noGenres"));
    expect(canvas.queryByRole("button", {
      name: t("admin.catalog.game.handBack"),
    })).toBeNull();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // A Game Winnies found no Genre of today's list for (#712): it says so, and that a changed list sorts it again, in place
  // of waiting for its first sorting.
  it("fits no Genre", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness, {
      game: { ...GAME, review: "approved", fitsNoGenre: true },
    })), { motion: {} });

    const { part, names } = genresPart(canvasElement);
    expect(names).toEqual([]);
    expect(part).toHaveTextContent(t("admin.catalog.game.fitsNoGenre"));
    expect(part).not.toHaveTextContent(t("admin.catalog.game.noGenres"));

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // A Rejected Game: it says that none of it is suggested, and its Variants keep their own Reviews.
  it("rejected", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness, { game: REJECTED })), { motion: {} });

    const canvas = within(canvasElement);
    expect(canvas.getByText(t("admin.catalog.game.rejectedNote"))).toBeVisible();
    // Its one Variant is "no Variant", which takes no merge (#707)
    expect(within(tableOf(canvasElement, t("admin.catalog.game.winConditions"))).queryByRole("button", {
      name: new RegExp(`^${t("admin.catalog.game.merge")}`),
    })).toBeNull();
    expect(rowsOf(tableOf(canvasElement, t("admin.catalog.game.winConditions"))).map(texts)).toEqual([
      [
        t("admin.catalog.game.noWinCondition"),
        t("admin.catalog.review.unreviewed"),
        "1",
        "2",
        "0",
        t("admin.catalog.game.noExpectedTime"),
      ],
    ]);

    // Approving the Game takes the note away.
    await userEvent.click(within(canvas.getByRole("radiogroup", {
      name: t("admin.catalog.game.review"),
    })).getByRole("radio", {
      name: t("admin.catalog.review.approved"),
    }));
    expect(canvas.queryByText(t("admin.catalog.game.rejectedNote"))).toBeNull();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("long names", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness, { game: LONG })), { motion: {} });

    expect(within(canvasElement).getByText("y".repeat(80))).toBeVisible();
    expect(within(canvasElement).getByText("x".repeat(80))).toBeVisible();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // Below 1280px (spec #654) the tables scroll inside the card.
  it("long names narrow", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness, { game: LONG }), "640px"), { motion: {} });

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // A Game no Challenge points to anymore: no spellings.
  it("empty", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness, {
      game: {
        ...REJECTED,
        review: "unreviewed",
        spellings: [],
        winConditions: [],
      },
    })), { motion: {} });

    const canvas = within(canvasElement);
    expect(canvas.getByText(t("admin.catalog.game.noSpellings"))).toBeVisible();
    expect(canvas.getByText(t("admin.catalog.game.noWinConditions"))).toBeVisible();
    expect(canvas.queryByRole("table")).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  });
});
