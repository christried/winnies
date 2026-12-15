import type { Mock } from "vitest";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import AppNav from "../../../app/components/app-nav.vue";
import WinniePicker from "../../../app/components/winnie-picker.vue";
import { finish, parkPointer, settled } from "../support/component-checks";
import { withDialect } from "../support/motion-play";
import { FAKE_START } from "../support/motion-surface";
import { mount } from "../support/mount";
import { CURRENT_WINNIE, LONG_NAME_WINNIE, MANY_WINNIES, OWNER, SHARE_URL, WINNIES } from "../support/shell-fixtures";
import { colourOf } from "../support/ui-kit";

// The Winnie picker of #395, frame 08a: the nav's menu of the Owner's Winnies, headed "Your Winnies", each with its
// creation date or, once its Total Timer has run, the day it was Last played (#569), a marker when it is Running and a
// check on the current one, and Create Winnie at the bottom, in the menu's footer: the nav's own button, always in view
// however long the list (#607). It only
// draws: the nav's container switches on `update:currentWinnie` and opens the Create Winnie modal on `create`.

type Spy = Mock<(...args: unknown[]) => unknown>;
interface Spied { "onUpdate:currentWinnie": Spy; "onCreate": Spy }
const spied = (args: unknown) => args as Spied;

const TRIGGER = `Switch Winnie, ${CURRENT_WINNIE.name}`;

/**
 * The picker on a page: a landmark with a heading, the picker at its top left as in the nav.
 *
 * @param title the landmark's name
 * @param args the test's props, the emit spies
 * @returns the page
 */
function page(title: string, args: Record<string, unknown>, winnies: readonly (typeof WINNIES)[number][] = WINNIES) {
  return h("div", {
    "role": "region",
    "aria-label": title,
    "style": "box-sizing:border-box;width:100%;min-height:520px;padding:24px 32px",
  }, [
    h("h1", { class: "sr-only" }, title),
    h(WinniePicker, {
      ...args,
      winnies: [...winnies],
      currentWinnie: CURRENT_WINNIE,
    }),
  ]);
}

/**
 * Expects `el` whole inside `box`, top and bottom.
 *
 * @param el the element
 * @param box the element it must not stick out of
 */
function expectWhole(el: HTMLElement, box: HTMLElement) {
  const inner = el.getBoundingClientRect();
  const outer = box.getBoundingClientRect();
  expect(inner.top).toBeGreaterThanOrEqual(outer.top - 1);
  expect(inner.bottom).toBeLessThanOrEqual(outer.bottom + 1);
}

/**
 * Opens the picker with its trigger and waits for its entrance to end.
 *
 * @param canvasElement the part's container
 * @returns the trigger and the open menu
 */
async function openPicker(canvasElement: HTMLElement) {
  const trigger = within(canvasElement).getByRole("button", { name: TRIGGER });
  await userEvent.click(trigger);
  const menu = await within(document.body).findByRole("menu", { name: TRIGGER });
  await settled();
  return { trigger, menu };
}

/** dd/mm/yy of an ISO timestamp, as the fixtures' dates are 18:00 UTC on the day. */
function day(iso: string) {
  return [
    iso.slice(8, 10),
    iso.slice(5, 7),
    iso.slice(2, 4),
  ];
}

/** Today's dd/mm/yy by the surface clock (`FAKE_START`, in the browser's time zone), which a Running Winnie shows. */
function today() {
  const now = new Date(FAKE_START);
  return [
    now.getDate(),
    now.getMonth() + 1,
    now.getFullYear() % 100,
  ].map(part => String(part).padStart(2, "0"));
}

/**
 * The line the picker shows for a fixture Winnie (#569): "created" until its Total Timer has run, then "played" with
 * today while it runs, or the day it was Last played.
 *
 * @param winnie the fixture Winnie
 * @param words the two words in the test's language
 * @param words.created the word before a creation date
 * @param words.played the word before a Last played date
 * @param separator what the language writes between day, month and year
 * @returns the line
 */
function line(winnie: (typeof WINNIES)[number], words: { created: string; played: string }, separator: string) {
  if (winnie.lastPlayedAt === null)
    return `${words.created} ${day(winnie.createdAt).join(separator)}`;
  return `${words.played} ${(winnie.totalRunningSince
    ? today()
    : day(winnie.lastPlayedAt)).join(separator)}`;
}

/**
 * Checks every Winnie's line in the open picker, and that the fixtures show both lines.
 *
 * @param menu the open menu
 * @param words the two words in the test's language
 * @param words.created the word before a creation date
 * @param words.played the word before a Last played date
 * @param separator what the language writes between day, month and year
 */
function expectLines(menu: HTMLElement, words: { created: string; played: string }, separator: string) {
  const items = within(menu).getAllByRole("menuitem");
  const lines = WINNIES.map(winnie => line(winnie, words, separator));
  lines.forEach((text, i) => expect(items[i]).toHaveTextContent(text));
  expect(lines.some(text => text.startsWith(words.created))).toBe(true);
  expect(lines.some(text => text.startsWith(words.played))).toBe(true);
}

/**
 * Both in German (#607): the list scrolls and "Winnie erstellen" stays whole below it, and with one Winnie it sits right
 * under it.
 *
 * @param name the test's name
 * @param winnies the Owner's Winnies
 * @param scrolls whether the list is longer than it shows
 */
function germanPicker(name: string, winnies: readonly (typeof WINNIES)[number][], scrolls: boolean) {
  it(name, async () => {
    const args = {
      "onUpdate:currentWinnie": vi.fn(),
      "onCreate": vi.fn(),
    };
    const canvasElement = await mount(() => page("Der Winnie-Picker", args, winnies), {
      motion: {},
      globals: { locale: "de" },
    });
    const trigger = `Winnie wechseln, ${CURRENT_WINNIE.name}`;
    await userEvent.click(within(canvasElement).getByRole("button", { name: trigger }));
    const menu = await within(document.body).findByRole("menu", { name: trigger });
    await settled();
    const list = menu.querySelector<HTMLElement>("[data-menu-list]")!;
    const create = within(menu).getByRole("menuitem", { name: "Winnie erstellen" });
    expect(list.scrollHeight > list.clientHeight).toBe(scrolls);
    expect(within(menu).getAllByRole("menuitem").at(-1)).toBe(create);
    expectWhole(create, menu);

    await parkPointer();
    await finish(canvasElement);
  });
}

describe("Shell/Winnie Picker", () => {
  it("open", async () => {
    const args = {
      "onUpdate:currentWinnie": vi.fn(),
      "onCreate": vi.fn(),
    };
    const canvasElement = await mount(() => page("The Winnie picker", args), { motion: {} });
    const { menu } = await openPicker(canvasElement);

    // Headed "Your Winnies", with no count.
    expect(within(menu).getByText("Your Winnies")).toBeInTheDocument();
    expect(menu.textContent).not.toMatch(/Your Winnies\s*·/);

    // Every Winnie, in the store's order, then Create Winnie at the bottom.
    const items = within(menu).getAllByRole("menuitem");
    expect(items).toHaveLength(WINNIES.length + 1);
    WINNIES.forEach((winnie, i) => {
      expect(items[i]).toHaveTextContent(winnie.name);
    });
    // The Running marker, named for a screen reader, only on a Winnie whose Total runs.
    const running = WINNIES.map((winnie, i) => [winnie, items[i]!] as const);
    for (const [, item] of running.filter(([winnie]) => winnie.totalRunningSince))
      expect(within(item).getByText("Running")).toBeInTheDocument();
    for (const [, item] of running.filter(([winnie]) => !winnie.totalRunningSince))
      expect(within(item).queryByText("Running")).toBeNull();
    expect(items.at(-1)).toHaveTextContent("Create Winnie");

    // "created" with the creation date until the Total Timer has run, then "played": today for a Running one, else the
    // day it was Last played (#569).
    expectLines(menu, { created: "created", played: "played" }, "/");
    expect(items[1]).toHaveTextContent("played 20/12/25");
    expect(items[2]).toHaveTextContent("created 30/11/25");

    // The current one is marked and takes the focus when the menu opens.
    expect(items[0]).toHaveAttribute("aria-current", "true");
    expect(items.filter(item => item.getAttribute("aria-current") === "true")).toHaveLength(1);
    expect(items[0]).toHaveFocus();

    await parkPointer();
    await finish(canvasElement);
    expect(spied(args)["onUpdate:currentWinnie"]).not.toHaveBeenCalled();
  });

  /** Both lines in German (#569): "erstellt" and "gespielt", the date with dots. */
  it("german", async () => {
    const args = {
      "onUpdate:currentWinnie": vi.fn(),
      "onCreate": vi.fn(),
    };
    const canvasElement = await mount(() => page("Der Winnie-Picker", args), {
      motion: {},
      globals: { locale: "de" },
    });
    const name = `Winnie wechseln, ${CURRENT_WINNIE.name}`;
    await userEvent.click(within(canvasElement).getByRole("button", { name }));
    const menu = await within(document.body).findByRole("menu", { name });
    await settled();

    expectLines(menu, { created: "erstellt", played: "gespielt" }, ".");
    expect(within(menu).getAllByRole("menuitem")[1]).toHaveTextContent("gespielt 20.12.25");
    expect(within(menu).getAllByRole("menuitem")[2]).toHaveTextContent("erstellt 30.11.25");

    await parkPointer();
    await finish(canvasElement);
  });

  it("keys", async () => {
    const args = {
      "onUpdate:currentWinnie": vi.fn(),
      "onCreate": vi.fn(),
    };
    const canvasElement = await mount(() => page("The Winnie picker, by keyboard", args), { motion: {} });
    let { trigger, menu } = await openPicker(canvasElement);
    const items = () => within(menu).getAllByRole("menuitem");

    // Arrows, Home, End and type-ahead.
    await userEvent.keyboard("{ArrowDown}");
    expect(items()[1]).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(items().at(-1)).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(items()[0]).toHaveFocus();
    await userEvent.keyboard("c");
    expect(items()[3]).toHaveTextContent("Cozy Sunday");
    expect(items()[3]).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(items()[2]).toHaveFocus();

    // Esc closes it and the focus is back on the trigger; nothing was picked.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    expect(trigger).toHaveFocus();
    expect(spied(args)["onUpdate:currentWinnie"]).not.toHaveBeenCalled();

    // A pick switches to that Winnie.
    ({ trigger, menu } = await openPicker(canvasElement));
    await userEvent.click(within(menu).getByRole("menuitem", { name: /Soulslike marathon/ }));
    expect(spied(args)["onUpdate:currentWinnie"]).toHaveBeenCalledOnce();
    expect(spied(args)["onUpdate:currentWinnie"]).toHaveBeenCalledWith(WINNIES[1]);
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    expect(trigger).toHaveFocus();

    // Picking the current one switches nothing.
    ({ menu } = await openPicker(canvasElement));
    await userEvent.keyboard("{Enter}");
    expect(spied(args)["onUpdate:currentWinnie"]).toHaveBeenCalledOnce();

    // Create Winnie asks for the Create Winnie modal, by a press, by Enter and by Space: it is the last stop of the keys.
    ({ menu } = await openPicker(canvasElement));
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Create Winnie" }));
    expect(spied(args).onCreate).toHaveBeenCalledOnce();
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    for (const key of ["{Enter}", " "]) {
      ({ trigger, menu } = await openPicker(canvasElement));
      await userEvent.keyboard("{End}");
      expect(within(menu).getByRole("menuitem", { name: "Create Winnie" })).toHaveFocus();
      await userEvent.keyboard(key);
      await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
      expect(trigger).toHaveFocus();
    }
    expect(spied(args).onCreate).toHaveBeenCalledTimes(3);

    await parkPointer();
    await finish(canvasElement);
  });

  /**
   * More Winnies than the list shows (#607): the list scrolls, and Create Winnie stays whole below it, scrolled or not. It
   * is the nav's own button, at the height of an item and the width of the menu.
   */
  it("many Winnies", async () => {
    const args = {
      "onUpdate:currentWinnie": vi.fn(),
      "onCreate": vi.fn(),
    };
    const canvasElement = await mount(() => page("The Winnie picker, many Winnies", args, MANY_WINNIES), { motion: {} });
    const { trigger, menu } = await openPicker(canvasElement);
    const list = menu.querySelector<HTMLElement>("[data-menu-list]")!;
    const create = within(menu).getByRole("menuitem", { name: "Create Winnie" });
    const items = within(menu).getAllByRole("menuitem");
    expect(items).toHaveLength(MANY_WINNIES.length + 1);
    expect(items.at(-1)).toBe(create);

    // The list scrolls, the menu does not, and Create Winnie is outside the list.
    expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
    expect(menu.scrollHeight).toBe(menu.clientHeight);
    expect(list.contains(create)).toBe(false);
    expectWhole(create, menu);

    // The nav's button: the pinned fill, the add icon, as tall as an item and as wide as the menu's inside.
    const item = items[0]!;
    expect(create.getBoundingClientRect().height).toBeCloseTo(item.getBoundingClientRect().height, 0);
    expect(create.getBoundingClientRect().width).toBeCloseTo(item.getBoundingClientRect().width, 0);
    expect(getComputedStyle(create).backgroundColor).toBe(colourOf("--color-pinned"));
    expect(create.querySelector("svg")).not.toBeNull();
    expect(create.querySelector("[data-menu-label]")).toHaveTextContent("Create Winnie");

    // Scrolled to the end, by the keys: the last Winnie is in the list's view, Create Winnie still whole.
    await userEvent.keyboard("{End}{ArrowUp}");
    const last = within(menu).getByRole("menuitem", {
      name: new RegExp(MANY_WINNIES.at(-1)!.name),
    });
    expect(last).toHaveFocus();
    await waitFor(() => expectWhole(last, list));
    expect(list.scrollTop).toBeGreaterThan(0);
    expectWhole(create, menu);

    // Type-ahead reaches it too, and Esc closes the menu.
    await userEvent.keyboard("{Home}c");
    expect(within(menu).getByRole("menuitem", { name: /Cozy Sunday/ })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    expect(trigger).toHaveFocus();
    expect(spied(args).onCreate).not.toHaveBeenCalled();

    // The picture is of the top of the list.
    await openPicker(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  /** One Winnie: no scrolling, Create Winnie right below it. */
  it("one Winnie", async () => {
    const args = {
      "onUpdate:currentWinnie": vi.fn(),
      "onCreate": vi.fn(),
    };
    const canvasElement = await mount(() => page("The Winnie picker, one Winnie", args, [CURRENT_WINNIE]), { motion: {} });
    const { menu } = await openPicker(canvasElement);
    const list = menu.querySelector<HTMLElement>("[data-menu-list]")!;
    expect(list.scrollHeight).toBe(list.clientHeight);
    const items = within(menu).getAllByRole("menuitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(items[1]).toHaveTextContent("Create Winnie");
    expect(items[1]).toHaveFocus();

    await parkPointer();
    await finish(canvasElement);
  });

  germanPicker("many Winnies, German", MANY_WINNIES, true);

  germanPicker("one Winnie, German", [CURRENT_WINNIE], false);

  it("cut name", async () => {
    const args = {
      "onUpdate:currentWinnie": vi.fn(),
      "onCreate": vi.fn(),
    };
    const canvasElement = await mount(() => page("The Winnie picker, a cut name", args), { motion: {} });
    const { menu } = await openPicker(canvasElement);
    const tooltips = () => [
      ...document.querySelectorAll<HTMLElement>("[role=\"tooltip\"]"),
    ]
      .filter(tip => tip.matches(":popover-open"));

    // The keyboard's focus on a short name shows no tooltip.
    await userEvent.keyboard("{ArrowDown}");
    expect(within(menu).getByRole("menuitem", { name: /Soulslike marathon/ })).toHaveFocus();
    await settled();
    expect(tooltips()).toHaveLength(0);

    // The 30-character name is cut, and the focus shows it whole. In the Workspace's dialect: under Broadcast no tooltip
    // ever shows (the Overlay has none, R10).
    await withDialect(null, async () => {
      await userEvent.keyboard("{End}{ArrowUp}");
      const long = within(menu).getByRole("menuitem", {
        name: new RegExp(LONG_NAME_WINNIE.name),
      });
      expect(long).toHaveFocus();
      await waitFor(() => expect(tooltips()).toHaveLength(1));
      expect(tooltips()[0]).toHaveTextContent(LONG_NAME_WINNIE.name);

      // Leaving it hides the tooltip.
      await userEvent.keyboard("{ArrowUp}");
      await waitFor(() => expect(tooltips()).toHaveLength(0));
    });

    await userEvent.keyboard("{Escape}");
    await parkPointer();
    await finish(canvasElement);
  });

  /** Frame 08a: the Workspace's nav across a full page, the picker open on its Winnies. */
  it("08a picker", async () => {
    const args = {
      "onUpdate:currentWinnie": vi.fn(),
      "onCreate": vi.fn(),
      "onSelect": vi.fn(),
      "onTheme": vi.fn(),
      "onSignIn": vi.fn(),
      "onSignOut": vi.fn(),
    };
    const canvasElement = await mount(() => h("main", {
      style: "box-sizing:border-box;min-height:100vh;width:100%;padding:24px 32px",
    }, [
      h("h1", { class: "sr-only" }, "Frame 08a, the Winnie picker"),
      h(AppNav, {
        ...args,
        form: "owner",
        themePreference: "system",
        user: OWNER,
        winnies: WINNIES,
        currentWinnie: CURRENT_WINNIE,
        shareUrl: SHARE_URL,
      }),
    ]), { motion: {} });
    const { menu } = await openPicker(canvasElement);
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Create Winnie" }));
    // The nav hands the picker's Create Winnie on as its own `create`.
    expect(spied(args).onCreate).toHaveBeenCalledOnce();
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());

    // The picture is the open picker.
    await openPicker(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });
});
