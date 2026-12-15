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

/** Today's order and no chip on, as an address without a query. */
const DEFAULT_VIEW: ProfileView = { sort: "played-newest", states: [], page: 1 };

/**
 * The part as the Profile shows it: in the page's `main`, under its heading, its sort and chips held as the page holds
 * them in the address.
 *
 * @param winnies what `/api/winnies` answered
 * @param args the test's spies
 * @param start the sort and the chips the page starts with
 * @returns the page
 */
function page(winnies: ProfileWinnie[], args: Record<string, unknown>, start: ProfileView = DEFAULT_VIEW) {
  return defineComponent({
    setup() {
      const view = ref<ProfileView>(start);
      return () => h("main", { style: "box-sizing:border-box;width:100%;max-width:1080px;padding:16px" }, [
        h("h1", { class: "sr-only" }, t("profile.heading")),
        h(ProfileWinnies, {
          winnies,
          "view": view.value,
          ...args,
          "onUpdate:view": (next: ProfileView, how?: { replace: boolean }) => {
            view.value = next;
            (args.onViewWritten as Mock | undefined)?.(next, how);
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
 * @param count how many cards the page shows: every state's, but four a page on a phone (#824)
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
    onViewWritten: vi.fn(),
  };
}

// The Profile in pages of four rows (#824, spec #806 stories 23 to 28): 12 Winnies a page at three columns, 8 at two,
// 4 at one. Under the list Back, the page numbers and Next with "Page x of y"; none with four rows or fewer.

/**
 * Winnies never played, made a day apart: the Profile's order is their numbers, Winnie 1 first.
 * @param count how many
 * @returns the Winnies
 */
function many(count: number): ProfileWinnie[] {
  return Array.from({ length: count }, (_, i) => listed(i + 1, {
    createdAt: new Date(Date.UTC(2025, 11, 31, 12) - i * 86_400_000).toISOString(),
  }));
}

/**
 * The names of the Winnies a page of the list shows, by their numbers.
 * @param from the first one's number
 * @param to the last one's number
 * @returns their names
 */
function names(from: number, to: number) {
  return Array.from({ length: to - from + 1 }, (_, i) => `Winnie ${from + i}`);
}

function controlsOf(canvasElement: HTMLElement) {
  return within(canvasElement).queryByRole("navigation", {
    name: t("ui.pages.label"),
  });
}

function pageButton(controls: HTMLElement, n: number) {
  return within(controls).getByRole("button", {
    name: t("ui.pages.page", { page: n }),
  });
}

/**
 * The page numbers the controls show, a gap as "…".
 * @param controls the page controls
 * @returns the numbers in order
 */
function numbersOf(controls: HTMLElement) {
  return [
    ...controls.querySelectorAll("ol > li"),
  ].map(li => li.textContent?.trim());
}

/**
 * Checks the page the controls say: "Page x of y", x's button current, Back and Next disabled at the ends.
 * @param controls the page controls
 * @param page the current page
 * @param count the page count
 */
function expectPage(controls: HTMLElement, page: number, count: number) {
  expect(within(controls).getByText(t("ui.pages.count", { page, count }))).toBeVisible();
  expect(pageButton(controls, page)).toHaveAttribute("aria-current", "page");
  const back = within(controls).getByRole("button", {
    name: t("ui.pages.back"),
  });
  const next = within(controls).getByRole("button", {
    name: t("ui.pages.next"),
  });
  expect(back.getAttribute("aria-disabled") === "true").toBe(page === 1);
  expect(next.getAttribute("aria-disabled") === "true").toBe(page === count);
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

  it("pages", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page(many(30), args), { motion: MOTION });
    // Three columns: four rows of three Winnies a page, and the count line still counts every one.
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(names(1, 12)));
    expect(countOf(canvasElement)).toHaveTextContent(t("profile.winnies.count", { shown: 30, total: 30 }));
    const controls = controlsOf(canvasElement)!;
    expect(controls).toBeVisible();
    expectPage(controls, 1, 3);
    expect(numbersOf(controls)).toEqual(["1", "2", "3"]);
    // Under the list, the count at the left and the buttons at the right.
    const list = canvasElement.querySelector("[data-profile-winnie]")!.parentElement!.getBoundingClientRect();
    expect(controls.getBoundingClientRect().top).toBeGreaterThanOrEqual(list.bottom);

    // Next, then a page's number, then Back.
    await userEvent.click(within(controls).getByRole("button", {
      name: t("ui.pages.next"),
    }));
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(names(13, 24)));
    expectPage(controls, 2, 3);
    await userEvent.click(pageButton(controls, 3));
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(names(25, 30)));
    expectPage(controls, 3, 3);
    // Next on the last page keeps the focus and does nothing.
    const next = within(controls).getByRole("button", {
      name: t("ui.pages.next"),
    });
    next.focus();
    await userEvent.keyboard("{Enter}");
    expect(next).toHaveFocus();
    expectPage(controls, 3, 3);
    await userEvent.click(within(controls).getByRole("button", {
      name: t("ui.pages.back"),
    }));
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(names(13, 24)));
    // Each turn is a new entry in the address.
    expect(args.onViewWritten).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }), undefined);

    await parkPointer();
    await finish(canvasElement);
  });

  it("pages phone", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page(many(30), args), { motion: MOTION, viewport: "phone" });
    expectPhoneWidth();
    // One column: four Winnies a page.
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(names(1, 4)));
    const controls = controlsOf(canvasElement)!;
    expectPage(controls, 1, 8);
    expect(numbersOf(controls)).toEqual(["1", "2", "3", "4", "5", "…", "8"]);
    // Back, the count and Next on one line, the numbers under them, everything inside the part.
    const part = canvasElement.querySelector("[data-profile-part]")!.getBoundingClientRect();
    const back = within(controls).getByRole("button", {
      name: t("ui.pages.back"),
    }).getBoundingClientRect();
    const nextBox = within(controls).getByRole("button", {
      name: t("ui.pages.next"),
    }).getBoundingClientRect();
    const numbers = controls.querySelector("ol")!.getBoundingClientRect();
    expect(Math.round(back.top)).toBe(Math.round(nextBox.top));
    expect(numbers.top).toBeGreaterThanOrEqual(back.bottom);
    for (const el of controls.querySelectorAll("button, p")) {
      const box = el.getBoundingClientRect();
      expect(box.left).toBeGreaterThanOrEqual(part.left);
      expect(box.right).toBeLessThanOrEqual(part.right);
    }
    expect(document.documentElement.scrollWidth).toBe(390);

    await userEvent.click(pageButton(controls, 5));
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(names(17, 20)));
    expectPage(controls, 5, 8);
    // Near the end the last five pages show, so the numbers keep their seven places.
    expect(numbersOf(controls)).toEqual(["1", "…", "4", "5", "6", "7", "8"]);

    await parkPointer();
    await finish(canvasElement);
  });

  it("no page controls with four rows or fewer", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page(many(12), args), { motion: MOTION });
    await waitFor(() => expect(cardsOf(canvasElement)).toHaveLength(12));
    expect(controlsOf(canvasElement)).toBeNull();
    await parkPointer();
    await finish(canvasElement);
  });

  it("a sort and a chip go back to page 1", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page(many(30), args, { ...DEFAULT_VIEW, page: 3 }), { motion: MOTION });
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(names(25, 30)));
    expectPage(controlsOf(canvasElement)!, 3, 3);

    // Created, oldest first: the start of the new order, Winnie 30 first.
    const menu = await openMenu(within(canvasElement).getByRole("button", {
      name: sortName("profile.winnies.sort.playedNewest"),
    }));
    await userEvent.click(within(menu).getAllByRole("menuitemradio")[3]!);
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(names(19, 30).reverse()));
    expectPage(controlsOf(canvasElement)!, 1, 3);

    await userEvent.click(pageButton(controlsOf(canvasElement)!, 2));
    await waitFor(() => expectPage(controlsOf(canvasElement)!, 2, 3));
    await userEvent.click(chip(canvasElement, t("profile.winnies.state.notStarted")));
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(names(19, 30).reverse()));
    expectPage(controlsOf(canvasElement)!, 1, 3);

    await parkPointer();
    await finish(canvasElement);
  });

  it("a page past the last shows the last", async () => {
    const args = {
      ...spies(),
    };
    const canvasElement = await mount(page(many(30), args, { ...DEFAULT_VIEW, page: 9 }), { motion: MOTION });
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(names(25, 30)));
    expectPage(controlsOf(canvasElement)!, 3, 3);
    await parkPointer();
    await finish(canvasElement);
  });

  it("a resize keeps the first Winnie shown", async () => {
    const args = {
      ...spies(),
    };
    // Page 3 at three columns starts with Winnie 25.
    const canvasElement = await mount(page(many(40), args, { ...DEFAULT_VIEW, page: 3 }), { motion: MOTION });
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(names(25, 36)));
    // The first layout doesn't move the page the address says.
    expect(args.onViewWritten).not.toHaveBeenCalled();

    // At one column Winnie 25 is on page 7; the address follows without a new entry.
    await browserPage.viewport(VIEWPORTS.phone.width, VIEWPORTS.phone.height);
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(names(25, 28)));
    expectPage(controlsOf(canvasElement)!, 7, 10);
    expect(args.onViewWritten).toHaveBeenLastCalledWith(expect.objectContaining({ page: 7 }), { replace: true });

    // And back: page 7 at one column starts with Winnie 25, which page 3 at three columns holds.
    await browserPage.viewport(VIEWPORTS.desktop.width, VIEWPORTS.desktop.height);
    await waitFor(() => expect(cardsOf(canvasElement).map(nameOf)).toEqual(names(25, 36)));
    expectPage(controlsOf(canvasElement)!, 3, 4);

    await parkPointer();
    await finish(canvasElement);
  });
});
