import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { Placement, PlaceTarget, ShownPlayer } from "../../app/utils/players";
import type { FixtureChallenge } from "../support/run-fixtures";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import PlayerBench from "../../app/components/player/player-bench.vue";
import PlayerChips from "../../app/components/player/player-chips.vue";
import { chipsOn, placeOf, predictAssign, predictRemovePlayer } from "../../app/utils/players";
import { initials } from "../../shared/utils/initials";
import { finish, parkPointer, settled } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { expectDockedSheet, expectPhoneRowLines, expectPhoneWidth, PHONE } from "../support/phone";
import { realPointer } from "../support/real-pointer";
import { challengeRow, rowOf, sample } from "../support/run-rows";
import { expectShown, expectTooltip } from "../support/tooltip";
import { t } from "../support/words";

// Who plays what on the rows (#683, spec #481, frames 30c and 30d with their -phone frames): a row shows its Players'
// chips in the order they were put on, just before the Losses or the Counter; from the sixth on they overlap on a
// desktop, and on a phone they take a line of their own. A Won row shows none. A chip opens the Player's menu, whose
// Put on… lists the Open Challenges and the Bench; choosing one moves the Player there. The rows are the app's
// presentational `ChallengeRow` with `PlayerChips` in its `players` slot, and the Bench is `PlayerBench`; who plays what
// is the story's own, moved by the app's own rules (`~/utils/players`), as the store would.

const NAMES = [
  "Chris",
  "Lars",
  "Big Tom",
  "Steffi",
  "Mia Sophie",
  "Jule",
  "Kai",
  "Ben Ott",
  "Bea Olsen",
  "Nils",
  "Ömer",
  "Bo",
] as const;

/**
 * A team as the server answers it: the names in the order added, each with the next colour.
 * @param names the Players' names
 * @returns the Players
 */
function team(names: readonly string[]): ShownPlayer[] {
  return names.map((name, colour) => ({
    id: `player-${colour}`,
    name,
    initials: initials(name),
    colour,
  }));
}

const ELDEN = sample("Elden Ring");
const MARIO = sample("Super Mario 64");
const CUPHEAD = sample("Cuphead");
const CELESTE = sample("Celeste");
const HOLLOW = sample("Hollow Knight");
const ROWS: readonly FixtureChallenge[] = [
  ELDEN,
  MARIO,
  CUPHEAD,
  CELESTE,
  HOLLOW,
];

/**
 * Who plays what as 30c draws it: Lars on Elden Ring, five on Super Mario 64, six on Celeste, none on Cuphead, Hollow
 * Knight Won.
 */
const EVERY_CASE: [string, number[]][] = [
  [
    ELDEN.id,
    [1],
  ],
  [
    MARIO.id,
    [0, 2, 3, 4, 5],
  ],
  [
    CELESTE.id,
    [6, 7, 8, 9, 10, 11],
  ],
];

/**
 * The Bench and the rows over a team the story keeps: Put on… and a drop move a Player by the app's rules.
 * @param names the team
 * @param placed who stands where at the start: a Challenge's id and the indexes of its Players
 * @returns the render function
 */
function teamRows(names: readonly string[], placed: [string, number[]][]) {
  const Harness = defineComponent({
    name: "TeamRowsHarness",
    setup() {
      const players = ref(team(names));
      const assignments = ref<Placement[]>(placed.flatMap(([challengeId, indexes]) => indexes.map(i => ({
        challengeId,
        playerId: `player-${i}`,
      }))));
      const winnie = () => ({
        players: players.value,
        challenges: ROWS.map(c => ({ id: c.id, status: c.status })),
        assignments: assignments.value,
      });
      const places = ROWS.filter(c => c.status !== "won").map(c => ({ id: c.id, game: c.game, spec: c.spec }));

      /**
       * Moves a Player, as the store's prediction does.
       * @param playerId who
       * @param target where
       */
      function put(playerId: string, target: PlaceTarget) {
        const shown = winnie();
        predictAssign(shown, playerId, target);
        assignments.value = shown.assignments;
      }

      /**
       * Removes a Player from the team and every Challenge.
       * @param playerId who
       */
      function remove(playerId: string) {
        const shown = winnie();
        predictRemovePlayer(shown, playerId);
        assignments.value = shown.assignments;
        players.value = players.value.filter(p => p.id !== playerId);
      }

      /**
       * Renames a Player.
       * @param playerId who
       * @param name the new name
       */
      function rename(playerId: string, name: string) {
        players.value = players.value.map(p => p.id === playerId
          ? {
              ...p,
              name,
              initials: initials(name),
            }
          : p);
      }

      return () => {
        const shown = winnie();
        const playing = players.value.filter(p => placeOf(shown, p.id) !== null).map(p => p.id);
        return h("div", { class: "flex flex-col gap-3", style: "box-sizing:border-box;width:100%;max-width:1080px;margin:0 auto;padding:16px" }, [
          h(PlayerBench, {
            players: players.value,
            playing,
            places,
            onPut: put,
            onRename: rename,
            onRemove: remove,
          }),
          h("ul", { class: "m-0 flex list-none flex-col gap-(--row-gap) p-0" }, ROWS.map(c => h("li", { "key": c.id, "data-row": c.id }, [
            challengeRow(c, "running", {
              players: (challenge) => {
                const chips = chipsOn(shown, challenge.id);
                return chips.length
                  ? () => h(PlayerChips, {
                      players: chips,
                      at: challenge.id,
                      places,
                      onPut: put,
                      onRename: rename,
                      onRemove: remove,
                    })
                  : undefined;
              },
            }),
          ]))),
        ]);
      };
    },
  });
  return () => h(Harness);
}

const meta = {
  title: "Run/Players on rows",
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The chips of a row.
 * @param canvasElement the story's canvas
 * @param game the row's game
 * @returns its chip buttons, in their order
 */
function chipsOf(canvasElement: HTMLElement, game: string): HTMLElement[] {
  return [
    ...rowOf(canvasElement, game).querySelectorAll<HTMLElement>("[data-player-chip-button]"),
  ];
}

/**
 * The names a row's chips say, in their order.
 * @param canvasElement the story's canvas
 * @param game the row's game
 * @returns the accessible names
 */
function chipNames(canvasElement: HTMLElement, game: string): string[] {
  return chipsOf(canvasElement, game).map(chip => chip.querySelector(".sr-only")?.textContent ?? "");
}

/**
 * The Bench in the canvas.
 * @param canvasElement the story's canvas
 * @returns the Bench's region
 */
function benchRegion(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole("region", {
    name: t("workspace.bench.title"),
  });
}

/**
 * Opens a Player's menu from a chip or a seat with the keyboard, and Put on… in it with ArrowRight.
 * @param trigger the chip or the seat
 * @param name the Player's name: the menu's name
 * @returns the open menu, showing Put on…'s list
 */
async function openPutOn(trigger: HTMLElement, name: string) {
  trigger.focus();
  await userEvent.keyboard("{Enter}");
  const menu = await within(document.body).findByRole("menu", { name });
  const putOn = within(menu).getByRole("menuitem", {
    name: t("workspace.bench.putOn"),
  });
  await waitFor(() => expect(putOn).toHaveFocus());
  expect(putOn).toHaveAttribute("aria-haspopup", "menu");
  await userEvent.keyboard("{ArrowRight}");
  await waitFor(() => expect(within(menu).getByText(t("workspace.bench.putOnTitle", { name }))).toBeVisible());
  await settled();
  return menu;
}

export const RowsWithChips: Story = {
  name: "30c Rows with Players",
  render: teamRows(NAMES, EVERY_CASE),
  async play({ canvasElement }) {
    // Each row shows its Players in the order they were put on; a Won row shows none
    expect(chipNames(canvasElement, "Elden Ring")).toEqual(["Lars"]);
    expect(chipNames(canvasElement, "Super Mario 64")).toEqual([
      "Chris",
      "Big Tom",
      "Steffi",
      "Mia Sophie",
      "Jule",
    ]);
    expect(chipNames(canvasElement, "Celeste")).toEqual([
      "Kai",
      "Ben Ott",
      "Bea Olsen",
      "Nils",
      "Ömer",
      "Bo",
    ]);
    expect(chipsOf(canvasElement, "Hollow Knight")).toHaveLength(0);
    expect(rowOf(canvasElement, "Cuphead").querySelector("[data-row-players]")).toBeNull();
    // A chip is a button named by the full name; its picture is the initials
    const tom = within(rowOf(canvasElement, "Super Mario 64")).getByRole("button", { name: "Big Tom" });
    expect(tom).toHaveTextContent("BT");
    expect(tom.getBoundingClientRect().width).toBe(30);

    // Up to five sit 6px apart; from the sixth on they all overlap, a 16px step
    const step = (chips: HTMLElement[]) => chips.slice(1).map((chip, i) => Math.round(chip.getBoundingClientRect().left - chips[i]!.getBoundingClientRect().left));
    expect(step(chipsOf(canvasElement, "Super Mario 64"))).toEqual([36, 36, 36, 36]);
    expect(step(chipsOf(canvasElement, "Celeste"))).toEqual([16, 16, 16, 16, 16]);
    // Just before the Counter, after the game
    const mario = rowOf(canvasElement, "Super Mario 64");
    const counter = mario.querySelector("[data-row-counter]")!.getBoundingClientRect();
    expect(chipsOf(canvasElement, "Super Mario 64").at(-1)!.getBoundingClientRect().right).toBeLessThanOrEqual(counter.left);

    // Everyone stands on a Challenge: the Bench keeps its count and says so
    const region = benchRegion(canvasElement);
    expect(within(region).getByText(t("workspace.bench.everyonePlaying"))).toBeVisible();
    expect(region.querySelector("[data-bench-count]")).toHaveTextContent(t("workspace.bench.count", { n: 12, max: 12 }));
    expect(region.querySelector("[data-player-seat]")).toBeNull();

    // A resting mouse and the keyboard's focus show the full name as a tooltip, which repeats the button's name
    await expectTooltip(tom, "Big Tom", false);
    await finish(canvasElement);

    // The frame: the hover on Big Tom
    const pointer = await realPointer();
    await pointer?.hover(tom);
    await expectShown(tom);
    await settled();
  },
};

export const PutOn: Story = {
  name: "30d Put on…, from a seat and from a row",
  render: teamRows(NAMES.slice(0, 5), [
    [
      ELDEN.id,
      [1],
    ],
  ]),
  async play({ canvasElement }) {
    const region = benchRegion(canvasElement);
    // The seat's menu: Put on… first, then Rename and Remove
    const seat = within(region).getByRole("button", { name: "Big Tom" });
    let menu = await openPutOn(seat, "Big Tom");
    // The Open Challenges in the list's order, each with its Win Condition, then the Bench, which is where he stands
    const radios = within(menu).getAllByRole("menuitemradio");
    expect(radios.map(r => r.querySelector("[data-menu-label]")?.textContent?.trim())).toEqual([
      "Elden Ring",
      "Super Mario 64",
      "Cuphead",
      "Celeste",
      t("workspace.bench.benchPlace"),
    ]);
    expect(radios[0]).toHaveAccessibleName("Elden Ring");
    expect(radios[0]).toHaveAccessibleDescription(ELDEN.spec);
    expect(radios.at(-1)).toHaveAttribute("aria-checked", "true");
    expect(radios.at(-1)).toHaveFocus();
    // ArrowLeft goes back to his own items, on Put on…
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(within(menu).getByRole("menuitem", {
      name: t("workspace.bench.putOn"),
    })).toHaveFocus());
    expect(within(menu).getAllByRole("menuitem").map(item => item.querySelector("[data-menu-label]")?.textContent?.trim())).toEqual([
      t("workspace.bench.putOn"),
      t("workspace.bench.rename"),
      t("workspace.bench.remove"),
    ]);
    // Put on… again, and Super Mario 64 by its letter: Big Tom leaves the Bench for its row
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(within(menu).getAllByRole("menuitemradio").at(-1)).toHaveFocus());
    await userEvent.keyboard("s{Enter}");
    await waitFor(() => expect(chipNames(canvasElement, "Super Mario 64")).toEqual(["Big Tom"]));
    expect(within(region).queryByRole("button", { name: "Big Tom" })).toBeNull();

    // From a row: Lars moves from Elden Ring to Celeste, and the Back item goes back too
    const lars = within(rowOf(canvasElement, "Elden Ring")).getByRole("button", { name: "Lars" });
    menu = await openPutOn(lars, "Lars");
    const elden = within(menu).getByRole("menuitemradio", { name: "Elden Ring" });
    expect(elden).toHaveAttribute("aria-checked", "true");
    expect(elden).toHaveFocus();
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: t("workspace.bench.back"),
    }));
    await waitFor(() => expect(within(menu).getByRole("menuitem", {
      name: t("workspace.bench.putOn"),
    })).toHaveFocus());
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: t("workspace.bench.putOn"),
    }));
    await userEvent.click(await within(menu).findByRole("menuitemradio", { name: "Celeste" }));
    await waitFor(() => expect(chipNames(canvasElement, "Celeste")).toEqual(["Lars"]));
    expect(chipsOf(canvasElement, "Elden Ring")).toHaveLength(0);
    // Back to the Bench from Put on…
    const moved = within(rowOf(canvasElement, "Celeste")).getByRole("button", { name: "Lars" });
    menu = await openPutOn(moved, "Lars");
    await userEvent.click(within(menu).getByRole("menuitemradio", {
      name: t("workspace.bench.benchPlace"),
    }));
    await waitFor(() => expect(within(region).getByRole("button", { name: "Lars" })).toBeVisible());
    await settled();
    await parkPointer();
    await finish(canvasElement);

    // The frame: Put on… open on Big Tom, as 30d draws it
    await openPutOn(within(rowOf(canvasElement, "Super Mario 64")).getByRole("button", { name: "Big Tom" }), "Big Tom");
    await parkPointer();
  },
};

export const PhoneRowsWithChips: Story = {
  name: "30c Rows with Players, phone",
  parameters: PHONE,
  render: teamRows(NAMES, EVERY_CASE),
  async play({ canvasElement }) {
    expectPhoneWidth();
    for (const game of ["Elden Ring", "Super Mario 64", "Celeste"]) {
      const row = rowOf(canvasElement, game);
      expectPhoneRowLines(row);
      // The chips have a line of their own, between the game and the play bar, centred
      const line = row.querySelector("[data-row-players]")!.getBoundingClientRect();
      const name = row.querySelector("[data-name]")!.getBoundingClientRect();
      const timer = row.querySelector("[role=timer]")!.getBoundingClientRect();
      expect(line.top).toBeGreaterThanOrEqual(name.bottom);
      expect(timer.top).toBeGreaterThanOrEqual(line.bottom);
      const card = row.querySelector("[data-mid]")!.getBoundingClientRect();
      const chips = chipsOf(canvasElement, game);
      const first = chips[0]!.getBoundingClientRect();
      const last = chips.at(-1)!.getBoundingClientRect();
      expect(Math.abs((first.left + last.right) / 2 - (card.left + card.right) / 2)).toBeLessThanOrEqual(3);
      // 36px chips in 44px targets, 8px apart, side by side
      for (const chip of chips) {
        expect(chip.getBoundingClientRect().width).toBe(44);
        expect(chip.querySelector("[data-player-chip]")!.getBoundingClientRect().width).toBe(36);
      }
    }
    // A row without chips has no such line
    for (const game of ["Cuphead", "Hollow Knight"]) {
      expect(rowOf(canvasElement, game).querySelector("[data-row-players]")).toBeNull();
      expectPhoneRowLines(rowOf(canvasElement, game));
    }
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const PhonePutOn: Story = {
  name: "30d Put on…, phone",
  parameters: PHONE,
  render: teamRows(NAMES.slice(0, 5), [
    [
      ELDEN.id,
      [1, 2],
    ],
  ]),
  async play({ canvasElement }) {
    expectPhoneWidth();
    // A tap on a row's chip opens the Player's menu as the phone's sheet
    const tom = within(rowOf(canvasElement, "Elden Ring")).getByRole("button", { name: "Big Tom" });
    await userEvent.click(tom);
    const menu = await within(document.body).findByRole("menu", { name: "Big Tom" });
    await expectDockedSheet(menu);
    // Put on… replaces the sheet's list, its title says whom, and Back goes back
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: t("workspace.bench.putOn"),
    }));
    const sheet = menu.closest<HTMLElement>("[role=dialog]") ?? document.body;
    await waitFor(() => expect(within(sheet).getByText(t("workspace.bench.putOnTitle", { name: "Big Tom" }))).toBeVisible());
    expect(within(menu).getByRole("menuitemradio", { name: "Elden Ring" })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: t("workspace.bench.back"),
    }));
    await waitFor(() => expect(within(menu).getByRole("menuitem", {
      name: t("workspace.bench.rename"),
    })).toBeVisible());
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: t("workspace.bench.putOn"),
    }));
    await userEvent.click(await within(menu).findByRole("menuitemradio", { name: "Cuphead" }));
    await waitFor(() => expect(chipNames(canvasElement, "Cuphead")).toEqual(["Big Tom"]));
    expect(chipNames(canvasElement, "Elden Ring")).toEqual(["Lars"]);
    expectPhoneWidth();
    await settled();
    await parkPointer();
    await finish(canvasElement);

    // The frame: Put on… open in the sheet
    await userEvent.click(within(rowOf(canvasElement, "Cuphead")).getByRole("button", { name: "Big Tom" }));
    const again = await within(document.body).findByRole("menu", { name: "Big Tom" });
    await userEvent.click(within(again).getByRole("menuitem", {
      name: t("workspace.bench.putOn"),
    }));
    await settled();
  },
};
