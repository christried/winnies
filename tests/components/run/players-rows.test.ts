import type { PlaceChange, Placement, Winner } from "../../../app/utils/players";
import type { FixtureChallenge } from "../support/run-fixtures";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import PlayerBench from "../../../app/components/player/player-bench.vue";
import PlayerChips from "../../../app/components/player/player-chips.vue";
import PlayerWinners from "../../../app/components/player/player-winners.vue";
import { providePlayerDrag } from "../../../app/composables/use-player-drag";
import { ALL, allOn, chipsOn, placesOf, predictAssign, predictRemovePlayer, benchOf as seatedOf, winnersOn } from "../../../app/utils/players";
import { initials } from "../../../shared/utils/initials";
import { finish, parkPointer, settled } from "../support/component-checks";
import { mount } from "../support/mount";
import { expectDockedSheet, expectPhoneRowLines, expectPhoneWidth } from "../support/phone";
import { realPointer } from "../support/real-pointer";
import { challengeRow, rowOf, sample } from "../support/run-rows";
import { benchOf, expectWinnersInColour, seatNames, team, winnerNames, wonBy } from "../support/team";
import { expectShown, expectTooltip } from "../support/tooltip";
import { colourOf } from "../support/ui-kit";
import { t } from "../support/words";

// Who plays what on the rows (#683, spec #481, frames 30c and 30d with their -phone frames): a row shows its Players'
// chips in the order they were put on, just before the Losses or the Counter; from the sixth on they overlap on a
// desktop, and on a phone they take a line of their own. A Won row shows none. A chip opens the Player's menu, whose
// Put on… lists the Open Challenges and the Bench; choosing one moves the Player there. The rows are the app's
// presentational `ChallengeRow` with `PlayerChips` in its `players` slot, and the Bench is `PlayerBench`; who plays what
// is the test's own, moved by the app's own rules (`~/utils/players`), as the store would.
//
// With All and "several at once" (#684): All's chip and seat, and Put on…'s check boxes. A Won row's Winners (#799): the
// tests at the end.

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
/** How the test's Winnie starts, beyond who stands where. */
interface TeamOptions {
  /** "A Player can be on several Challenges at once" (#684). */
  several?: boolean;
  /** The Challenges All is on, by id (#684). */
  all?: string[];
  /** The rows, the sample's five unless said. */
  rows?: readonly FixtureChallenge[];
  /** The Won Challenges' Winners, as the read sends them (#799). */
  winners?: Winner[];
  /** Hears every put the Bench, a row or a drop asks for. */
  onPut?: (who: string, change: PlaceChange) => void;
}
/**
 * The Bench and the rows over a team the test keeps: Put on… and a drop move a Player, or All, by the app's rules, the
 * drop through the Workspace's own drag (`providePlayerDrag`). A Won
 * row shows its Winners (#799), by the app's rule too.
 * @param names the team
 * @param placed who stands where at the start: a Challenge's id and the indexes of its Players
 * @param options the switch "several at once", where All stands, the rows and the Winners
 * @returns the render function
 */
function teamRows(names: readonly string[], placed: [string, number[]][], options: TeamOptions = {}) {
  const Harness = defineComponent({
    name: "TeamRowsHarness",
    setup() {
      const players = ref(team(names));
      const assignments = ref<Placement[]>(placed.flatMap(([challengeId, indexes]) => indexes.map(i => ({
        challengeId,
        playerId: `player-${i}`,
      }))));
      const all = ref<string[]>(options.all ?? []);
      const several = options.several ?? false;
      const rows = options.rows ?? ROWS;
      const winnie = () => ({
        players: players.value,
        severalAtOnce: several,
        challenges: rows.map(c => ({
          id: c.id,
          status: c.status,
          allPlayers: all.value.includes(c.id),
        })),
        assignments: assignments.value,
        winners: options.winners ?? [],
      });
      const places = rows.filter(c => c.status !== "won").map(c => ({ id: c.id, game: c.game, spec: c.spec }));

      /**
       * Puts a Player or All somewhere, or takes them off a Challenge, as the store's prediction does.
       * @param who a Player's id, or All
       * @param change where to, and how
       */
      function put(who: string, change: PlaceChange) {
        options.onPut?.(who, change);
        const shown = winnie();
        predictAssign(shown, who, change);
        assignments.value = shown.assignments;
        all.value = shown.challenges.filter(c => c.allPlayers).map(c => c.id);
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

      const drag = providePlayerDrag(put, who => placesOf(winnie(), who), [
        () => assignments.value,
        () => all.value.join(" "),
      ]);
      /**
       * A pointer went down on a chip, as the Workspace's Bench and rows press theirs into the drag.
       * @param from the row it stands on, or null on the Bench
       * @returns the press handler
       */
      const press = (from: string | null) => (who: string, event: PointerEvent) => {
        const player = who === ALL
          ? ALL
          : players.value.find(p => p.id === who);
        if (player)
          drag.press(player, from, event);
      };

      return () => {
        const shown = winnie();
        const seated = seatedOf(shown);
        const playing = players.value.filter(p => !seated.includes(p)).map(p => p.id);
        const where = (who: string) => placesOf(shown, who);
        return h("div", { class: "flex flex-col gap-3", style: "box-sizing:border-box;width:100%;max-width:1080px;margin:0 auto;padding:16px" }, [
          h(PlayerBench, {
            players: players.value,
            playing,
            places,
            allAt: placesOf(shown, ALL),
            at: Object.fromEntries(players.value.map(p => [
              p.id,
              where(p.id),
            ])),
            several,
            onPut: put,
            onPress: press(null),
            onRename: rename,
            onRemove: remove,
          }),
          h("ul", { class: "m-0 flex list-none flex-col gap-(--row-gap) p-0" }, rows.map(c => h("li", { "key": c.id, "data-row": c.id }, [
            challengeRow(c, "running", {
              players: (challenge) => {
                const winners = winnersOn(shown, challenge.id);
                if (winners)
                  return () => h(PlayerWinners, { winners });
                const chips = chipsOn(shown, challenge.id);
                const withAll = allOn(shown, challenge.id);
                return chips.length || withAll
                  ? () => h(PlayerChips, {
                      players: chips,
                      all: withAll,
                      allColours: players.value.map(p => p.colour),
                      at: challenge.id,
                      places,
                      placesOf: where,
                      several,
                      onPut: put,
                      onPress: press(challenge.id),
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
/**
 * The chips of a row.
 * @param canvasElement the part's container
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
 * @param canvasElement the part's container
 * @param game the row's game
 * @returns the accessible names
 */
function chipNames(canvasElement: HTMLElement, game: string): string[] {
  return chipsOf(canvasElement, game).map(chip => chip.querySelector(".sr-only")?.textContent ?? "");
}
/**
 * A row's All chip (#684).
 * @param canvasElement the part's container
 * @param game the row's game
 * @returns its button, named "All Players"
 */
function allChipOf(canvasElement: HTMLElement, game: string) {
  return within(rowOf(canvasElement, game)).getByRole("button", {
    name: t("workspace.bench.allName"),
  });
}
/**
 * The places of Put on…, by their label: check boxes with "several at once" (#684), radios without.
 * @param menu the open menu
 * @param role the places' role: check boxes unless said
 * @returns each place's label and whether it is ticked
 */
function ticks(menu: HTMLElement, role: "menuitemcheckbox" | "menuitemradio" = "menuitemcheckbox"): [string, boolean][] {
  return within(menu).getAllByRole(role).map(box => [
    box.querySelector("[data-menu-label]")?.textContent?.trim() ?? "",
    box.getAttribute("aria-checked") === "true",
  ]);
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
/**
 * Opens a Player's Put on…: with the keyboard on a desktop (`openPutOn`), with taps in the sheet on a phone.
 * @param trigger the chip or the seat
 * @param name the Player's name: the menu's name
 * @param viewport which
 * @returns the open menu, showing Put on…'s list
 */
async function openPutOnIn(trigger: HTMLElement, name: string, viewport: "desktop" | "phone") {
  if (viewport === "desktop")
    return openPutOn(trigger, name);
  await userEvent.click(trigger);
  const menu = await within(document.body).findByRole("menu", { name });
  await expectDockedSheet(menu);
  await userEvent.click(within(menu).getByRole("menuitem", {
    name: t("workspace.bench.putOn"),
  }));
  const sheet = menu.closest<HTMLElement>("[role=dialog]") ?? document.body;
  await waitFor(() => expect(within(sheet).getByText(t("workspace.bench.putOnTitle", { name }))).toBeVisible());
  await settled();
  return menu;
}
/**
 * Sends one pointer event of the test's one mouse, at a place in the window.
 * @param type the event
 * @param target where it is dispatched: the chip for the press, the window for the rest, as the drag listens
 * @param at the pointer's place
 * @param at.x px from the window's left
 * @param at.y px from its top
 */
function chipPointer(type: "pointerdown" | "pointermove" | "pointerup", target: EventTarget, { x, y }: { x: number; y: number }) {
  target.dispatchEvent(new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    isPrimary: true,
    pointerType: "mouse",
    button: 0,
    clientX: x,
    clientY: y,
  }));
}
/**
 * Carries a Bench seat onto a row with the mouse and lets it go there (#683, frame 30e).
 * @param canvasElement the part's container
 * @param name the seat's Player
 * @param game the row it is let go on
 */
async function dropSeat(canvasElement: HTMLElement, name: string, game: string) {
  const seat = within(benchOf(canvasElement)).getByRole("button", { name });
  const from = seat.getBoundingClientRect();
  const start = { x: from.left + from.width / 2, y: from.top + from.height / 2 };
  chipPointer("pointerdown", seat, start);
  const row = rowOf(canvasElement, game).querySelector("[data-name]")!.getBoundingClientRect();
  const end = { x: row.left + row.width / 2, y: row.top + row.height / 2 };
  // Two steps, as a hand moves: the first past the 6px a click may move
  chipPointer("pointermove", window, { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 });
  await nextTick();
  chipPointer("pointermove", window, end);
  await nextTick();
  chipPointer("pointerup", window, end);
  await nextTick();
}
// All (#684, frames 30a, 30b and 30c): the whole team on a Challenge as one chip, All's disc in the team's colours
// (#798). The Bench's first seat, from 2 Players; its menu holds Put on… alone. A row with All shows the All chip and no
// Player; All and single Players exclude each other both ways. With "several at once" All goes on any number of
// Challenges and its places are check boxes; under the one-Challenge rule (#798) they are radios, All puts every Player
// on its Challenge, and a single Player put anywhere takes All off.
const ALL_ON_CUPHEAD: [string, number[]][] = [
  [
    ELDEN.id,
    [1],
  ],
  [
    MARIO.id,
    [2, 3],
  ],
];
// "A Player can be on several Challenges at once" (#684, frame 30d-phone): Put on…'s places are check boxes under the
// line that says so. Ticking one adds the Player there, unticking takes them off it alone, and the Bench, "Off every
// Challenge", takes them off every one. Big Tom stands on two rows.
const TOM_ON_TWO: [string, number[]][] = [
  [
    ELDEN.id,
    [1, 2],
  ],
  [
    CUPHEAD.id,
    [2],
  ],
];
// The Winners (spec #791 stories 31–36, #799): a Won row shows who stood on it at the Won, by the names they had then, as
// chips in their Players' colours, faded (#855), in the record's order, or the All chip when All won it, whose disc
// keeps the colours of the Winners still on the team, faded the same way. They are pictures in a group named "Winners", not buttons: no menu, no drag, no tooltip; the
// Players themselves are back on the Bench. Hollow Knight was won by Lars, Big Tom while he was Tom, and Ömer, since
// removed; Hades by All, while the team was Chris, Lars, Tom and Ömer; Tetris Effect by six. Lars plays Elden Ring now.
const HADES = sample("Hades");
const TETRIS = sample("Tetris Effect");
const WINNER_NAMES = NAMES.slice(0, 6);
const WINNER_ROWS: readonly FixtureChallenge[] = [
  ELDEN,
  HOLLOW,
  HADES,
  TETRIS,
];
const WINNERS: Winner[] = [
  ...wonBy(HOLLOW.id, [
    ["Lars", "player-1"],
    ["Tom", "player-2"],
    ["Ömer", null],
  ]),
  ...wonBy(HADES.id, [
    ["Chris", "player-0"],
    ["Lars", "player-1"],
    ["Tom", "player-2"],
    ["Ömer", null],
  ], true),
  ...wonBy(TETRIS.id, WINNER_NAMES.map((name, index) => [name, `player-${index}`])),
];
/**
 * A row's Winners, the group named "Winners".
 * @param canvasElement the part's container
 * @param game the row's game
 * @returns the group
 */
function winnersOf(canvasElement: HTMLElement, game: string) {
  return within(rowOf(canvasElement, game)).getByRole("group", {
    name: t("common.winners"),
  });
}
/**
 * Checks what every Won row shows: its Winners, in their Players' colours faded, in the record's order, by the names of the Won, and nothing to
 * press, focus or pick up; the Open row keeps its live chip.
 * @param canvasElement the part's container
 */
function expectWinners(canvasElement: HTMLElement) {
  expect(winnerNames(canvasElement, "Hollow Knight")).toEqual([
    "Lars",
    "Tom",
    "Ömer",
  ]);
  expect(winnerNames(canvasElement, "Hades")).toEqual([
    t("workspace.bench.allName"),
  ]);
  expect(winnerNames(canvasElement, "Tetris Effect")).toEqual([...WINNER_NAMES]);
  const hollow = [
    ...winnersOf(canvasElement, "Hollow Knight").querySelectorAll<HTMLElement>("[data-player-chip]"),
  ];
  expect(hollow.map(chip => chip.textContent)).toEqual(["L", "T", "Ö"]);
  // In their Players' colours, faded (#855): Lars's and Big Tom's; Ömer's is gone with him. The live chip of Lars on
  // Elden Ring keeps the full colour.
  expectWinnersInColour(winnersOf(canvasElement, "Hollow Knight"), [1, 2, null]);
  expectWinnersInColour(winnersOf(canvasElement, "Tetris Effect"), [0, 1, 2, 3, 4, 5]);
  const lars = chipsOf(canvasElement, "Elden Ring")[0]!.querySelector("[data-player-chip]")!;
  expect(getComputedStyle(lars).backgroundColor).toBe(colourOf("--player-2", "backgroundColor"));
  // All's pill: its disc faded, in the colours of Chris, Lars and Big Tom, who are still on the team; Ömer's slice is
  // gone with him
  const pill = winnersOf(canvasElement, "Hades").querySelector<HTMLElement>("[data-all-chip]")!;
  expect(pill).toHaveTextContent(t("workspace.bench.all"));
  expectWinnersInColour(winnersOf(canvasElement, "Hades"), [0, 1, 2]);
  // Read-only: no button, nothing to focus, no tooltip, and the arrow, not the hand of a chip to pick up or of the row
  // to drag: Kawaii's clay arrow, Minimal's system one
  const arrow = document.documentElement.dataset.look === "minimal"
    ? /^default$/
    : /cursor-arrow\.png.* auto$/;
  for (const game of ["Hollow Knight", "Hades", "Tetris Effect"]) {
    const group = winnersOf(canvasElement, game);
    expect(chipsOf(canvasElement, game), game).toEqual([]);
    expect(group.querySelector("button, [tabindex], [title], [draggable]"), game).toBeNull();
    for (const img of within(group).getAllByRole("img"))
      expect(getComputedStyle(img).cursor).toMatch(arrow);
  }
  // The Open row keeps its live chip; the Bench seats everyone else, the Winners too
  expect(chipNames(canvasElement, "Elden Ring")).toEqual(["Lars"]);
  expect(rowOf(canvasElement, "Elden Ring").querySelector("[data-winners]")).toBeNull();
  expect(seatNames(canvasElement)).toEqual([
    t("workspace.bench.all"),
    ...WINNER_NAMES.filter(name => name !== "Lars"),
  ]);
}

/**
 * Checks that a hovered trigger shows its tooltip, except under Broadcast, which shows none (#510).
 * @param trigger the hovered trigger
 */
async function expectShownOutsideBroadcast(trigger: HTMLElement) {
  if (document.body.getAttribute("data-dialect") !== "broadcast")
    await expectShown(trigger);
}

describe("Run/Players on rows", () => {
  it("30c Rows with Players", async () => {
    const canvasElement = await mount(teamRows(NAMES, EVERY_CASE), { motion: {} });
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

    // Everyone stands on a Challenge: the Bench keeps its count and says so, and keeps the All seat alone (#684)
    const region = benchOf(canvasElement);
    expect(within(region).getByText(t("workspace.bench.everyonePlaying"))).toBeVisible();
    expect(region.querySelector("[data-bench-count]")).toHaveTextContent(t("workspace.bench.count", { n: 12, max: 12 }));
    expect(seatNames(canvasElement)).toEqual([
      t("workspace.bench.all"),
    ]);

    // A resting mouse and the keyboard's focus show the full name as a tooltip, which repeats the button's name
    await expectTooltip(tom, "Big Tom", false);
    await finish(canvasElement);

    // The frame: the hover on Big Tom. Under Broadcast no tooltip shows (#510), so the frame has the hover alone.
    const pointer = await realPointer();
    await pointer?.hover(tom);
    await expectShownOutsideBroadcast(tom);
    await settled();
  });

  it("30d Put on…, from a seat and from a row", async () => {
    const canvasElement = await mount(teamRows(NAMES.slice(0, 5), [
      [
        ELDEN.id,
        [1],
      ],
    ]), { motion: {} });
    const region = benchOf(canvasElement);
    // The seat's menu: Put on… first, then Rename and Remove
    const seat = within(region).getByRole("button", { name: "Big Tom" });
    let menu = await openPutOn(seat, "Big Tom");
    // The Open Challenges in the list's order, each with its Variant, then the Bench, which is where he stands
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
  });

  it("30c Rows with Players, phone", async () => {
    const canvasElement = await mount(teamRows(NAMES, EVERY_CASE), { motion: {}, viewport: "phone" });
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
  });

  it("30d Put on…, phone", async () => {
    const canvasElement = await mount(teamRows(NAMES.slice(0, 5), [
      [
        ELDEN.id,
        [1, 2],
      ],
    ]), { motion: {}, viewport: "phone" });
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
  });

  it("30c Rows with All", async () => {
    const canvasElement = await mount(teamRows(NAMES.slice(0, 5), ALL_ON_CUPHEAD, {
      several: true,
      all: [CUPHEAD.id],
    }), { motion: {} });
    const allName = t("workspace.bench.allName");
    // Cuphead shows the All chip and nobody else: a 30px pill with All's disc and the word, named "All Players"
    const all = allChipOf(canvasElement, "Cuphead");
    expect(chipsOf(canvasElement, "Cuphead")).toEqual([all]);
    expect(all).toHaveTextContent(t("workspace.bench.all"));
    const pill = all.querySelector<HTMLElement>("[data-all-chip]")!.getBoundingClientRect();
    expect(pill.height).toBe(30);
    expect(pill.width).toBeGreaterThan(30);
    expect(all.querySelector("[data-all-chip] [data-all-disc]")!.getBoundingClientRect().width).toBe(18);
    // The Bench: the All seat first, then every Player, as "several at once" keeps them all on it (spec #849)
    expect(seatNames(canvasElement)).toEqual([
      t("workspace.bench.all"),
      ...NAMES.slice(0, 5),
    ]);
    const region = benchOf(canvasElement);
    const seat = within(region).getByRole("button", { name: allName });
    // The seat's chip is All's disc itself, a filled 36px disc as the Players' chips are
    const seatDisc = seat.querySelector<HTMLElement>("[data-all-chip]")!;
    expect(seatDisc).toHaveAttribute("data-all-disc");
    expect(seatDisc.getBoundingClientRect().width).toBe(36);
    // The tooltip's keyboard check tabs from + Player, past the Bench's seats
    region.querySelector<HTMLElement>("[data-player-add]")!.focus();
    await expectTooltip(all, allName, false);

    // All's menu holds Put on… alone; with "several at once" its places are check boxes, ticked where All stands, and the
    // Bench takes it off every Challenge
    let menu = await openPutOn(seat, allName);
    expect(ticks(menu)).toEqual([
      ["Elden Ring", false],
      ["Super Mario 64", false],
      ["Cuphead", true],
      ["Celeste", false],
      [
        t("workspace.bench.benchPlace"),
        false,
      ],
    ]);
    expect(within(menu).getByRole("menuitemcheckbox", {
      name: t("workspace.bench.benchPlace"),
    })).toHaveAccessibleDescription(t("workspace.bench.offEveryChallenge"));
    expect(menu.querySelector("[data-put-several]")).toBeNull();
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(within(menu).getByRole("menuitem", {
      name: t("workspace.bench.putOn"),
    })).toHaveFocus());
    expect(within(menu).getAllByRole("menuitem").map(item => item.querySelector("[data-menu-label]")?.textContent?.trim())).toEqual([
      t("workspace.bench.putOn"),
    ]);
    // Ticking Super Mario 64 puts All there too: Big Tom and Steffi leave it
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.click(await within(menu).findByRole("menuitemcheckbox", { name: "Super Mario 64" }));
    await waitFor(() => expect(chipsOf(canvasElement, "Super Mario 64")).toEqual([
      allChipOf(canvasElement, "Super Mario 64"),
    ]));
    expect(chipsOf(canvasElement, "Cuphead")).toEqual([
      allChipOf(canvasElement, "Cuphead"),
    ]);
    expect(seatNames(canvasElement)).toEqual([
      t("workspace.bench.all"),
      ...NAMES.slice(0, 5),
    ]);

    // A Player put on a row with All ends All there, and there alone
    menu = await openPutOn(within(region).getByRole("button", { name: "Chris" }), "Chris");
    await userEvent.click(within(menu).getByRole("menuitemcheckbox", { name: "Cuphead" }));
    await waitFor(() => expect(chipNames(canvasElement, "Cuphead")).toEqual(["Chris"]));
    expect(chipsOf(canvasElement, "Super Mario 64")).toEqual([
      allChipOf(canvasElement, "Super Mario 64"),
    ]);

    // Unticking a row's All from its chip takes All off that row alone
    menu = await openPutOn(allChipOf(canvasElement, "Super Mario 64"), allName);
    expect(ticks(menu).filter(([, ticked]) => ticked)).toEqual([
      ["Super Mario 64", true],
    ]);
    await userEvent.click(within(menu).getByRole("menuitemcheckbox", { name: "Super Mario 64" }));
    await waitFor(() => expect(rowOf(canvasElement, "Super Mario 64").querySelector("[data-row-players]")).toBeNull());
    await settled();
    await parkPointer();
    await finish(canvasElement);

    // The frame: All on Celeste, as 30c draws it
    menu = await openPutOn(within(region).getByRole("button", { name: allName }), allName);
    await userEvent.click(within(menu).getByRole("menuitemcheckbox", { name: "Celeste" }));
    await waitFor(() => expect(allChipOf(canvasElement, "Celeste")).toBeVisible());
    await settled();
    await parkPointer();
  });

  it("30c Rows with All, phone", async () => {
    const canvasElement = await mount(teamRows(NAMES.slice(0, 5), ALL_ON_CUPHEAD, {
      several: true,
      all: [CUPHEAD.id],
    }), { motion: {}, viewport: "phone" });
    const allName = t("workspace.bench.allName");
    expectPhoneWidth();
    // The All chip has the chips' line of its own: a 36px pill in a 44px target
    const row = rowOf(canvasElement, "Cuphead");
    expectPhoneRowLines(row);
    const all = allChipOf(canvasElement, "Cuphead");
    expect(all.getBoundingClientRect().height).toBe(44);
    expect(all.querySelector("[data-all-chip]")!.getBoundingClientRect().height).toBe(36);
    const line = row.querySelector("[data-row-players]")!.getBoundingClientRect();
    expect(line.top).toBeGreaterThanOrEqual(row.querySelector("[data-name]")!.getBoundingClientRect().bottom);
    // The All seat: a 56px column, All's 44px disc with the word under it
    const seat = within(benchOf(canvasElement)).getByRole("button", { name: allName });
    expect(seat.offsetWidth).toBe(56);
    const round = seat.querySelector("[data-all-chip]")!.getBoundingClientRect();
    expect([round.width, round.height]).toEqual([44, 44]);

    // A tap on the row's All chip opens its sheet: Put on… alone; Elden Ring ticked takes Lars back to the Bench
    await userEvent.click(all);
    const menu = await within(document.body).findByRole("menu", { name: allName });
    await expectDockedSheet(menu);
    expect(within(menu).getAllByRole("menuitem")).toHaveLength(1);
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: t("workspace.bench.putOn"),
    }));
    await userEvent.click(await within(menu).findByRole("menuitemcheckbox", { name: "Elden Ring" }));
    await waitFor(() => expect(chipsOf(canvasElement, "Elden Ring")).toEqual([
      allChipOf(canvasElement, "Elden Ring"),
    ]));
    expect(seatNames(canvasElement)).toContain("Lars");
    expectPhoneRowLines(rowOf(canvasElement, "Elden Ring"));
    expectPhoneWidth();
    await settled();
    await parkPointer();
    await finish(canvasElement);
  });

  it("30c All, one Challenge at a time", async () => {
    const canvasElement = await mount(teamRows(NAMES.slice(0, 5), ALL_ON_CUPHEAD), { motion: {} });
    const allName = t("workspace.bench.allName");
    const region = benchOf(canvasElement);
    // Without "several at once" All's places are radios: it stands on the Bench, on no Challenge
    let menu = await openPutOn(within(region).getByRole("button", { name: allName }), allName);
    expect(within(menu).queryAllByRole("menuitemcheckbox")).toHaveLength(0);
    expect(ticks(menu, "menuitemradio")).toEqual([
      ["Elden Ring", false],
      ["Super Mario 64", false],
      ["Cuphead", false],
      ["Celeste", false],
      [
        t("workspace.bench.benchPlace"),
        true,
      ],
    ]);
    // All on Cuphead puts every Player there: Lars leaves Elden Ring, Big Tom and Steffi Super Mario 64
    await userEvent.click(within(menu).getByRole("menuitemradio", { name: "Cuphead" }));
    await waitFor(() => expect(chipsOf(canvasElement, "Cuphead")).toEqual([
      allChipOf(canvasElement, "Cuphead"),
    ]));
    expect(rowOf(canvasElement, "Elden Ring").querySelector("[data-row-players]")).toBeNull();
    expect(rowOf(canvasElement, "Super Mario 64").querySelector("[data-row-players]")).toBeNull();

    // All put on Celeste from its chip leaves Cuphead: it stands on one Challenge
    menu = await openPutOn(allChipOf(canvasElement, "Cuphead"), allName);
    expect(ticks(menu, "menuitemradio").filter(([, checked]) => checked)).toEqual([
      ["Cuphead", true],
    ]);
    await userEvent.click(within(menu).getByRole("menuitemradio", { name: "Celeste" }));
    await waitFor(() => expect(chipsOf(canvasElement, "Celeste")).toEqual([
      allChipOf(canvasElement, "Celeste"),
    ]));
    expect(rowOf(canvasElement, "Cuphead").querySelector("[data-row-players]")).toBeNull();
    // Every Player is on Celeste with All (#798): the Bench seats none of them, keeps the All seat and the whole count
    expect(seatNames(canvasElement)).toEqual([
      t("workspace.bench.all"),
    ]);
    expect(within(region).getByText(t("workspace.bench.everyonePlaying"))).toBeVisible();
    expect(within(region).getByText(t("workspace.bench.count", { n: 5, max: 12 }))).toBeVisible();

    // All back on the Bench: the Players are on it again
    menu = await openPutOn(within(region).getByRole("button", { name: allName }), allName);
    await userEvent.click(within(menu).getByRole("menuitemradio", {
      name: t("workspace.bench.benchPlace"),
    }));
    await waitFor(() => expect(seatNames(canvasElement)).toEqual([
      t("workspace.bench.all"),
      ...NAMES.slice(0, 5),
    ]));
    expect(rowOf(canvasElement, "Celeste").querySelector("[data-row-players]")).toBeNull();

    // A single Player put on a Challenge: the others stay on the Bench
    menu = await openPutOn(within(region).getByRole("button", { name: "Chris" }), "Chris");
    await userEvent.click(within(menu).getByRole("menuitemradio", { name: "Elden Ring" }));
    await waitFor(() => expect(chipNames(canvasElement, "Elden Ring")).toEqual(["Chris"]));
    expect(rowOf(canvasElement, "Celeste").querySelector("[data-row-players]")).toBeNull();
    expect(seatNames(canvasElement)).toEqual([
      t("workspace.bench.all"),
      "Lars",
      "Big Tom",
      "Steffi",
      "Mia Sophie",
    ]);
    await settled();
    await parkPointer();
    await finish(canvasElement);
  });

  it("30d Put on…, several at once", async () => {
    const canvasElement = await mount(teamRows(NAMES.slice(0, 5), TOM_ON_TWO, { several: true }), { motion: {} });
    expect(chipNames(canvasElement, "Elden Ring")).toEqual(["Lars", "Big Tom"]);
    expect(chipNames(canvasElement, "Cuphead")).toEqual(["Big Tom"]);
    // Big Tom's Put on…: the line, then check boxes ticked on both his rows; the Bench takes him off every one
    let menu = await openPutOn(within(rowOf(canvasElement, "Elden Ring")).getByRole("button", { name: "Big Tom" }), "Big Tom");
    expect(menu.querySelector("[data-put-several]")).toHaveTextContent(t("workspace.bench.severalNote", { name: "Big Tom" }));
    expect(within(menu).queryAllByRole("menuitemradio")).toHaveLength(0);
    expect(ticks(menu)).toEqual([
      ["Elden Ring", true],
      ["Super Mario 64", false],
      ["Cuphead", true],
      ["Celeste", false],
      [
        t("workspace.bench.benchPlace"),
        false,
      ],
    ]);
    expect(within(menu).getByRole("menuitemcheckbox", {
      name: t("workspace.bench.benchPlace"),
    })).toHaveAccessibleDescription(t("workspace.bench.offEveryChallenge"));
    // Ticking Celeste adds him there; the others stay
    await userEvent.click(within(menu).getByRole("menuitemcheckbox", { name: "Celeste" }));
    await waitFor(() => expect(chipNames(canvasElement, "Celeste")).toEqual(["Big Tom"]));
    expect(chipNames(canvasElement, "Elden Ring")).toEqual(["Lars", "Big Tom"]);
    expect(chipNames(canvasElement, "Cuphead")).toEqual(["Big Tom"]);
    // Unticking Elden Ring takes him off that row alone
    menu = await openPutOn(within(rowOf(canvasElement, "Celeste")).getByRole("button", { name: "Big Tom" }), "Big Tom");
    await userEvent.click(within(menu).getByRole("menuitemcheckbox", { name: "Elden Ring" }));
    await waitFor(() => expect(chipNames(canvasElement, "Elden Ring")).toEqual(["Lars"]));
    expect(chipNames(canvasElement, "Cuphead")).toEqual(["Big Tom"]);
    expect(chipNames(canvasElement, "Celeste")).toEqual(["Big Tom"]);

    // From a seat: nothing is ticked but the Bench; a tick puts Chris on the row, and he keeps his seat (spec #849)
    const region = benchOf(canvasElement);
    menu = await openPutOn(within(region).getByRole("button", { name: "Chris" }), "Chris");
    expect(ticks(menu).filter(([, ticked]) => ticked)).toEqual([
      [
        t("workspace.bench.benchPlace"),
        true,
      ],
    ]);
    await userEvent.click(within(menu).getByRole("menuitemcheckbox", { name: "Cuphead" }));
    await waitFor(() => expect(chipNames(canvasElement, "Cuphead")).toEqual(["Big Tom", "Chris"]));
    expect(within(region).getByRole("button", { name: "Chris" })).toBeVisible();

    // Off every Challenge: Big Tom stands on the Bench alone
    menu = await openPutOn(within(rowOf(canvasElement, "Cuphead")).getByRole("button", { name: "Big Tom" }), "Big Tom");
    await userEvent.click(within(menu).getByRole("menuitemcheckbox", {
      name: t("workspace.bench.benchPlace"),
    }));
    await waitFor(() => expect(chipNames(canvasElement, "Cuphead")).toEqual(["Chris"]));
    expect(within(region).getByRole("button", { name: "Big Tom" })).toBeVisible();
    expect(rowOf(canvasElement, "Celeste").querySelector("[data-row-players]")).toBeNull();
    await settled();
    await parkPointer();
    await finish(canvasElement);
  });

  it("30d Put on…, several at once, phone", async () => {
    const canvasElement = await mount(teamRows(NAMES.slice(0, 5), TOM_ON_TWO, { several: true }), { motion: {}, viewport: "phone" });
    expectPhoneWidth();
    // The sheet's Put on…: its title, the line, and check boxes ticked on both of Big Tom's rows
    await userEvent.click(within(rowOf(canvasElement, "Elden Ring")).getByRole("button", { name: "Big Tom" }));
    let menu = await within(document.body).findByRole("menu", { name: "Big Tom" });
    await expectDockedSheet(menu);
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: t("workspace.bench.putOn"),
    }));
    const sheet = menu.closest<HTMLElement>("[role=dialog]") ?? document.body;
    await waitFor(() => expect(within(sheet).getByText(t("workspace.bench.putOnTitle", { name: "Big Tom" }))).toBeVisible());
    expect(within(menu).getByText(t("workspace.bench.severalNote", { name: "Big Tom" }))).toBeVisible();
    expect(ticks(menu).filter(([, ticked]) => ticked).map(([game]) => game)).toEqual(["Elden Ring", "Cuphead"]);
    // A tap on Super Mario 64 adds him there
    await userEvent.click(within(menu).getByRole("menuitemcheckbox", { name: "Super Mario 64" }));
    await waitFor(() => expect(chipNames(canvasElement, "Super Mario 64")).toEqual(["Big Tom"]));
    expect(chipNames(canvasElement, "Elden Ring")).toEqual(["Lars", "Big Tom"]);
    expectPhoneWidth();
    await settled();
    await parkPointer();
    await finish(canvasElement);

    // The frame: Put on… open in the sheet, Big Tom on three rows
    await userEvent.click(within(rowOf(canvasElement, "Cuphead")).getByRole("button", { name: "Big Tom" }));
    menu = await within(document.body).findByRole("menu", { name: "Big Tom" });
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: t("workspace.bench.putOn"),
    }));
    await settled();
  });

  // The Bench with "several at once" (spec #849 stories 7–10): every Player keeps their seat, wherever they stand, so a
  // seat dragged onto a row puts that Player on one more Challenge, and onto a row they already stand on changes nothing.
  // A seat's Put on… is ticked where they stand, as a row chip's is. Under the one-Challenge rule the Bench is as before.
  const TITLE_SUFFIX = { desktop: "", phone: ", phone" } as const;
  for (const viewport of ["desktop", "phone"] as const) {
    it(`the Bench, several at once${TITLE_SUFFIX[viewport]}`, async () => {
      const puts: string[] = [];
      const canvasElement = await mount(teamRows(NAMES.slice(0, 5), TOM_ON_TWO, {
        several: true,
        onPut: (who, change) => puts.push(`${who} ${change.mode} ${change.target}`),
      }), { motion: {}, viewport });
      const region = benchOf(canvasElement);
      // Every Player is on the Bench, Lars and Big Tom too, and it never says that everyone is playing
      expect(seatNames(canvasElement)).toEqual([
        t("workspace.bench.all"),
        ...NAMES.slice(0, 5),
      ]);
      expect(within(region).queryByText(t("workspace.bench.everyonePlaying"))).toBeNull();

      // Big Tom's seat: Put on… is ticked on both his rows, as his chip's is
      const seat = within(region).getByRole("button", { name: "Big Tom" });
      const menu = await openPutOnIn(seat, "Big Tom", viewport);
      expect(ticks(menu)).toEqual([
        ["Elden Ring", true],
        ["Super Mario 64", false],
        ["Cuphead", true],
        ["Celeste", false],
        [
          t("workspace.bench.benchPlace"),
          false,
        ],
      ]);
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(within(document.body).queryByRole("menu", { name: "Big Tom" })).toBeNull());

      // His seat onto Super Mario 64: he is on one more Challenge and keeps his seat
      await dropSeat(canvasElement, "Big Tom", "Super Mario 64");
      await waitFor(() => expect(chipNames(canvasElement, "Super Mario 64")).toEqual(["Big Tom"]));
      expect(chipNames(canvasElement, "Elden Ring")).toEqual(["Lars", "Big Tom"]);
      expect(chipNames(canvasElement, "Cuphead")).toEqual(["Big Tom"]);
      expect(seatNames(canvasElement)).toContain("Big Tom");
      expect(puts).toEqual([
        `player-2 add ${MARIO.id}`,
      ]);

      // Onto Elden Ring, where he already stands: nothing changes and nothing is asked
      await dropSeat(canvasElement, "Big Tom", "Elden Ring");
      await settled();
      expect(chipNames(canvasElement, "Elden Ring")).toEqual(["Lars", "Big Tom"]);
      expect(puts).toHaveLength(1);

      // Chris's seat onto Elden Ring and then Cuphead: on both, and still on the Bench
      await dropSeat(canvasElement, "Chris", "Elden Ring");
      await waitFor(() => expect(chipNames(canvasElement, "Elden Ring")).toEqual(["Lars", "Big Tom", "Chris"]));
      await dropSeat(canvasElement, "Chris", "Cuphead");
      await waitFor(() => expect(chipNames(canvasElement, "Cuphead")).toEqual(["Big Tom", "Chris"]));
      expect(seatNames(canvasElement)).toEqual([
        t("workspace.bench.all"),
        ...NAMES.slice(0, 5),
      ]);
      await settled();
      await parkPointer();
      await finish(canvasElement);
    });

    it(`the Bench, one Challenge at a time${TITLE_SUFFIX[viewport]}`, async () => {
      const puts: string[] = [];
      const canvasElement = await mount(teamRows(NAMES.slice(0, 5), [
        [
          ELDEN.id,
          [1],
        ],
      ], {
        onPut: (who, change) => puts.push(`${who} ${change.mode} ${change.target}`),
      }), { motion: {}, viewport });
      // Lars is on Elden Ring, so he has no seat
      expect(seatNames(canvasElement)).toEqual([
        t("workspace.bench.all"),
        "Chris",
        "Big Tom",
        "Steffi",
        "Mia Sophie",
      ]);

      // A seat's Put on…: radios, the Bench checked
      const menu = await openPutOnIn(within(benchOf(canvasElement)).getByRole("button", { name: "Chris" }), "Chris", viewport);
      expect(ticks(menu, "menuitemradio").filter(([, checked]) => checked)).toEqual([
        [
          t("workspace.bench.benchPlace"),
          true,
        ],
      ]);
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(within(document.body).queryByRole("menu", { name: "Chris" })).toBeNull());

      // Chris's seat onto Super Mario 64: he leaves the Bench for its row
      await dropSeat(canvasElement, "Chris", "Super Mario 64");
      await waitFor(() => expect(chipNames(canvasElement, "Super Mario 64")).toEqual(["Chris"]));
      expect(seatNames(canvasElement)).not.toContain("Chris");

      // Big Tom's seat onto the Won Hollow Knight: nothing takes it, nothing is asked
      await dropSeat(canvasElement, "Big Tom", "Hollow Knight");
      await settled();
      expect(seatNames(canvasElement)).toContain("Big Tom");
      expect(puts).toEqual([
        `player-0 add ${MARIO.id}`,
      ]);
      await settled();
      await parkPointer();
      await finish(canvasElement);
    });
  }

  it("won rows with their Winners", {
    tags: ["look:minimal"],
  }, async () => {
    const canvasElement = await mount(teamRows(WINNER_NAMES, [
      [
        ELDEN.id,
        [1],
      ],
    ], { rows: WINNER_ROWS, winners: WINNERS }), { motion: {} });
    expectWinners(canvasElement);
    // Desktop: 30px chips before the Counter, 6px apart, and from the sixth on overlapping in a 16px step
    const step = (chips: HTMLElement[]) => chips.slice(1).map((chip, i) => Math.round(chip.getBoundingClientRect().left - chips[i]!.getBoundingClientRect().left));
    const imgs = (game: string) => within(winnersOf(canvasElement, game)).getAllByRole("img");
    expect(step(imgs("Hollow Knight"))).toEqual([36, 36]);
    expect(step(imgs("Tetris Effect"))).toEqual([16, 16, 16, 16, 16]);
    for (const img of imgs("Hollow Knight"))
      expect(img.getBoundingClientRect().width).toBe(30);
    const tetris = rowOf(canvasElement, "Tetris Effect");
    const counter = tetris.querySelector("[data-row-counter]")!.getBoundingClientRect();
    expect(imgs("Tetris Effect").at(-1)!.getBoundingClientRect().right).toBeLessThanOrEqual(counter.left);
    expect(winnersOf(canvasElement, "Hades").querySelector("[data-all-chip]")!.getBoundingClientRect().height).toBe(30);

    // A click on a Winner opens no menu
    const tom = within(winnersOf(canvasElement, "Hollow Knight")).getByRole("img", { name: "Tom" });
    await userEvent.click(tom);
    expect(within(document.body).queryByRole("menu")).toBeNull();
    await parkPointer();
    await finish(canvasElement);
  });

  it("won rows with their Winners, phone", {
    tags: ["look:minimal"],
  }, async () => {
    const canvasElement = await mount(teamRows(WINNER_NAMES, [
      [
        ELDEN.id,
        [1],
      ],
    ], { rows: WINNER_ROWS, winners: WINNERS }), { motion: {}, viewport: "phone" });
    expectPhoneWidth();
    expectWinners(canvasElement);
    for (const game of ["Hollow Knight", "Hades", "Tetris Effect"]) {
      const row = rowOf(canvasElement, game);
      expectPhoneRowLines(row);
      // The Winners have a line of their own between the game and the play bar, centred, as the chips have
      const line = row.querySelector("[data-row-players]")!.getBoundingClientRect();
      expect(line.top).toBeGreaterThanOrEqual(row.querySelector("[data-name]")!.getBoundingClientRect().bottom);
      expect(row.querySelector("[role=timer]")!.getBoundingClientRect().top).toBeGreaterThanOrEqual(line.bottom);
      const group = winnersOf(canvasElement, game).getBoundingClientRect();
      const card = row.querySelector("[data-mid]")!.getBoundingClientRect();
      expect(Math.abs((group.left + group.right) / 2 - (card.left + card.right) / 2)).toBeLessThanOrEqual(3);
    }
    // 30px pictures, no targets, 8px apart side by side: six fit the line without overlapping
    const six = within(winnersOf(canvasElement, "Tetris Effect")).getAllByRole("img").map(img => img.getBoundingClientRect());
    for (const img of six)
      expect(img.width).toBe(30);
    expect(six.slice(1).map((img, i) => Math.round(img.left - six[i]!.right))).toEqual([8, 8, 8, 8, 8]);
    expect(new Set(six.map(img => img.top)).size).toBe(1);
    await settled();
    await parkPointer();
    await finish(canvasElement);
  });
});
