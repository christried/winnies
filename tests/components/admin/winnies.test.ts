import type { GameMode } from "../../../shared/constants";
import type { AdminWinnie } from "../../../shared/utils/admin-winnie";
import type { ProfileSort } from "../../../shared/utils/winnie-sorts";
import type { WinnieState } from "../../../shared/utils/winnie-state";
import { within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import AdminWinnies from "../../../app/components/admin/admin-winnies.vue";
import { ADMIN_PAGE_WIDTH, adminPage } from "../support/admin-page";
import { expectHighlightedName, expectInsideTheLayout } from "../support/admin-table";
import { finish, openMenu, parkPointer } from "../support/component-checks";
import { mount } from "../support/mount";
import { colourOf } from "../support/ui-kit";
import { inLanguage, t } from "../support/words";

// The admin panel's list of Winnies (#584, spec #566 story 34), as the page hands it what the admin API answered. The
// hand-off has no admin panel: it is built from the kit in the Workspace's look (`docs/design-deviations.md`). Every
// name here is made up.

const WINNIES: AdminWinnie[] = [
  {
    id: "00000000-0000-4000-8000-0000000000a1",
    name: "Kitty vs. the world",
    createdAt: "2026-12-06T18:30:00.000Z",
    owner: { id: "00000000-0000-4000-8000-000000000001", name: "kittyspeedruns" },
    challengeCount: 7,
    state: "running",
    // A Gauntlet names its Run (spec #698)
    gameMode: "gauntlet",
    runNumber: 4,
  },
  {
    id: "00000000-0000-4000-8000-0000000000a2",
    name: "Sunday backlog",
    createdAt: "2026-11-30T09:00:00.000Z",
    owner: { id: "00000000-0000-4000-8000-000000000002", name: "moth" },
    challengeCount: 3,
    state: "paused",
    gameMode: "standard",
    runNumber: null,
  },
  {
    id: "00000000-0000-4000-8000-0000000000a3",
    name: "Souls marathon",
    createdAt: "2026-11-02T21:45:00.000Z",
    owner: { id: "00000000-0000-4000-8000-000000000001", name: "kittyspeedruns" },
    challengeCount: 50,
    state: "complete",
    gameMode: "standard",
    runNumber: null,
  },
  {
    id: "00000000-0000-4000-8000-0000000000a4",
    name: "Untitled",
    createdAt: "2026-10-17T00:10:00.000Z",
    owner: { id: "00000000-0000-4000-8000-000000000003", name: "pip" },
    challengeCount: 0,
    state: "not-started",
    gameMode: "standard",
    runNumber: null,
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
 * The list as the admin layout shows it.
 *
 * @param winnies what the admin API answered
 * @param width the page's width
 * @returns the page
 */
function page(winnies: AdminWinnie[], width?: string) {
  return adminPage(h(AdminWinnies, { winnies }), width);
}

const rowsOf = (canvasElement: HTMLElement) => within(canvasElement).getAllByRole("row").slice(1);

describe("Admin/Winnies", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  it("default", async () => {
    const canvasElement = await mount(() => page(WINNIES), { motion: {} });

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
      t("admin.winnies.columns.gameMode"),
      t("admin.winnies.columns.state"),
    ]);

    // Each Winnie with its Owner, created date, number of Challenges, Game Mode and Winnie state, in the order given.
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
      t("admin.winnies.gameMode.gauntlet", { run: 4 }),
      t("admin.winnies.state.running"),
    ]);
    expect(cells(rows[1]!).at(-1)).toBe(t("admin.winnies.state.paused"));
    expect(cells(rows[2]!).slice(-3)).toEqual([
      "50",
      t("admin.winnies.gameMode.standard"),
      t("admin.winnies.state.complete"),
    ]);
    expect(cells(rows[3]!).slice(-3)).toEqual([
      "0",
      t("admin.winnies.gameMode.standard"),
      t("admin.winnies.state.notStarted"),
    ]);
    expect(within(rows[0]!).getByRole("rowheader", { name: "Kitty vs. the world" })).toBeVisible();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // Spec #808 stories 33 to 35 (#834): the Game Mode as a chip from the Game Mode tokens, Standard in pink and Gauntlet in
  // cherry with its flame; the Winnie state as the app's state pill; the Winnie's and the Owner's names in the Look's
  // accent ink and display font.
  it("colour", async () => {
    const canvasElement = await mount(() => page(WINNIES), { motion: {} });

    const rows = rowsOf(canvasElement);
    const chipOf = (row: HTMLElement) => row.querySelector<HTMLElement>("[data-game-mode] > span")!;
    const gauntlet = chipOf(rows[0]!);
    expect(getComputedStyle(gauntlet).backgroundColor).toBe(colourOf("--mode-gauntlet-disc", "backgroundColor"));
    expect(getComputedStyle(gauntlet).color).toBe(colourOf("--mode-gauntlet-ink"));
    expect(gauntlet.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(gauntlet.textContent?.trim()).toBe(t("admin.winnies.gameMode.gauntlet", { run: 4 }));
    const standard = chipOf(rows[1]!);
    expect(getComputedStyle(standard).backgroundColor).toBe(colourOf("--mode-standard-disc", "backgroundColor"));
    expect(getComputedStyle(standard).color).toBe(colourOf("--mode-standard-ink"));
    expect(standard.querySelector("svg")).toBeNull();

    // The state pill: its icon and word, in the state's colours
    expect(rows.map(row => row.querySelector("td[data-state] > [data-state]")?.getAttribute("data-state"))).toEqual([
      "running",
      "paused",
      "complete",
      "not-started",
    ]);
    const running = rows[0]!.querySelector<HTMLElement>("td[data-state] > [data-state]")!;
    expect(getComputedStyle(running).backgroundColor).toBe(colourOf("--color-accent", "backgroundColor"));
    expect(running.querySelector("svg")).toHaveAttribute("aria-hidden", "true");

    for (const row of rows) {
      expectHighlightedName(row.querySelector("th a")!);
      expectHighlightedName(row.querySelector("[data-admin-owner-name]")!);
    }

    await parkPointer();
    await finish(canvasElement);
  });

  it("long names", async () => {
    const canvasElement = await mount(() => page(LONG), { motion: {} });

    expect(rowsOf(canvasElement)).toHaveLength(3);
    // The whole name is there, wrapped, not cut.
    expect(within(canvasElement).getByRole("rowheader", {
      name: "W".repeat(100),
    })).toBeVisible();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // 1280px is the width the panel has to be usable at (spec #566, story 51); below it the table scrolls inside its card.
  it("long names narrow", async () => {
    const canvasElement = await mount(() => page(LONG, "640px"), { motion: {} });

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("empty", async () => {
    const canvasElement = await mount(() => page([]), { motion: {} });

    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", {
      level: 1,
      name: t("admin.winnies.heading"),
    })).toBeVisible();
    expect(canvas.getByText(t("admin.winnies.empty"))).toBeVisible();
    expect(canvas.queryByRole("table")).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  });
});

/** What the page holds of the list's view: the search, the states on, the Game Mode and the sort. */
interface View {
  search: string;
  states: WinnieState[];
  mode: GameMode | "all";
  sort: ProfileSort;
}

// The page's part (#833): it holds the view the list hands up, as the address would, and shows it on the list; it asks
// no server, so the rows stay as given. What it holds is in `data-view`.
const Harness = defineComponent({
  name: "AdminWinniesHarness",
  props: {
    winnies: { type: Array as () => AdminWinnie[], required: true },
    view: { type: Object as () => View, required: true },
  },
  setup(props) {
    const view = ref<View>({ ...props.view });
    return () => h("div", {
      "data-view": JSON.stringify(view.value),
    }, [
      h(AdminWinnies, {
        "winnies": props.winnies,
        ...view.value,
        "onUpdate:search": (search: string) => view.value = { ...view.value, search },
        "onUpdate:states": (states: WinnieState[]) => view.value = { ...view.value, states },
        "onUpdate:mode": (mode: GameMode | "all") => view.value = { ...view.value, mode },
        "onUpdate:sort": (sort: ProfileSort) => view.value = { ...view.value, sort },
      }),
    ]);
  },
});

const EVERY: View = {
  search: "",
  states: [],
  mode: "all",
  sort: "created-newest",
};

/**
 * The view the page holds now.
 * @param canvasElement the mounted page
 * @returns the view
 */
function heldView(canvasElement: HTMLElement): View {
  return JSON.parse(canvasElement.querySelector<HTMLElement>("[data-view]")!.dataset.view!) as View;
}

// Spec #808 stories 30 to 32 (#833): the search, the Profile's state chips, the Game Mode and the Profile's sorts.
describe("Admin/Winnies searched, filtered and sorted", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  // The panel's width, and a phone's, where the table scrolls inside its card (spec #566, story 51)
  for (const [width, viewport] of [
    [ADMIN_PAGE_WIDTH, "desktop"],
    ["100%", "phone"],
  ] as const) {
    it(`controls on ${viewport}`, async () => {
      const canvasElement = await mount(() => adminPage(h(Harness, { winnies: WINNIES, view: EVERY }), width), { motion: {}, viewport });

      const canvas = within(canvasElement);
      await userEvent.type(canvas.getByRole("searchbox", {
        name: t("admin.winnies.search"),
      }), "kitty");
      expect(heldView(canvasElement).search).toBe("kitty");

      // The Profile's chips: several on at once, All turns them off
      const chips = canvas.getByRole("group", {
        name: t("profile.winnies.filter.label"),
      });
      const chip = (key: "running" | "paused" | "all") => within(chips).getByRole("button", {
        name: key === "all"
          ? t("profile.winnies.filter.all")
          : t(`profile.winnies.state.${key}`),
      });
      expect(chip("all")).toHaveAttribute("aria-pressed", "true");
      await userEvent.click(chip("paused"));
      await userEvent.click(chip("running"));
      expect(heldView(canvasElement).states).toEqual(["running", "paused"]);
      expect(chip("running")).toHaveAttribute("aria-pressed", "true");
      expect(chip("all")).toHaveAttribute("aria-pressed", "false");
      await userEvent.click(chip("running"));
      expect(heldView(canvasElement).states).toEqual(["paused"]);
      await userEvent.click(chip("all"));
      expect(heldView(canvasElement).states).toEqual([]);

      const modes = canvas.getByRole("radiogroup", {
        name: t("admin.winnies.modeFilter.label"),
      });
      expect(within(modes).getByRole("radio", {
        name: t("admin.winnies.modeFilter.all"),
      })).toHaveAttribute("aria-checked", "true");
      await userEvent.click(within(modes).getByRole("radio", {
        name: t("admin.winnies.modeFilter.gauntlet"),
      }));
      expect(heldView(canvasElement).mode).toBe("gauntlet");

      // The Profile's sort button, newest created first at first
      const sort = canvas.getByRole("button", {
        name: t("profile.winnies.sort.name", {
          sort: t("profile.winnies.sort.createdNewest"),
        }),
      });
      const menu = await openMenu(sort);
      await userEvent.click(within(menu).getByRole("menuitemradio", {
        name: t("profile.winnies.sort.playedOldest"),
      }));
      expect(heldView(canvasElement).sort).toBe("played-oldest");
      expect(canvas.getByRole("button", {
        name: t("profile.winnies.sort.name", {
          sort: t("profile.winnies.sort.playedOldest"),
        }),
      })).toBeVisible();

      await expectInsideTheLayout(canvasElement);
      await parkPointer();
      await finish(canvasElement);
    });
  }

  it("no match", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness, {
      winnies: [],
      view: {
        ...EVERY,
        states: ["given-up"],
        mode: "gauntlet",
      },
    })), { motion: {} });

    const canvas = within(canvasElement);
    expect(canvas.getByText(t("admin.winnies.noMatch"))).toBeVisible();
    expect(canvas.queryByText(t("admin.winnies.empty"))).toBeNull();
    expect(within(canvas.getByRole("group", {
      name: t("profile.winnies.filter.label"),
    })).getByRole("button", {
      name: t("profile.winnies.state.givenUp"),
    })).toHaveAttribute("aria-pressed", "true");

    await parkPointer();
    await finish(canvasElement);
  });
});
