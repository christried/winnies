import type { Mock } from "vitest";
import type { ProfileView } from "../../../app/utils/profile-view";
import type { ProfileWinnie } from "../../../app/utils/profile-winnies";
import type { MessageKey } from "../../../app/utils/translate";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { page as browserPage } from "vitest/browser";
import { defineComponent, h, ref } from "vue";
import ProfileWinnies from "../../../app/components/profile/profile-winnies.vue";
import { finish, openMenu, parkPointer, settled } from "../support/component-checks";
import { expectMinimal, MINIMAL_GLOBALS } from "../support/minimal";
import { mount, VIEWPORTS } from "../support/mount";
import { expectPhoneWidth } from "../support/phone";
import { expectRowsInside } from "../support/profile-part";
import { inLanguage, t } from "../support/words";

// The Profile's Winnies at a glance (#612, spec #602 stories 49 to 53), as the page hands them what `/api/winnies`
// answered: each Winnie with its name, its Winnie state, "N / M won" with its bar, its Total Timer and its two dates,
// Last played first. Above them the sort, the filter chips and how many show (#725, frames 21d and 21d-phone); the page
// holds them in the address, the test in a ref. Every name here is made up.

/** The clock's first reading: noon, so every date below is the same day in any time zone a runner has. */
const NOW = Date.UTC(2026, 0, 10, 12, 0, 0);

/**
 * One Winnie as the Owner's list sends it.
 *
 * @param n its number, which makes its id
 * @param fields what sets it apart
 * @returns the Winnie
 */
function listed(n: number, fields: Partial<ProfileWinnie>): ProfileWinnie {
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    name: `Winnie ${n}`,
    createdAt: "2025-12-01T12:00:00.000Z",
    lastPlayedAt: null,
    totalAccumulatedSeconds: 0,
    totalRunningSince: null,
    givenUpAt: null,
    wonCount: 0,
    challengeCount: 0,
    ...fields,
  };
}

// One Winnie in each Winnie state, in the list's order of creation (newest first), not the Profile's.
const NOT_STARTED = listed(1, { name: "Every boss, no hits", createdAt: "2026-01-08T12:00:00.000Z", challengeCount: 4 });

const PAUSED = listed(2, {
  name: "Soulslike marathon",
  createdAt: "2025-12-14T12:00:00.000Z",
  lastPlayedAt: "2025-12-20T12:00:00.000Z",
  totalAccumulatedSeconds: 3 * 3600 + 25 * 60 + 7,
  wonCount: 3,
  challengeCount: 8,
});

const RUNNING = listed(3, {
  name: "Kitty vs. the world",
  createdAt: "2025-12-01T12:00:00.000Z",
  lastPlayedAt: "2026-01-10T11:00:00.000Z",
  totalAccumulatedSeconds: 600,
  totalRunningSince: "2026-01-10T11:00:00.000Z",
  wonCount: 5,
  challengeCount: 7,
});

const COMPLETE = listed(4, {
  name: "Cozy Sunday",
  createdAt: "2025-11-16T12:00:00.000Z",
  lastPlayedAt: "2026-01-02T12:00:00.000Z",
  totalAccumulatedSeconds: 5400,
  wonCount: 2,
  challengeCount: 2,
});

const EMPTY_WINNIE = listed(5, { name: "Untitled", createdAt: "2025-10-01T12:00:00.000Z" });

const GIVEN_UP = listed(6, {
  name: "Hollow Knight Any%",
  createdAt: "2025-10-26T12:00:00.000Z",
  lastPlayedAt: "2025-11-30T12:00:00.000Z",
  totalAccumulatedSeconds: 5 * 3600 + 12 * 60 + 40,
  givenUpAt: "2025-11-30T12:00:00.000Z",
  wonCount: 2,
  challengeCount: 6,
});

const EVERY_STATE = [
  NOT_STARTED,
  PAUSED,
  RUNNING,
  COMPLETE,
  EMPTY_WINNIE,
  GIVEN_UP,
];

// The longest name a Winnie can have (30 characters), once with blanks and once as one word; in the Profile's order.
const LONG = [
  { ...RUNNING, name: "Celeste golden strawberry hunt" },
  { ...COMPLETE, name: "Supercalifragilisticexpialidoc" },
  {
    ...PAUSED,
    name: "W".repeat(30),
  },
];

// Thirty Winnies, never played, made a day apart: "Winnie 1" the newest, so today's order is 1 to 30. Every third is
// Complete, its one Challenge Won without the timer, the rest Not started.
const MANY = Array.from({ length: 30 }, (_, i) => listed(100 + i, {
  name: `Winnie ${i + 1}`,
  createdAt: new Date(Date.UTC(2025, 11, 31 - i, 12)).toISOString(),
  challengeCount: 1,
  wonCount: i % 3 === 2
    ? 1
    : 0,
}));

/**
 * The names of Winnies `from` to `to` of `MANY`, counted from 1, in either direction.
 * @param from the first
 * @param to the last
 * @returns their names
 */
function namesFrom(from: number, to: number) {
  const step = from <= to
    ? 1
    : -1;
  return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => `Winnie ${from + i * step}`);
}

/** Today's order and no chip on, as an address without a query. */
const DEFAULT_VIEW: ProfileView = { sort: "played-newest", states: [], page: 1 };

/**
 * The part as the Profile shows it: in the page's `main`, under its heading, its sort and chips held as the page holds
 * them in the address.
 *
 * @param winnies what `/api/winnies` answered
 * @param args the test's spies
 * @param start the sort, the chips and the page the page starts with
 * @param written each view the part asked for, with how the address would take it, `replace` or a new entry
 * @returns the page
 */
function page(winnies: ProfileWinnie[], args: Record<string, unknown>, start: ProfileView = DEFAULT_VIEW, written: [ProfileView, string | undefined][] = []) {
  return defineComponent({
    setup() {
      const view = ref<ProfileView>(start);
      return () => h("main", { style: "box-sizing:border-box;width:100%;max-width:1080px;padding:16px" }, [
        h("h1", { class: "sr-only" }, t("profile.heading")),
        h(ProfileWinnies, {
          winnies,
          "view": view.value,
          ...args,
          "onUpdate:view": (next: ProfileView, how?: string) => {
            written.push([next, how]);
            view.value = next;
          },
        }),
      ]);
    },
  });
}

function cardsOf(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-profile-winnie]"),
  ];
}

/**
 * How many columns the list lays out: the cards' distinct left edges on its first row.
 * @param canvasElement the part's container
 * @returns the column count
 */
function columnsOf(canvasElement: HTMLElement) {
  const cards = cardsOf(canvasElement).map(card => card.getBoundingClientRect());
  return cards.filter(box => Math.abs(box.top - cards[0]!.top) < 1).length;
}

/**
 * How many rows the list lays out.
 * @param canvasElement the part's container
 * @returns the row count
 */
function rowsOf(canvasElement: HTMLElement) {
  return new Set(cardsOf(canvasElement).map(card => Math.round(card.getBoundingClientRect().top))).size;
}

const nameOf = (card: HTMLElement) => within(card).getByRole("link").textContent?.trim();

const digitsOf = (card: HTMLElement) => card.querySelector("[data-digits]")?.textContent;

const stateWordOf = (card: HTMLElement) => card.querySelector<HTMLElement>("[data-state-word]");

const chip = (canvasElement: HTMLElement, name: string) => within(canvasElement).getByRole("button", { name });

const countOf = (canvasElement: HTMLElement) => canvasElement.querySelector("[data-profile-count]");

function sortName(sort: MessageKey) {
  return t("profile.winnies.sort.name", {
    sort: t(sort),
  });
}

/**
 * Checks the empty result, and that Show all turns every chip off.
 *
 * @param canvasElement the part's container
 */
async function expectNoMatch(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  expect(canvas.getByRole("heading", {
    level: 3,
    name: t("profile.winnies.noMatch.title"),
  })).toBeVisible();
  expect(canvas.getByText(t("profile.winnies.noMatch.body"))).toBeVisible();
  expect(canvas.queryByRole("list")).toBeNull();
  // The count line is hidden but to a screen reader: its live region says that nothing matches.
  expect(countOf(canvasElement)!.getBoundingClientRect().width).toBeLessThanOrEqual(1);
  expect(countOf(canvasElement)).toHaveTextContent(t("profile.winnies.noMatch.title"));
}

// Minimal (spec #653, #719; frames 26d and 26d-phone): the cards at 16px with a 1px line, the filter chips as the kit's
// `fchip` (each its own pill with a 1px edge, ink-filled with the surface's colour as its text while on, 40px tall and
// 44px on a phone, no well round them), and "No Winnies match" with the empty state's icon in place of the sleeping
// Winniebert. The cards had no Face, so there is no state mark to draw: the pill and the word say the state.

/**
 * The checks of the chips in Minimal: no well round them, each one a pill of the given height, on ink-filled, off
 * outlined.
 * @param canvasElement the part's container
 * @param height the chips' height
 */
function checkMinimalChips(canvasElement: HTMLElement, height: string) {
  const group = within(canvasElement).getByRole("group", {
    name: t("profile.winnies.filter.label"),
  });
  expect(getComputedStyle(group).backgroundColor, "a well round the chips").toBe("rgba(0, 0, 0, 0)");
  const ink = getComputedStyle(within(canvasElement).getByRole("heading", { level: 2 })).color;
  for (const button of within(group).getAllByRole("button")) {
    const style = getComputedStyle(button);
    expect(style.height).toBe(height);
    if (button.getAttribute("aria-pressed") === "true") {
      expect(style.backgroundColor, "an on chip is ink-filled").toBe(ink);
    }
    else {
      expect(style.backgroundColor).not.toBe(ink);
      expect(style.boxShadow, "an off chip's edge").toMatch(/inset/);
    }
  }
}

/**
 * The checks of the cards in Minimal: 16px corners and no Face or Winniebert.
 * @param canvasElement the part's container
 * @param count how many cards the page shows: all six at three columns, four rows of one on a phone
 */
function checkMinimalCards(canvasElement: HTMLElement, count = EVERY_STATE.length) {
  expectMinimal(canvasElement);
  const cards = cardsOf(canvasElement);
  expect(cards).toHaveLength(count);
  for (const card of cards)
    expect(getComputedStyle(card).borderTopLeftRadius).toBe("16px");
}

/**
 * The checks of "No Winnies match" in Minimal: the empty state's icon, 56px, where Kawaii has Winniebert asleep.
 * @param canvasElement the part's container
 */
async function expectMinimalNoMatch(canvasElement: HTMLElement) {
  expectMinimal(canvasElement);
  await expectNoMatch(canvasElement);
  const icon = canvasElement.querySelector<HTMLElement>("[data-profile-no-match] [data-empty-icon]")!;
  expect(icon).toHaveAttribute("aria-hidden", "true");
  expect(icon.getBoundingClientRect().width).toBe(56);
}

/** The motion surface's parameters for every test here. */
const MOTION = { start: NOW };

/** What every test passes its part, with fresh spies each time. */
function spies() {
  return {
    onCreate: vi.fn(),
  };
}

describe("Profile/Winnies", {
  tags: ["frame:workspace"],
}, () => {
  it("every state", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page(EVERY_STATE, args), { motion: MOTION });
    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", {
      level: 2,
      name: t("profile.winnies.heading"),
    })).toBeVisible();
    // Six Winnies fit on one page: no page controls.
    expect(canvas.queryByRole("navigation", {
      name: t("profile.winnies.pages"),
    })).toBeNull();
    // The subtitle "Last played first." is gone: the list speaks for itself.
    expect(canvas.queryByText(inLanguage({ en: "Last played first.", de: "Zuletzt gespielt zuerst." }))).toBeNull();

    // Last played first, a Running Winnie first of all; then the never-played ones, newest created first.
    const cards = cardsOf(canvasElement);
    expect(cards.map(nameOf)).toEqual([
      RUNNING.name,
      COMPLETE.name,
      PAUSED.name,
      GIVEN_UP.name,
      NOT_STARTED.name,
      EMPTY_WINNIE.name,
    ]);
    expect(cards.map(card => card.dataset.state)).toEqual([
      "running",
      "complete",
      "paused",
      "given-up",
      "not-started",
      "not-started",
    ]);
    // Given up has its own word and the flag; its card stands still: Mist, with a 2px ring and no lip.
    const givenUp = cards[3]!;
    expect(stateWordOf(givenUp)).toHaveTextContent(t("profile.winnies.state.givenUp"));
    expect(getComputedStyle(givenUp).boxShadow).toMatch(/inset/);

    // Each with its state's word, "N / M won" with its bar, its Total Timer and its two dates.
    const [running, complete, paused, , notStarted] = cards as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
    expect(stateWordOf(running)).toHaveTextContent(t("profile.winnies.state.running"));
    expect(stateWordOf(complete)).toHaveTextContent(t("profile.winnies.state.complete"));
    expect(stateWordOf(paused)).toHaveTextContent(t("profile.winnies.state.paused"));
    expect(stateWordOf(notStarted)).toHaveTextContent(t("profile.winnies.state.notStarted"));
    // From 640px up the card keeps the word beside the name: the phone's pill and chevron are not drawn (#675).
    for (const card of cards) {
      expect(stateWordOf(card)).toBeVisible();
      expect(card.querySelector("[data-card-top]")).not.toBeVisible();
    }

    expect(within(paused).getByText(t("profile.winnies.won", { won: 3, total: 8 }))).toBeVisible();
    const bar = within(paused).getByRole("progressbar", {
      name: t("profile.winnies.progress", { name: PAUSED.name }),
    });
    expect(bar).toHaveAttribute("aria-valuenow", "3");
    expect(bar).toHaveAttribute("aria-valuemax", "8");
    expect(within(paused).getByRole("timer", {
      name: t("profile.winnies.timer", { name: PAUSED.name }),
    })).toBeVisible();
    expect(digitsOf(paused)).toBe("3:25:07");

    expect(paused.querySelector("[data-created]")).toHaveTextContent(inLanguage({ en: "Created 14/12/25", de: "Erstellt 14.12.25" }));
    expect(paused.querySelector("[data-played]")).toHaveTextContent(inLanguage({ en: "Last played 20/12/25", de: "Zuletzt gespielt 20.12.25" }));
    // While it runs a Winnie counts as played today.
    expect(running.querySelector("[data-played]")).toHaveTextContent(inLanguage({ en: "Last played 10/01/26", de: "Zuletzt gespielt 10.01.26" }));
    expect(notStarted.querySelector("[data-played]")).toHaveTextContent(t("profile.winnies.neverPlayed"));

    // A press opens the Winnie in the Workspace, through the address that selects it.
    expect(within(paused).getByRole("link", { name: PAUSED.name })).toHaveAttribute("href", `/?winnie=${PAUSED.id}`);

    // The Running Winnie's Total Timer ticks on the surface clock; a stopped one stands still.
    const first = digitsOf(running);
    await waitFor(() => expect(digitsOf(running)).not.toBe(first), { timeout: 3000 });
    expect(digitsOf(paused)).toBe("3:25:07");

    await parkPointer();
    await finish(canvasElement);
  });

  it("long names", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page(LONG, args), { motion: MOTION });
    expect(cardsOf(canvasElement).map(nameOf)).toEqual(LONG.map(w => w.name));
    await expectRowsInside(canvasElement, "[data-profile-winnie]", nameOf);
    await parkPointer();
    await finish(canvasElement);
  });

  it("long names phone", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page([
      ...LONG,
      ...EVERY_STATE,
    ], args), { motion: MOTION, viewport: "phone" });
    expect(document.documentElement.clientWidth).toBe(390);
    await expectRowsInside(canvasElement, "[data-profile-winnie]", nameOf);
    await parkPointer();
    await finish(canvasElement);
  });

  // On a phone (#675, frame 21a-phone, `phone-part2.md` `winnie-card`) a card's top line holds the state pill, its word
  // and icon, and a chevron; the name follows under it in full, then the bar, then the dates and the Total Timer.
  it("every state phone", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page(EVERY_STATE, args), { motion: MOTION, viewport: "phone" });
    expect(document.documentElement.clientWidth).toBe(390);
    const cards = cardsOf(canvasElement);
    for (const card of cards) {
      const top = card.querySelector<HTMLElement>("[data-card-top]")!;
      expect(top).toBeVisible();
      const pill = top.querySelector<HTMLElement>("[data-state]")!;
      expect(pill.dataset.state).toBe(card.dataset.state);
      expect(getComputedStyle(pill).height).toBe("30px");
      // The word beside the name is the desktop's: on a phone only the pill says the state.
      expect(stateWordOf(card)).not.toBeVisible();
      const chevron = top.querySelector<HTMLElement>("[data-chevron]")!;
      expect(chevron).toBeVisible();
      expect(chevron).toHaveAttribute("aria-hidden", "true");
      // The pill at the left, the chevron at the right, both above the name.
      const name = within(card).getByRole("heading", { level: 3 }).getBoundingClientRect();
      const box = card.getBoundingClientRect();
      expect(pill.getBoundingClientRect().bottom).toBeLessThanOrEqual(name.top);
      expect(chevron.getBoundingClientRect().right).toBeGreaterThan(box.right - 30);
      expect(pill.getBoundingClientRect().left).toBeLessThan(box.left + 30);
      // The name takes the card's whole width.
      expect(name.width).toBeGreaterThan(box.width - 50);
    }
    const running = cards.find(card => card.dataset.state === "running")!;
    expect(running.querySelector("[data-card-top] [data-state]")).toHaveTextContent(t("profile.winnies.state.running"));
    await expectRowsInside(canvasElement, "[data-profile-winnie]", nameOf);
    await parkPointer();
    await finish(canvasElement);
  });

  it("no Winnies", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page([], args), { motion: MOTION });
    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", {
      level: 3,
      name: t("profile.winnies.empty.title"),
    })).toBeVisible();
    expect(canvas.queryByRole("list")).toBeNull();

    // The empty state offers Create Winnie; the page opens it.
    await userEvent.click(canvas.getByRole("button", {
      name: t("nav.createWinnie"),
    }));
    expect((args as { onCreate: Mock }).onCreate).toHaveBeenCalledOnce();

    await parkPointer();
    await finish(canvasElement);
  });

  it("filter by state", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page(EVERY_STATE, args), { motion: MOTION });
    const canvas = within(canvasElement);
    const group = canvas.getByRole("group", {
      name: t("profile.winnies.filter.label"),
    });
    // All, then the five Winnie states, Given up before Complete; with none on, All is on and every Winnie shows.
    expect(within(group).getAllByRole("button").map(b => b.textContent?.trim())).toEqual([
      t("profile.winnies.filter.all"),
      t("profile.winnies.state.running"),
      t("profile.winnies.state.paused"),
      t("profile.winnies.state.notStarted"),
      t("profile.winnies.state.givenUp"),
      t("profile.winnies.state.complete"),
    ]);
    const all = chip(canvasElement, t("profile.winnies.filter.all"));
    expect(all).toHaveAttribute("aria-pressed", "true");
    expect(countOf(canvasElement)).toHaveTextContent(t("profile.winnies.count", { shown: 6, total: 6 }));

    // Two states on show the Winnies in either, and All goes off.
    await userEvent.click(chip(canvasElement, t("profile.winnies.state.running")));
    await userEvent.click(chip(canvasElement, t("profile.winnies.state.paused")));
    expect(all).toHaveAttribute("aria-pressed", "false");
    expect(chip(canvasElement, t("profile.winnies.state.paused"))).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual([RUNNING.name, PAUSED.name]));
    expect(countOf(canvasElement)).toHaveTextContent(t("profile.winnies.count", { shown: 2, total: 6 }));

    // Turning the last one off turns All back on.
    await userEvent.click(chip(canvasElement, t("profile.winnies.state.running")));
    await userEvent.click(chip(canvasElement, t("profile.winnies.state.paused")));
    expect(all).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(cardsOf(canvasElement)).toHaveLength(6));

    // All turns every state off.
    await userEvent.click(chip(canvasElement, t("profile.winnies.state.givenUp")));
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual([GIVEN_UP.name]));
    await userEvent.click(all);
    await waitFor(() => expect(cardsOf(canvasElement)).toHaveLength(6));

    await parkPointer();
    await finish(canvasElement);
  });

  it("sort menu", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page(EVERY_STATE, args), { motion: MOTION });
    const trigger = within(canvasElement).getByRole("button", {
      name: sortName("profile.winnies.sort.playedNewest"),
    });
    const menu = await openMenu(trigger);
    // One menuitemradio per sort, the current one ticked and focused.
    const items = within(menu).getAllByRole("menuitemradio");
    expect(items.map(i => i.textContent?.trim())).toEqual([
      t("profile.winnies.sort.playedNewest"),
      t("profile.winnies.sort.playedOldest"),
      t("profile.winnies.sort.createdNewest"),
      t("profile.winnies.sort.createdOldest"),
    ]);
    expect(items[0]).toHaveAttribute("aria-checked", "true");
    expect(items[0]).toHaveFocus();

    // Choosing one closes the menu and sorts the Winnies.
    await userEvent.click(items[3]!);
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual([
      EMPTY_WINNIE.name,
      GIVEN_UP.name,
      COMPLETE.name,
      RUNNING.name,
      PAUSED.name,
      NOT_STARTED.name,
    ]));
    expect(within(canvasElement).getByRole("button", {
      name: sortName("profile.winnies.sort.createdOldest"),
    })).toBeVisible();

    await parkPointer();
    await finish(canvasElement);
  });

  it("no match", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page([RUNNING, PAUSED, NOT_STARTED], args, {
      sort: "played-newest",
      states: ["given-up"],
      page: 1,
    }), { motion: MOTION });
    await expectNoMatch(canvasElement);
    await userEvent.click(within(canvasElement).getByRole("button", {
      name: t("profile.winnies.noMatch.showAll"),
    }));
    await waitFor(() => expect(cardsOf(canvasElement)).toHaveLength(3));
    expect(chip(canvasElement, t("profile.winnies.filter.all"))).toHaveAttribute("aria-pressed", "true");
    await parkPointer();
    await finish(canvasElement);
  });

  it("no match phone", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page([RUNNING, PAUSED, NOT_STARTED], args, {
      sort: "played-newest",
      states: ["given-up"],
      page: 1,
    }), { motion: MOTION, viewport: "phone" });
    expect(document.documentElement.clientWidth).toBe(390);
    await expectNoMatch(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("row phone", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page(EVERY_STATE, args, {
      sort: "played-newest",
      states: ["running", "paused"],
      page: 1,
    }), { motion: MOTION, viewport: "phone" });
    expect(document.documentElement.clientWidth).toBe(390);
    await expectRowsInside(canvasElement, "[data-profile-winnie]", nameOf);
    // On a phone the order is the heading, the chips, the sort at full width, then the count.
    const group = within(canvasElement).getByRole("group", {
      name: t("profile.winnies.filter.label"),
    }).getBoundingClientRect();
    const trigger = within(canvasElement).getByRole("button", {
      name: sortName("profile.winnies.sort.playedNewest"),
    });
    const sort = trigger.getBoundingClientRect();
    const count = countOf(canvasElement)!.getBoundingClientRect();
    expect(sort.top).toBeGreaterThanOrEqual(group.bottom);
    expect(count.top).toBeGreaterThanOrEqual(sort.bottom);
    const part = canvasElement.querySelector("[data-profile-part]")!.getBoundingClientRect();
    expect(sort.width).toBeGreaterThan(part.width - 60);

    // The sort opens as a sheet titled "Sort by", the current sort ticked and focused; choosing one closes it.
    await userEvent.click(trigger);
    const sheet = await within(document.body).findByRole("dialog", {
      name: t("profile.winnies.sort.title"),
    });
    await settled();
    const items = within(sheet).getAllByRole("menuitemradio");
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveAttribute("aria-checked", "true");
    expect(items[0]).toHaveFocus();
    await userEvent.click(items[1]!);
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
    // Last played, oldest first: Paused was played before Running.
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual([PAUSED.name, RUNNING.name]));

    await parkPointer();
    await finish(canvasElement);
  });

  it("every state, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page(EVERY_STATE, args), { globals: MINIMAL_GLOBALS, motion: MOTION });
    checkMinimalCards(canvasElement);
    checkMinimalChips(canvasElement, "40px");
    await userEvent.click(chip(canvasElement, t("profile.winnies.state.running")));
    await waitFor(() => expect(chip(canvasElement, t("profile.winnies.state.running"))).toHaveAttribute("aria-pressed", "true"));
    checkMinimalChips(canvasElement, "40px");
    await waitFor(() => expect(cardsOf(canvasElement)).toHaveLength(1));
    await userEvent.click(chip(canvasElement, t("profile.winnies.filter.all")));
    await waitFor(() => expect(cardsOf(canvasElement)).toHaveLength(EVERY_STATE.length));
    await parkPointer();
    await finish(canvasElement);
  });

  it("every state phone, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page(EVERY_STATE, args), { globals: MINIMAL_GLOBALS, motion: MOTION, viewport: "phone" });
    expectPhoneWidth();
    checkMinimalCards(canvasElement, 4);
    checkMinimalChips(canvasElement, "44px");
    await expectRowsInside(canvasElement, "[data-profile-winnie]", nameOf);
    await parkPointer();
    await finish(canvasElement);
  });

  it("no match, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page([RUNNING, PAUSED, NOT_STARTED], args, {
      sort: "played-newest",
      states: ["given-up"],
      page: 1,
    }), { globals: MINIMAL_GLOBALS, motion: MOTION });
    await expectMinimalNoMatch(canvasElement);
    checkMinimalChips(canvasElement, "40px");
    await userEvent.click(within(canvasElement).getByRole("button", {
      name: t("profile.winnies.noMatch.showAll"),
    }));
    await waitFor(() => expect(cardsOf(canvasElement)).toHaveLength(3));
    await parkPointer();
    await finish(canvasElement);
  });

  it("no match phone, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page([RUNNING, PAUSED, NOT_STARTED], args, {
      sort: "played-newest",
      states: ["given-up"],
      page: 1,
    }), { globals: MINIMAL_GLOBALS, motion: MOTION, viewport: "phone" });
    expectPhoneWidth();
    await expectMinimalNoMatch(canvasElement);
    checkMinimalChips(canvasElement, "44px");
    await parkPointer();
    await finish(canvasElement);
  });

  // The Profile in pages (#824, spec #806 stories 23 to 28): four rows a page, 12 Winnies at three columns, the page
  // controls under the list, back to page 1 on a sort or a chip.
  it("pages", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page(MANY, args), { motion: MOTION });
    const canvas = within(canvasElement);
    // Three columns, four rows: 12 Winnies, the newest created first.
    expect(columnsOf(canvasElement)).toBe(3);
    expect(cardsOf(canvasElement).map(nameOf)).toEqual(namesFrom(1, 12));
    expect(rowsOf(canvasElement)).toBe(4);
    // The count still says how many the chips let through, not how many the page shows.
    expect(countOf(canvasElement)).toHaveTextContent(t("profile.winnies.count", { shown: 30, total: 30 }));
    const nav = canvas.getByRole("navigation", {
      name: t("profile.winnies.pages"),
    });
    expect(within(nav).getByText(t("common.pages.position", { page: 1, count: 3 }))).toBeVisible();
    // Under the list.
    expect(nav.getBoundingClientRect().top).toBeGreaterThanOrEqual(cardsOf(canvasElement)[0]!.parentElement!.getBoundingClientRect().bottom);

    await userEvent.click(within(nav).getByRole("button", {
      name: t("common.pages.next"),
    }));
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(namesFrom(13, 24)));
    expect(within(nav).getByText(t("common.pages.position", { page: 2, count: 3 }))).toBeVisible();
    await userEvent.click(within(nav).getByRole("button", {
      name: t("common.pages.page", { page: 3 }),
    }));
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(namesFrom(25, 30)));

    // A sort goes back to page 1.
    await openMenu(canvas.getByRole("button", {
      name: sortName("profile.winnies.sort.playedNewest"),
    }));
    await userEvent.click(within(document.body).getByRole("menuitemradio", {
      name: t("profile.winnies.sort.createdOldest"),
    }));
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(namesFrom(30, 19)));
    expect(within(nav).getByText(t("common.pages.position", { page: 1, count: 3 }))).toBeVisible();

    // A chip goes back to page 1 too: 20 Not started Winnies are two pages.
    await userEvent.click(within(nav).getByRole("button", {
      name: t("common.pages.next"),
    }));
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(namesFrom(18, 7)));
    await userEvent.click(chip(canvasElement, t("profile.winnies.state.notStarted")));
    await waitFor(() => expect(within(nav).getByText(t("common.pages.position", { page: 1, count: 2 }))).toBeVisible());
    expect(cardsOf(canvasElement)).toHaveLength(12);
    expect(cardsOf(canvasElement)[0]).toBe(cardsOf(canvasElement).find(card => nameOf(card) === "Winnie 29"));
    // With one page left, 10 Complete Winnies, the controls go.
    await userEvent.click(chip(canvasElement, t("profile.winnies.state.notStarted")));
    await userEvent.click(chip(canvasElement, t("profile.winnies.state.complete")));
    await waitFor(() => expect(canvas.queryByRole("navigation", {
      name: t("profile.winnies.pages"),
    })).toBeNull());
    expect(cardsOf(canvasElement)).toHaveLength(10);

    await parkPointer();
    await finish(canvasElement);
  });

  it("pages phone", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page(MANY, args), { motion: MOTION, viewport: "phone" });
    expectPhoneWidth();
    // One column, four rows: 4 Winnies, 8 pages.
    expect(columnsOf(canvasElement)).toBe(1);
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(namesFrom(1, 4)));
    const nav = within(canvasElement).getByRole("navigation", {
      name: t("profile.winnies.pages"),
    });
    expect(within(nav).getByText(t("common.pages.position", { page: 1, count: 8 }))).toBeVisible();
    await userEvent.click(within(nav).getByRole("button", {
      name: t("common.pages.next"),
    }));
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(namesFrom(5, 8)));
    await expectRowsInside(canvasElement, "[data-profile-winnie]", nameOf);
    await parkPointer();
    await finish(canvasElement);
  });

  // A reload keeps the page the address names, at any width: the first reading of the grid does not move it.
  it("a page from the address", async () => {
    const args = {
      ...spies(),
    };
    const written: [ProfileView, string | undefined][] = [];
    const canvasElement = await mount(page(MANY, args, { ...DEFAULT_VIEW, page: 2 }, written), { motion: MOTION, viewport: "phone" });
    await waitFor(() => expect(columnsOf(canvasElement)).toBe(1));
    await settled();
    expect(cardsOf(canvasElement).map(nameOf)).toEqual(namesFrom(5, 8));
    expect(written).toEqual([]);
    await parkPointer();
    await finish(canvasElement);
  });

  // A resize keeps the page that holds the first Winnie shown, and writes over the address's entry.
  it("resize", async () => {
    const args = {
      ...spies(),
    };
    const written: [ProfileView, string | undefined][] = [];
    const canvasElement = await mount(page(MANY, args, { ...DEFAULT_VIEW, page: 2 }, written), { motion: MOTION });
    expect(cardsOf(canvasElement).map(nameOf)).toEqual(namesFrom(13, 24));

    // At one column page 2's first Winnie, the 13th, is on page 4.
    await browserPage.viewport(VIEWPORTS.phone.width, VIEWPORTS.phone.height);
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(namesFrom(13, 16)));
    expect(written).toEqual([
      [
        { ...DEFAULT_VIEW, page: 4 },
        "replace",
      ],
    ]);

    // Back at three columns it is on page 2 again.
    await browserPage.viewport(VIEWPORTS.desktop.width, VIEWPORTS.desktop.height);
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(namesFrom(13, 24)));
    expect(written.at(-1)).toEqual([
      { ...DEFAULT_VIEW, page: 2 },
      "replace",
    ]);
    await parkPointer();
    await finish(canvasElement);
  });
});
