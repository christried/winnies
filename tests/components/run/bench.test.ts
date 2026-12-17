import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import PlayerBench from "../../../app/components/player/player-bench.vue";
import { MAX_PLAYERS_PER_WINNIE } from "../../../shared/constants";
import { initials } from "../../../shared/utils/initials";
import { firstFreeColour } from "../../../shared/utils/player-colour";
import { finish, openMenu, parkPointer, settled } from "../support/component-checks";
import { mount } from "../support/mount";
import { expectDockedSheet, expectPhoneWidth } from "../support/phone";
import { SAMPLE_WINNIE } from "../support/run-fixtures";
import { summaryHarness } from "../support/summary-harness";
import { benchOf, seatNames, team } from "../support/team";
import { t } from "../support/words";

// The Bench (#682, spec #481, frames 30b and 30d with their -phone frames): the Winnie's team, added with + Player,
// renamed in a field in the seat's place (on a phone on a line of its own at the top) and removed from a seat's menu.
// From 2 Players the All seat comes first (#684). The Bench is the app's presentational `PlayerBench`; the team is the
// test's own, as the store's would be.

const FIVE = [
  "Chris",
  "Lars",
  "Big Tom",
  "Steffi",
  "Mia Sophie",
] as const;
// Twelve, two of them sharing BO: their colours tell them apart (spec story 48)
const TWELVE = [
  ...FIVE,
  "Bo",
  "Ben Ott",
  "Bea Olsen",
  "Nils",
  "Ömer",
  "Kai",
  "Jule",
] as const;
/**
 * The Bench over a team the test keeps: an add takes the first free colour, a rename and a remove act at once.
 * @param names the team it starts with
 * @returns the render function
 */
function bench(names: readonly string[]) {
  const Harness = defineComponent({
    name: "BenchHarness",
    setup() {
      const players = ref(team(names));
      let next = names.length;
      return () => h("div", { style: "box-sizing:border-box;width:100%;max-width:1080px;margin:0 auto;padding:16px" }, [
        h(PlayerBench, {
          players: players.value,
          onAdd: (name: string) => {
            players.value = [
              ...players.value,
              {
                id: `player-${next++}`,
                name,
                initials: initials(name),
                colour: firstFreeColour(players.value.map(p => p.colour)),
              },
            ];
          },
          onRename: (playerId: string, name: string) => {
            players.value = players.value.map(p => p.id === playerId
              ? {
                  ...p,
                  name,
                  initials: initials(name),
                }
              : p);
          },
          onRemove: (playerId: string) => {
            players.value = players.value.filter(p => p.id !== playerId);
          },
        }),
      ]);
    },
  });
  return () => h(Harness);
}
/**
 * The seat of a Player, named by their full name.
 * @param canvasElement the part's container
 * @param name the Player's name
 * @returns the seat
 */
function seatOf(canvasElement: HTMLElement, name: string) {
  return within(benchOf(canvasElement)).getByRole("button", { name });
}
/**
 * The All seat (#684), there from 2 Players.
 * @param canvasElement the part's container
 * @returns the seat, named "All Players", or null
 */
function allSeat(canvasElement: HTMLElement) {
  return within(benchOf(canvasElement)).queryByRole("button", {
    name: t("workspace.bench.allName"),
  });
}
function addButton(canvasElement: HTMLElement) {
  return within(benchOf(canvasElement)).queryByRole("button", {
    name: t("workspace.bench.addLabel"),
  });
}
function nameField(canvasElement: HTMLElement) {
  return within(benchOf(canvasElement)).queryByRole<HTMLInputElement>("textbox", {
    name: t("workspace.bench.nameLabel"),
  });
}

describe("Run/Bench", () => {
  it("30b Bench, nobody yet", async () => {
    const canvasElement = await mount(bench([]), { motion: {} });
    const region = benchOf(canvasElement);
    expect(within(region).getByRole("heading", {
      name: t("workspace.bench.title"),
    })).toBeVisible();
    expect(within(region).getByText(t("workspace.bench.empty"))).toBeVisible();
    // No count with nobody on the team, and + Player reads "Player"
    expect(region.querySelector("[data-bench-count]")).toBeNull();
    expect(addButton(canvasElement)).toHaveTextContent(t("workspace.bench.add"));

    // + Player opens the field, empty, with the first colour; Enter adds the Player and closes it, and the focus goes
    // back to + Player for the next one.
    await userEvent.click(addButton(canvasElement)!);
    const field = nameField(canvasElement)!;
    await waitFor(() => expect(field).toHaveFocus());
    expect(field).toHaveValue("");
    expect(within(region).getByText(t("workspace.bench.renameHint"))).toBeVisible();
    expect(field).toHaveAccessibleDescription(t("workspace.bench.renameHint"));
    // Enter on an empty name does nothing: the field stays with the focus
    await userEvent.keyboard("{Enter}");
    expect(field).toHaveFocus();
    await userEvent.type(field, "Big Tom{Enter}");
    expect(nameField(canvasElement)).toBeNull();
    expect(seatNames(canvasElement, { all: false })).toEqual(["Big Tom"]);
    await waitFor(() => expect(addButton(canvasElement)).toHaveFocus());
    expect(within(region).queryByText(t("workspace.bench.empty"))).toBeNull();
    expect(region.querySelector("[data-bench-count]")).toHaveTextContent(t("workspace.bench.count", { n: 1, max: 12 }));
    expect(seatOf(canvasElement, "Big Tom")).toHaveTextContent("BT");
    // One Player is no team yet: no All seat
    expect(allSeat(canvasElement)).toBeNull();

    // Escape cancels a new one: nobody is added
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(nameField(canvasElement)).toHaveFocus());
    await userEvent.keyboard("Lars{Escape}");
    expect(nameField(canvasElement)).toBeNull();
    expect(seatNames(canvasElement, { all: false })).toEqual(["Big Tom"]);
    await waitFor(() => expect(addButton(canvasElement)).toHaveFocus());

    // The frame: nobody yet
    await userEvent.click(within(seatOf(canvasElement, "Big Tom")).getByText("Big Tom"));
    await userEvent.click(await within(document.body).findByRole("menuitem", {
      name: t("workspace.bench.remove"),
    }));
    await waitFor(() => expect(within(region).getByText(t("workspace.bench.empty"))).toBeVisible());
    await settled();
    await parkPointer();
    await finish(canvasElement);
  });

  it("30b Bench, five Players", async () => {
    const canvasElement = await mount(bench(FIVE), { motion: {} });
    const region = benchOf(canvasElement);
    // The All seat first (#684), the team in the order added, + Player last, and the count of the whole team
    expect(seatNames(canvasElement, { all: false })).toEqual([...FIVE]);
    expect(region.querySelector("[data-bench-count]")).toHaveTextContent(t("workspace.bench.count", { n: 5, max: 12 }));
    expect(seatOf(canvasElement, "Mia Sophie")).toHaveTextContent("MS");
    const seats = [
      ...region.querySelectorAll("[data-player-seat], [data-player-add]"),
    ];
    const all = allSeat(canvasElement)!;
    expect(seats[0]).toBe(all);
    expect(all).toHaveTextContent(t("workspace.bench.all"));
    expect(all.querySelector("[data-all-chip]")).not.toBeNull();
    expect(seats.at(-1)).toBe(addButton(canvasElement));
    // Each Player has their own colour
    const fills = seats.slice(1, 6).map(seat => getComputedStyle(seat.querySelector("[data-player-chip]")!).backgroundColor);
    expect(new Set(fills).size).toBe(5);
    // A seat is a stop of the keyboard, and Enter opens its menu
    seatOf(canvasElement, "Lars").focus();
    await userEvent.keyboard("{Enter}");
    const menu = await within(document.body).findByRole("menu", { name: "Lars" });
    expect(within(menu).getAllByRole("menuitem").map(item => item.textContent?.trim())).toEqual([
      t("workspace.bench.putOn"),
      t("workspace.bench.rename"),
      t("workspace.bench.remove"),
    ]);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(seatOf(canvasElement, "Lars")).toHaveFocus());
    await settled();
    await parkPointer();
    await finish(canvasElement);
  });

  it("30b Bench, twelve Players", async () => {
    const canvasElement = await mount(bench(TWELVE), { motion: {} });
    const region = benchOf(canvasElement);
    expect(seatNames(canvasElement, { all: false })).toEqual([...TWELVE]);
    expect(region.querySelector("[data-bench-count]")).toHaveTextContent(t("workspace.bench.count", { n: 12, max: 12 }));
    // + Player is gone at 12
    expect(addButton(canvasElement)).toBeNull();
    expect(TWELVE).toHaveLength(MAX_PLAYERS_PER_WINNIE);
    // Two share BO; their colours differ
    const bo = [
      seatOf(canvasElement, "Ben Ott"),
      seatOf(canvasElement, "Bea Olsen"),
    ];
    expect(bo.map(seat => seat.textContent)).toEqual([
      expect.stringContaining("BO"),
      expect.stringContaining("BO"),
    ]);
    const [a, b] = bo.map(seat => getComputedStyle(seat.querySelector("[data-player-chip]")!).backgroundColor);
    expect(a).not.toBe(b);

    // A remove frees a place: + Player is back
    await openMenu(seatOf(canvasElement, "Kai"), "Kai");
    await userEvent.click(within(document.body).getByRole("menuitem", {
      name: t("workspace.bench.remove"),
    }));
    await waitFor(() => expect(addButton(canvasElement)).toHaveFocus());
    expect(seatNames(canvasElement, { all: false })).not.toContain("Kai");
    await settled();
    await parkPointer();
    await finish(canvasElement);
  });

  it("30d Bench, a Player's menu", async () => {
    const canvasElement = await mount(bench(FIVE), { motion: {} });
    const menu = await openMenu(seatOf(canvasElement, "Big Tom"), "Big Tom");
    expect(within(menu).getByRole("menuitem", {
      name: t("workspace.bench.rename"),
    })).toBeVisible();
    const remove = within(menu).getByRole("menuitem", {
      name: t("workspace.bench.remove"),
    });
    expect(remove).toBeVisible();
    // The frame: the menu open on Big Tom
    await settled();
    await parkPointer();
  });

  it("30d Bench, the rename field", async () => {
    const canvasElement = await mount(bench(FIVE), { motion: {} });
    const region = benchOf(canvasElement);
    // Rename puts the field in the seat's place, with the name all selected and the count at its end
    await openMenu(seatOf(canvasElement, "Big Tom"), "Big Tom");
    await userEvent.click(within(document.body).getByRole("menuitem", {
      name: t("workspace.bench.rename"),
    }));
    let field = nameField(canvasElement)!;
    await waitFor(() => expect(field).toHaveFocus());
    expect(field).toHaveValue("Big Tom");
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 7]);
    expect(within(region).getByText(t("workspace.bench.nameCount", { n: 7, max: 20 }))).toBeVisible();
    expect(seatNames(canvasElement, { all: false })).toEqual([
      "Chris",
      "Lars",
      "Steffi",
      "Mia Sophie",
    ]);
    // Typing replaces the selected name; at most 20 characters
    await userEvent.keyboard("A very long name for a Player");
    expect(field).toHaveValue("A very long name for");

    // Escape cancels: the name stays, the seat is back with the focus
    await userEvent.keyboard("{Escape}");
    expect(nameField(canvasElement)).toBeNull();
    await waitFor(() => expect(seatOf(canvasElement, "Big Tom")).toHaveFocus());

    // Enter saves, trimmed, with new initials
    await openMenu(seatOf(canvasElement, "Big Tom"), "Big Tom");
    await userEvent.click(within(document.body).getByRole("menuitem", {
      name: t("workspace.bench.rename"),
    }));
    field = nameField(canvasElement)!;
    await waitFor(() => expect(field).toHaveFocus());
    await userEvent.keyboard(" Tommy Gun {Enter}");
    await waitFor(() => expect(seatOf(canvasElement, "Tommy Gun")).toHaveFocus());
    expect(seatOf(canvasElement, "Tommy Gun")).toHaveTextContent("TG");
    expect(seatNames(canvasElement, { all: false })).toEqual([
      "Chris",
      "Lars",
      "Tommy Gun",
      "Steffi",
      "Mia Sophie",
    ]);

    // The frame: the field open on Big Tom again, as 30d draws it
    await openMenu(seatOf(canvasElement, "Tommy Gun"), "Tommy Gun");
    await userEvent.click(within(document.body).getByRole("menuitem", {
      name: t("workspace.bench.rename"),
    }));
    field = nameField(canvasElement)!;
    await waitFor(() => expect(field).toHaveFocus());
    await userEvent.keyboard("{Control>}a{/Control}Big Tom");
    await settled();
    await parkPointer();
  });

  it("30b Bench, five Players, phone", async () => {
    const canvasElement = await mount(bench(FIVE), { motion: {}, viewport: "phone" });
    expectPhoneWidth();
    const region = benchOf(canvasElement);
    // Seats are a 44px chip with the name under it, 56px wide
    const seat = seatOf(canvasElement, "Mia Sophie");
    expect(seat.offsetWidth).toBe(56);
    expect(seat.querySelector("[data-player-chip]")!.getBoundingClientRect().width).toBe(44);
    const add = addButton(canvasElement)!;
    expect(add.offsetWidth).toBe(56);
    expect(add).toHaveTextContent(t("workspace.bench.add"));
    // The menu opens as the phone's sheet
    const menu = await openMenu(seat, "Mia Sophie");
    await expectDockedSheet(menu);
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: t("workspace.bench.rename"),
    }));

    // Rename on a phone: the field has the Bench's first line, full width, with no hint (the keyboard has Done)
    const field = nameField(canvasElement)!;
    await waitFor(() => expect(field).toHaveFocus());
    const box = field.closest<HTMLElement>("[data-player-name-field]")!;
    const seats = region.querySelector("[data-player-seat]")!;
    expect(box.getBoundingClientRect().bottom).toBeLessThanOrEqual(seats.getBoundingClientRect().top);
    expect(box.offsetWidth).toBe(region.clientWidth - 28);
    expect(within(region).queryByText(t("workspace.bench.renameHint"))).toBeNull();
    expectPhoneWidth();
    await userEvent.keyboard("Mia{Enter}");
    await waitFor(() => expect(seatOf(canvasElement, "Mia")).toHaveFocus());
    expectPhoneWidth();
    await settled();
    await parkPointer();
    await finish(canvasElement);
  });

  it("30b Bench, nobody yet, phone", async () => {
    const canvasElement = await mount(bench([]), { motion: {}, viewport: "phone" });
    expectPhoneWidth();
    expect(within(benchOf(canvasElement)).getByText(t("workspace.bench.empty"))).toBeVisible();
    await userEvent.click(addButton(canvasElement)!);
    const field = nameField(canvasElement)!;
    await waitFor(() => expect(field).toHaveFocus());
    await userEvent.type(field, "Chris{Enter}");
    expect(seatNames(canvasElement, { all: false })).toEqual(["Chris"]);
    await settled();
    await parkPointer();
    await finish(canvasElement);
  });

  it("30d Bench, the rename field, phone", async () => {
    const canvasElement = await mount(bench(FIVE), { motion: {}, viewport: "phone" });
    const menu = await openMenu(seatOf(canvasElement, "Big Tom"), "Big Tom");
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: t("workspace.bench.rename"),
    }));
    const field = nameField(canvasElement)!;
    await waitFor(() => expect(field).toHaveFocus());
    expect(field).toHaveValue("Big Tom");
    expectPhoneWidth();
    await settled();
    await parkPointer();
  });

  it("the Bench clears the Winnie card's lip", async () => {
    // The Workspace's column (`pages/index.vue`): the Winnie card, then the Bench, 8px apart before the Bench's own margin.
    const Column = defineComponent({
      name: "BenchColumn",
      setup() {
        const Summary = summaryHarness(SAMPLE_WINNIE);
        return () => h("div", { class: "box-border flex w-full max-w-270 flex-col gap-2 p-4" }, [
          h(Summary),
          h(PlayerBench, {
            players: team(FIVE),
          }),
        ]);
      },
    });
    const canvasElement = await mount(() => h(Column), { motion: {} });
    const card = canvasElement.querySelector<HTMLElement>("[data-hero]")!;
    const lip = Number.parseFloat(getComputedStyle(card).getPropertyValue("--lip-xl"));
    expect(lip, "the card has a lip").toBeGreaterThan(0);
    const gap = benchOf(canvasElement).getBoundingClientRect().top - card.getBoundingClientRect().bottom;
    expect(gap, "the Bench's top edge is below the card's lip").toBeGreaterThanOrEqual(lip);
  });
});
