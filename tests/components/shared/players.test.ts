import type { SharedWinnie } from "../../../app/utils/shared-view";
import { waitFor, within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { h, shallowRef } from "vue";
import SharedView from "../../../app/components/shared/shared-view.vue";
import { finish, parkPointer } from "../support/component-checks";
import { i18n } from "../support/i18n";
import { frames, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { expectPhoneWidth } from "../support/phone";
import { rowOf } from "../support/run-rows";
import { SHARED_PLAYERS, SHARED_SAMPLE, SHARED_TEAM, SHARED_WINNERS } from "../support/shared-fixtures";
import { sharedPage } from "../support/shared-frame";
import { SHARE_URL } from "../support/shell-fixtures";
import { step } from "../support/step";
import { discSlices, winnerNames, winnersIn } from "../support/team";
import { colourOf } from "../support/ui-kit";
import { holdStill } from "../support/winniebert-picture";
import { t } from "../support/words";

// The Players on the Shared View (spec #481, #685; frames 30g and 30g-phone): each row's chips or All, read-only, and
// one legend of the team between the summary and the list. With Players off the snapshot carries no team and the page
// is 17b as before. A change of Players comes with the next poll and gets no change highlight. A Won row shows its
// Winners (#799): greyed chips by the names of the Won, or the greyed All, read-only; they come and go with a Won and an
// un-win, with the next poll too.

/**
 * The Shared View of a snapshot, on the layout's page.
 * @param winnie where to read the snapshot's Winnie, as a test changes it
 * @returns the render function
 */
function sharedFrame(winnie: () => SharedWinnie) {
  return () => () => sharedPage(() => [
    h(SharedView, {
      winnie: winnie(),
      shareUrl: SHARE_URL,
      themePreference: "system",
      systemTheme: "light",
      reduceMotion: false,
      deviceReducesMotion: false,
      language: i18n.global.locale.value,
    }),
  ]);
}

/**
 * The legend of the team.
 * @param canvasElement the part's container
 * @returns its region, named by its heading
 */
function legendOf(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole("region", {
    name: t("shared.players.heading"),
  });
}

/**
 * The read-only chips of a row, left to right.
 * @param row the row
 * @returns each chip's picture, named by the full name or "All Players"
 */
const chipsOf = (row: HTMLElement) => within(row).queryAllByRole("img").filter(img => img.closest("[data-shared-chips]"));

/**
 * Checks the legend: "Players", then every Player in the order added, each with their chip and full name.
 * @param canvasElement the part's container
 */
function expectLegend(canvasElement: HTMLElement) {
  const legend = legendOf(canvasElement);
  expect(within(legend).getByRole("heading", {
    name: t("shared.players.heading"),
  })).toBeVisible();
  const items = within(legend).getAllByRole("listitem");
  expect(items.map(item => item.querySelector("[data-player-chip]")?.textContent.trim())).toEqual(SHARED_PLAYERS.map(p => p.initials));
  // The chip is a picture: each item reads as the full name.
  expect(items.map(item => item.querySelector("[data-player-chip]")?.getAttribute("aria-hidden"))).toEqual(SHARED_PLAYERS.map(() => "true"));
  expect(items.map(item => item.textContent.replace(/\s+/g, " ").trim())).toEqual(SHARED_PLAYERS.map(p => `${p.initials}${p.name}`));
  // No All in the legend: its chip says what it is.
  expect(legend.querySelector("[data-all-chip]")).toBeNull();
}

/**
 * Checks each row's chips: Lars on Elden Ring, six on Super Mario 64, All on Cuphead, two on Celeste, none on the rest
 * (Won Hades too, which a stale assignment names).
 * @param canvasElement the part's container
 */
function expectRowChips(canvasElement: HTMLElement) {
  const names = (game: string) => chipsOf(rowOf(canvasElement, game)).map(chip => chip.getAttribute("aria-label"));
  expect(names("Elden Ring")).toEqual(["Lars"]);
  expect(names("Super Mario 64")).toEqual([
    "Chris",
    "Big Tom",
    "Steffi",
    "Mia Sophie",
    "Max",
    "Lars",
  ]);
  expect(names("Cuphead")).toEqual([
    t("workspace.bench.allName"),
  ]);
  // All's disc: the team's colours, in the order added (#798)
  const disc = rowOf(canvasElement, "Cuphead").querySelector("[data-all-disc]")!;
  expect(discSlices(disc)).toEqual(SHARED_PLAYERS.map(p => colourOf(`--player-${p.colour + 1}`, "backgroundColor")));
  expect(names("Celeste")).toEqual(["Ben Okafor", "Bea Ortiz"]);
  for (const game of ["Dark Souls III", "Hades", "Hollow Knight"])
    expect(names(game), game).toEqual([]);
  // Read-only: no control, no tooltip.
  for (const chip of canvasElement.querySelectorAll("[data-shared-chips] *")) {
    expect(chip.closest("button")).toBeNull();
    expect(chip.getAttribute("title")).toBeNull();
  }
}

/**
 * Checks the Won rows' Winners: greyed, in the record's order, by the names of the Won, All's disc in the colours of the
 * Winners still on the team, and nothing to press, focus or hover; the Open rows keep their live chips.
 * @param canvasElement the part's container
 */
function expectWinners(canvasElement: HTMLElement) {
  expectRowChips(canvasElement);
  expect(winnerNames(canvasElement, "Hollow Knight")).toEqual([
    "Lars",
    "Tom",
    "Ömer",
  ]);
  // All won Hades: the greyed pill, not Chris's stale assignment.
  expect(winnerNames(canvasElement, "Hades")).toEqual([
    t("workspace.bench.allName"),
  ]);
  expect(winnerNames(canvasElement, "Tetris Effect")).toEqual([
    "Chris",
    "Big Tom",
    "Steffi",
    "Mia Sophie",
    "Max",
    "Lars",
  ]);
  for (const game of [
    "Elden Ring",
    "Super Mario 64",
    "Cuphead",
    "Celeste",
    "Dark Souls III",
  ])
    expect(winnersIn(rowOf(canvasElement, game)), game).toBeNull();
  // Greyed: the sunken well's fill and the muted ink, not the Player's colour.
  const hollow = [
    ...winnersIn(rowOf(canvasElement, "Hollow Knight"))!.querySelectorAll<HTMLElement>("[data-player-chip]"),
  ];
  expect(hollow.map(chip => chip.textContent.trim())).toEqual(["L", "T", "Ö"]);
  for (const chip of hollow) {
    expect(chip).toHaveAttribute("data-greyed");
    expect(getComputedStyle(chip).backgroundColor).toBe(colourOf("--color-surface-sunken", "backgroundColor"));
    expect(getComputedStyle(chip).color).toBe(colourOf("--color-text-muted"));
  }
  // All's greyed disc: Chris, Lars and Big Tom, still on the team; removed Ömer's slice is gone.
  const pill = winnersIn(rowOf(canvasElement, "Hades"))!.querySelector("[data-all-chip]")!;
  expect(pill).toHaveAttribute("data-greyed");
  const disc = pill.querySelector("[data-all-disc]")!;
  expect(disc).toHaveAttribute("data-greyed");
  expect(discSlices(disc)).toEqual(SHARED_PLAYERS.slice(0, 3).map(p => colourOf(`--player-${p.colour + 1}`, "backgroundColor")));
  // Read-only: no control, no tooltip.
  for (const part of canvasElement.querySelectorAll("[data-winners] *")) {
    expect(part.closest("button")).toBeNull();
    expect(part.getAttribute("title")).toBeNull();
    expect(part.getAttribute("tabindex")).toBeNull();
  }
}

const winning = shallowRef<SharedWinnie>(SHARED_TEAM);

const update = shallowRef<SharedWinnie>(SHARED_TEAM);

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

describe("Shared/Players", {
  tags: ["frame:broadcast"],
}, () => {
  it("30g Players and the legend", async () => {
    const canvasElement = await mount((sharedFrame(() => SHARED_TEAM))(), { motion: MOTION });
    await step("the legend sits between the summary and the list, with the team in the order added", () => {
      expectLegend(canvasElement);
      const legend = legendOf(canvasElement).getBoundingClientRect();
      const hero = canvasElement.querySelector("[data-hero]")!.getBoundingClientRect();
      const heading = within(canvasElement).getByRole("heading", {
        level: 2,
        name: t("shared.list.heading"),
      }).getBoundingClientRect();
      expect(legend.top).toBeGreaterThan(hero.bottom);
      expect(legend.bottom).toBeLessThan(heading.top);
      // Desktop: one wrapping line, the first two side by side.
      const [chris, lars] = within(legendOf(canvasElement)).getAllByRole("listitem").map(item => item.getBoundingClientRect());
      expect(lars!.top).toBe(chris!.top);
      expect(lars!.left).toBeGreaterThan(chris!.right);
    });

    await step("each row shows its Players' chips or All, read-only, named by the full name", () => {
      expectRowChips(canvasElement);
    });

    await step("desktop: the chips sit on the game's line, before the Counter and the Challenge Timer, 30px each", () => {
      const row = rowOf(canvasElement, "Super Mario 64");
      const chips = chipsOf(row).map(chip => chip.getBoundingClientRect());
      const counter = row.querySelector("[data-counter]")!.getBoundingClientRect();
      const game = row.querySelector("[data-name]")!.getBoundingClientRect();
      for (const chip of chips) {
        expect(chip.height).toBe(30);
        expect(chip.right).toBeLessThan(counter.left);
        expect(chip.left).toBeGreaterThan(game.left);
      }
      // From the sixth chip on they overlap.
      expect(chips[1]!.left).toBeLessThan(chips[0]!.right);
      // Fewer than six stand apart.
      const [ben, bea] = chipsOf(rowOf(canvasElement, "Celeste")).map(chip => chip.getBoundingClientRect());
      expect(bea!.left).toBeGreaterThan(ben!.right);
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("30g Players and the legend, phone", async () => {
    const canvasElement = await mount((sharedFrame(() => SHARED_TEAM))(), { motion: MOTION, viewport: "phone" });
    expectPhoneWidth();

    await step("the legend lists the team in two columns", () => {
      expectLegend(canvasElement);
      const [chris, lars, tom] = within(legendOf(canvasElement)).getAllByRole("listitem").map(item => item.getBoundingClientRect());
      expect(lars!.top).toBe(chris!.top);
      expect(tom!.top).toBeGreaterThan(chris!.bottom);
      expect(tom!.left).toBe(chris!.left);
    });

    await step("each row's chips get a line of their own under the game, wrapping, above the status and the timer", () => {
      expectRowChips(canvasElement);
      const row = rowOf(canvasElement, "Super Mario 64");
      const chips = chipsOf(row).map(chip => chip.getBoundingClientRect());
      const game = row.querySelector("[data-spec]")!.getBoundingClientRect();
      const status = row.querySelector("[data-status-chip]")!.getBoundingClientRect();
      for (const chip of chips) {
        expect(chip.height).toBe(30);
        expect(chip.top).toBeGreaterThan(game.bottom);
        expect(chip.bottom).toBeLessThan(status.top);
      }
      // Side by side, 8px apart: no overlap on a phone.
      expect(chips[1]!.left - chips[0]!.right).toBe(8);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("30g Won rows with their Winners", async () => {
    const canvasElement = await mount((sharedFrame(() => SHARED_WINNERS))(), { motion: MOTION });
    await step("each Won row shows its Winners, greyed, read-only, by the names of the Won", () => {
      expectWinners(canvasElement);
    });

    await step("desktop: on the game's line before the Counter, 30px each, overlapping from the sixth", () => {
      const row = rowOf(canvasElement, "Tetris Effect");
      const chips = within(winnersIn(row)!).getAllByRole("img").map(chip => chip.getBoundingClientRect());
      const counter = row.querySelector("[data-counter]")!.getBoundingClientRect();
      const game = row.querySelector("[data-name]")!.getBoundingClientRect();
      for (const chip of chips) {
        expect(chip.height).toBe(30);
        expect(chip.right).toBeLessThan(counter.left);
        expect(chip.left).toBeGreaterThan(game.left);
      }
      expect(chips[1]!.left).toBeLessThan(chips[0]!.right);
      const [lars, tom] = within(winnersIn(rowOf(canvasElement, "Hollow Knight"))!).getAllByRole("img").map(chip => chip.getBoundingClientRect());
      expect(tom!.left - lars!.right).toBe(6);
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("30g Won rows with their Winners, phone", async () => {
    const canvasElement = await mount((sharedFrame(() => SHARED_WINNERS))(), { motion: MOTION, viewport: "phone" });
    expectPhoneWidth();

    await step("the Winners get a line of their own under the game, above the status, 8px apart", () => {
      expectWinners(canvasElement);
      const row = rowOf(canvasElement, "Tetris Effect");
      const chips = within(winnersIn(row)!).getAllByRole("img").map(chip => chip.getBoundingClientRect());
      const game = row.querySelector("[data-spec]")!.getBoundingClientRect();
      const status = row.querySelector("[data-status-chip]")!.getBoundingClientRect();
      for (const chip of chips) {
        expect(chip.height).toBe(30);
        expect(chip.top).toBeGreaterThan(game.bottom);
        expect(chip.bottom).toBeLessThan(status.top);
      }
      expect(chips[1]!.left - chips[0]!.right).toBe(8);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("30g A Won and an un-win arrive: the Winners follow", async () => {
    winning.value = SHARED_TEAM;
    const canvasElement = await mount(sharedFrame(() => winning.value)(), { motion: MOTION });
    const souls = SHARED_TEAM.challenges.find(c => c.game === "Dark Souls III")!;
    const status = (next: "won" | "active") => SHARED_TEAM.challenges.map(c => c.id === souls.id
      ? { ...c, status: next }
      : c);
    await step("Dark Souls III is Won by Ben and Bea: the next poll brings its Winners", async () => {
      await withMotion("reduce", async () => {
        expect(winnersIn(rowOf(canvasElement, "Dark Souls III"))).toBeNull();
        winning.value = {
          ...SHARED_TEAM,
          challenges: status("won"),
          winners: [
            {
              challengeId: souls.id,
              playerId: "p-ben",
              name: "Ben Okafor",
              initials: "BO",
              all: false,
            },
            {
              challengeId: souls.id,
              playerId: "p-bea",
              name: "Bea Ortiz",
              initials: "BO",
              all: false,
            },
          ],
        };
        await frames();
        await waitFor(() => expect(winnerNames(canvasElement, "Dark Souls III")).toEqual(["Ben Okafor", "Bea Ortiz"]));
      });
    });
    await step("it is un-won: the next poll takes them away", async () => {
      await withMotion("reduce", async () => {
        winning.value = {
          ...SHARED_TEAM,
          challenges: status("active"),
          winners: [],
        };
        await frames();
        await waitFor(() => expect(winnersIn(rowOf(canvasElement, "Dark Souls III"))).toBeNull());
      });
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("30g With Players off: 17b as before", async () => {
    const canvasElement = await mount((sharedFrame(() => SHARED_SAMPLE))(), { motion: MOTION });
    expect(within(canvasElement).queryByRole("region", {
      name: t("shared.players.heading"),
    })).toBeNull();
    expect(canvasElement.querySelector("[data-shared-chips]")).toBeNull();
    expect(canvasElement.querySelector("[data-player-chip], [data-all-chip]")).toBeNull();
    await finish(canvasElement);
  });

  it("30g With a team of nobody", async () => {
    const canvasElement = await mount((sharedFrame(() => ({ ...SHARED_TEAM, players: [], assignments: [] })))(), { motion: MOTION });
    expect(within(canvasElement).queryByRole("region", {
      name: t("shared.players.heading"),
    })).toBeNull();
    // Not even Cuphead's All: there is no team to play it.
    expect(canvasElement.querySelector("[data-player-chip], [data-all-chip]")).toBeNull();
    await finish(canvasElement);
  });

  it("30g A change of Players arrives: no highlight", async () => {
    update.value = SHARED_TEAM;
    const canvasElement = await mount(sharedFrame(() => update.value)(), { motion: MOTION });
    await step("Lars moves from Elden Ring to Dark Souls III and All leaves Cuphead: the chips follow, no row is ringed", async () => {
      await withMotion("reduce", async () => {
        const eldenId = SHARED_TEAM.challenges.find(c => c.game === "Elden Ring")!.id;
        const soulsId = SHARED_TEAM.challenges.find(c => c.game === "Dark Souls III")!.id;
        update.value = {
          ...SHARED_TEAM,
          challenges: SHARED_TEAM.challenges.map(c => ({ ...c, allPlayers: false })),
          assignments: SHARED_TEAM.assignments!.map(a => a.challengeId === eldenId
            ? { ...a, challengeId: soulsId }
            : a),
        };
        await frames();
        await waitFor(() => expect(chipsOf(rowOf(canvasElement, "Dark Souls III")).map(c => c.getAttribute("aria-label"))).toEqual(["Lars"]));
        expect(chipsOf(rowOf(canvasElement, "Elden Ring"))).toEqual([]);
        expect(chipsOf(rowOf(canvasElement, "Cuphead"))).toEqual([]);
        await frames();
        expect(canvasElement.querySelectorAll("[data-highlight]")).toHaveLength(0);
      });
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });
});
