import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { VNode } from "vue";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import UiButton from "../../app/components/ui/button.vue";
import UiIconButton from "../../app/components/ui/icon-button.vue";
import UiMenuItem from "../../app/components/ui/menu-item.vue";
import UiMenu from "../../app/components/ui/menu.vue";
import { FALLBACK_MARGIN } from "../../app/utils/anchored-popover";
import { expectQuietAfter, finish, overflowWhileOpening, parkPointer, settled } from "../support/component-checks";
import { headingCss } from "../support/html";
import { frames, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { expectDockedSheet, PHONE } from "../support/phone";
import { realPointer } from "../support/real-pointer";
import { colourOf } from "../support/ui-kit";
import { t } from "../support/words";

// The app's own UiMenu and UiMenuItem (#313): the handoff's raised popover (03-components.md, `menu` and `menu-item`;
// the prototype where the reference CSS differs) that plays R04 on open and R05 on close, moves the focus with the
// keys of 07-accessibility.md, and gives it back to its trigger. Both components are here: an item cannot exist outside
// a menu, and axe wants a `role="menu"` around it. Every string below is story copy, not product copy.

const meta = {
  title: "UI/Menu",
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

// One spy per item. A story clears the ones it reads at its start: the module outlives a story.
const spies = {
  edit: fn(),
  add: fn(),
  pin: fn(),
  reset: fn(),
  duplicate: fn(),
  remove: fn(),
};
const clearSpies = () => Object.values(spies).forEach(spy => spy.mockClear());

/** The menu of a Challenge row: Reset timer is disabled, so the enabled order is Edit, Add counter, Pin, Duplicate, Delete. */
function plainItems(): VNode[] {
  return [
    h(UiMenuItem, { icon: "edit", onClick: spies.edit }, () => "Edit"),
    h(UiMenuItem, { icon: "exposure_plus_1", onClick: spies.add }, () => "Add counter"),
    h(UiMenuItem, { icon: "push_pin", onClick: spies.pin }, () => "Pin"),
    h(UiMenuItem, {
      icon: "restart_alt",
      disabled: true,
      meta: "soon",
      onClick: spies.reset,
    }, () => "Reset timer"),
    h(UiMenuItem, { icon: "control_point_duplicate", onClick: spies.duplicate }, () => "Duplicate"),
    h(UiMenuItem, { separator: true }),
    h(UiMenuItem, { icon: "delete", danger: true, onClick: spies.remove }, () => "Delete"),
  ];
}

/** Every state at once: the hover and focus rings are the story's hook classes, so the picture needs no pointer. */
function fullItems(): VNode[] {
  return [
    h(UiMenuItem, { icon: "edit", onClick: spies.edit }, () => "Edit"),
    h(UiMenuItem, { icon: "exposure_plus_1", class: "is-hover" }, () => "Add counter"),
    h(UiMenuItem, { icon: "push_pin", class: "is-focus" }, () => "Pin"),
    h(UiMenuItem, { icon: "restart_alt", disabled: true, meta: "soon" }, () => "Reset timer"),
    h(UiMenuItem, { icon: "control_point_duplicate", meta: "Ctrl+D" }, () => "Duplicate"),
    h(UiMenuItem, { current: true }, () => "Kitty vs. the world"),
    h(UiMenuItem, { separator: true }),
    h(UiMenuItem, { icon: "delete", danger: true }, () => "Delete"),
  ];
}

/** The trigger every menu of a story binds: a ghost icon button, as the Challenge rows have. */
function iconTrigger(label: string) {
  return ({ trigger }: { trigger: Record<string, unknown> }) => h(UiIconButton, {
    ...trigger,
    icon: "more_vert",
    label,
    variant: "ghost",
  });
}

function menu(props: Record<string, unknown>, items: VNode[], label = "Open menu") {
  return h(UiMenu, props, {
    trigger: iconTrigger(label),
    default: () => items,
  });
}

// The page is a landmark with a heading on a surface panel, so no text sits on the dialect backdrop (axe cannot judge
// contrast over it). The tall panel keeps the open menu inside the body the picture is cut from; the triggers sit at
// the right, so a menu that lines up with their right edge (`align="end"`, the default) opens into the page.
function page(title: string, ...body: VNode[]) {
  return h("section", {
    "aria-label": title,
    "style": "display:flex;flex-direction:column;align-items:flex-start;gap:16px;padding:24px",
  }, [
    h("div", {
      style: "display:flex;flex-direction:column;align-items:flex-start;gap:16px;padding:16px 20px;min-height:420px;"
        + "min-width:min(100%,440px);background:var(--color-surface);border-radius:var(--radius-xl)",
    }, [
      h("h1", { style: `${headingCss};font-size:var(--text-4xl);padding:0` }, title),
      h("div", { style: "display:flex;gap:12px;align-items:center;align-self:flex-end" }, [
        ...body,
        h(UiButton, {}, () => "After"),
      ]),
    ]),
  ]);
}

// The trigger is a `UiIconButton`, which draws a tooltip (#311) in front of the menu's own popover: it is not the wrapper.
const wrapperOf = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[popover]:not([role=\"tooltip\"])")!;
const triggerOf = (canvasElement: HTMLElement, name = "Open menu") => within(canvasElement).getByRole("button", { name });
const afterOf = (canvasElement: HTMLElement) => within(canvasElement).getByRole("button", { name: "After" });
const isOpen = (wrapper: HTMLElement) => wrapper.matches(":popover-open");

/** Opens the menu with its trigger, as a person does, and waits until the panel is there. */
async function openByClick(canvasElement: HTMLElement, name = "Open menu") {
  await userEvent.click(triggerOf(canvasElement, name));
  return within(canvasElement).findByRole("menu", { name });
}

/** Opens the menu with ArrowDown on its trigger, which is where the keyboard starts. */
async function openByKey(canvasElement: HTMLElement, name = "Open menu") {
  triggerOf(canvasElement, name).focus();
  await userEvent.keyboard("{ArrowDown}");
  return within(canvasElement).findByRole("menu", { name });
}

/** R05 plays, then the popover leaves the top layer: waits for that. */
async function expectClosed(canvasElement: HTMLElement, wrapper = wrapperOf(canvasElement)) {
  await waitFor(() => expect(isOpen(wrapper)).toBe(false));
  expect(within(canvasElement).queryByRole("menu")).toBeNull();
}

const item = (menuEl: HTMLElement, name: string | RegExp) => within(menuEl).getByRole("menuitem", { name });

/**
 * Expects an `align="end"` panel where it goes on a page of any width (#376). Its right edge is on the trigger's right
 * edge where the page has room for the whole panel left of that edge, as the runner's 1440px page has. Where it has not,
 * as a phone's 390px page, the panel moves right just as far as it takes to stay whole on the page: its left edge is at
 * `edge`, which is 0 with anchor positioning (the browser keeps it in the viewport) and the fallback's margin without.
 * @param panel the open menu
 * @param trigger its trigger
 * @param edge the least distance of the panel's left edge from the viewport's
 */
function expectEndAligned(panel: HTMLElement, trigger: HTMLElement, edge: number) {
  const box = panel.getBoundingClientRect();
  const expectedLeft = Math.max(edge, trigger.getBoundingClientRect().right - box.width);
  expect(Math.abs(box.left - expectedLeft)).toBeLessThanOrEqual(1);
}

export const Closed: Story = {
  render: () => () => page("Menu closed", menu({}, plainItems())),
  async play({ canvasElement }) {
    const trigger = triggerOf(canvasElement);
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(document.getElementById(trigger.getAttribute("aria-controls")!)).not.toBeNull();
    expect(within(canvasElement).queryByRole("menu")).toBeNull();
    expect(isOpen(wrapperOf(canvasElement))).toBe(false);

    await parkPointer();
    await finish(canvasElement);
  },
};

export const Open: Story = {
  render: () => () => page("Menu open", menu({ heading: "Logged in as Kitty" }, fullItems())),
  async play({ canvasElement }) {
    const trigger = triggerOf(canvasElement);
    const panel = await openByClick(canvasElement);
    await settled();

    const wrapper = wrapperOf(canvasElement);
    expect(isOpen(wrapper)).toBe(true);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(trigger.getAttribute("aria-controls")).toBe(wrapper.id);

    // Items are menuitems and the rule is the one separator; the heading is text, not an item.
    expect(within(panel).getAllByRole("menuitem")).toHaveLength(7);
    expect(within(panel).getAllByRole("separator")).toHaveLength(1);
    expect(within(panel).getByText("Logged in as Kitty")).toBeInTheDocument();

    // Opening puts the focus on the marked item (07-accessibility.md, Menus), here "Kitty vs. the world".
    const current = item(panel, "Kitty vs. the world");
    expect(current).toHaveFocus();
    expect(current).toHaveAttribute("aria-current", "true");
    expect(panel.querySelectorAll("[aria-current]")).toHaveLength(1);
    expect(item(panel, /^Reset timer/)).toBeDisabled();

    // Placed below the trigger with its right edge on the trigger's right edge (`align="end"`) where the page has room, 260px wide.
    const box = panel.getBoundingClientRect();
    expect(box.top).toBeGreaterThanOrEqual(trigger.getBoundingClientRect().bottom);
    expectEndAligned(panel, trigger, 0);
    expect(box.width).toBeCloseTo(260, 0);

    // The danger item is Cherry.
    expect(getComputedStyle(item(panel, "Delete")).color).toBe(colourOf("--color-danger-text"));
    expect(getComputedStyle(item(panel, "Edit")).color).not.toBe(colourOf("--color-danger-text"));

    // A real hover fills the item with the sunken colour: `userEvent` of "storybook/test" cannot drive `:hover`.
    const sunken = colourOf("--color-surface-sunken", "backgroundColor");
    const edit = item(panel, "Edit");
    expect(getComputedStyle(edit).backgroundColor).not.toBe(sunken);
    const pointer = await realPointer();
    if (pointer) {
      await pointer.hover(edit);
      expect(getComputedStyle(edit).backgroundColor).toBe(sunken);
    }

    // The picture is of the open menu: hover and focus are the hook classes of `fullItems`.
    await parkPointer();
    await finish(canvasElement);
    expect(isOpen(wrapper)).toBe(true);
  },
};

export const Navigation: Story = {
  render: () => () => page("Menu navigation", menu({}, plainItems())),
  async play({ canvasElement }) {
    clearSpies();
    await withMotion("full", async () => {
      // ArrowDown on the trigger opens it and focuses the first item.
      const panel = await openByKey(canvasElement);
      const edit = item(panel, "Edit");
      await waitFor(() => expect(edit).toHaveFocus());

      // Down thrice: Add counter, Pin, and Duplicate, because Reset timer is disabled.
      await userEvent.keyboard("{ArrowDown}");
      expect(item(panel, "Add counter")).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      expect(item(panel, "Pin")).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      expect(item(panel, "Duplicate")).toHaveFocus();

      // The ends wrap, and Home and End jump.
      await userEvent.keyboard("{Home}");
      expect(edit).toHaveFocus();
      await userEvent.keyboard("{ArrowUp}");
      expect(item(panel, "Delete")).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      expect(edit).toHaveFocus();
      await userEvent.keyboard("{End}");
      expect(item(panel, "Delete")).toHaveFocus();
      await userEvent.keyboard("{Home}");
      expect(edit).toHaveFocus();

      // Type-ahead: one letter, the next match after the focused item, wrapping, case-insensitive.
      await userEvent.keyboard("d");
      expect(item(panel, "Duplicate")).toHaveFocus();
      await userEvent.keyboard("d");
      expect(item(panel, "Delete")).toHaveFocus();
      await userEvent.keyboard("d");
      expect(item(panel, "Duplicate")).toHaveFocus();
      await userEvent.keyboard("D");
      expect(item(panel, "Delete")).toHaveFocus();
      await userEvent.keyboard("p");
      expect(item(panel, "Pin")).toHaveFocus();
      // The only "r" is the disabled Reset timer: nothing moves.
      await userEvent.keyboard("r");
      expect(item(panel, "Pin")).toHaveFocus();
      await userEvent.keyboard("a");
      expect(item(panel, "Add counter")).toHaveFocus();
      await userEvent.keyboard("e");
      expect(edit).toHaveFocus();

      // A click, Enter and Space each choose the item once and close the menu.
      await userEvent.click(edit);
      expect(spies.edit).toHaveBeenCalledTimes(1);
      await expectClosed(canvasElement);

      await openByKey(canvasElement);
      await waitFor(() => expect(item(within(canvasElement).getByRole("menu"), "Edit")).toHaveFocus());
      await userEvent.keyboard("{Enter}");
      expect(spies.edit).toHaveBeenCalledTimes(2);
      await expectClosed(canvasElement);

      await openByKey(canvasElement);
      await waitFor(() => expect(item(within(canvasElement).getByRole("menu"), "Edit")).toHaveFocus());
      await userEvent.keyboard(" ");
      expect(spies.edit).toHaveBeenCalledTimes(3);
      await expectClosed(canvasElement);

      // The picture is of the open menu with Pin focused (the ring is the hook class below, drawn by the focus itself).
      const again = await openByKey(canvasElement);
      await waitFor(() => expect(item(again, "Edit")).toHaveFocus());
      await userEvent.keyboard("{ArrowDown}{ArrowDown}");
      expect(item(again, "Pin")).toHaveFocus();
      await settled();
    });
    await parkPointer();
    await finish(canvasElement);
    await withMotion("full", async () => {
      expect(isOpen(wrapperOf(canvasElement))).toBe(true);
    });
  },
};

export const Dismiss: Story = {
  render: () => () => page("Menu dismiss", menu({}, plainItems())),
  async play({ canvasElement }) {
    clearSpies();
    await withMotion("full", async () => {
      const trigger = triggerOf(canvasElement);

      // Esc closes it and the focus is on the trigger.
      await openByClick(canvasElement);
      await userEvent.keyboard("{Escape}");
      await expectClosed(canvasElement);
      expect(trigger).toHaveFocus();

      // A click elsewhere closes it and does not pull the focus back: the click took it.
      await openByClick(canvasElement);
      await userEvent.click(document.body);
      await expectClosed(canvasElement);
      expect(trigger).not.toHaveFocus();

      // Choosing an item: its handler ran once, and the focus is on the trigger (the item's own handler runs after).
      // What holds the focus when the handler runs is what a Rename's input or a Delete's modal would start from.
      let heldAtCall: Element | null = null;
      spies.pin.mockImplementationOnce(() => {
        heldAtCall = document.activeElement;
      });
      const panel = await openByClick(canvasElement);
      await userEvent.click(item(panel, "Pin"));
      expect(spies.pin).toHaveBeenCalledTimes(1);
      expect(heldAtCall).toBe(trigger);
      await expectClosed(canvasElement);
      expect(trigger).toHaveFocus();

      // Tab closes it and goes on from the trigger, to the button after it.
      await openByClick(canvasElement);
      await userEvent.tab();
      await expectClosed(canvasElement);
      expect(afterOf(canvasElement)).toHaveFocus();

      // The trigger toggles: a second click closes it.
      await userEvent.click(trigger);
      await within(canvasElement).findByRole("menu");
      await userEvent.click(trigger);
      await expectClosed(canvasElement);

      // A disabled item takes no click and the menu stays open.
      const open = await openByClick(canvasElement);
      await userEvent.click(item(open, /^Reset timer/));
      await frames(3);
      expect(spies.reset).not.toHaveBeenCalled();
      expect(isOpen(wrapperOf(canvasElement))).toBe(true);
      expect(within(canvasElement).getByRole("menu")).toBeInTheDocument();

      // Esc and ArrowDown at once: one menu, open, with the focus in it.
      await userEvent.keyboard("{Escape}");
      await userEvent.keyboard("{ArrowDown}");
      await waitFor(() => expect(within(canvasElement).getAllByRole("menu")).toHaveLength(1));
      await waitFor(() => expect(item(within(canvasElement).getByRole("menu"), "Edit")).toHaveFocus());
      expect(isOpen(wrapperOf(canvasElement))).toBe(true);

      // The picture is of the closed menu.
      await userEvent.keyboard("{Escape}");
      await expectClosed(canvasElement);
    });
    await parkPointer();
    await finish(canvasElement);
  },
};

// An item with `to` is a link (#584, the account menu's Admin): the same look, found by the keys like any item, and
// both Enter and Space are its click. The story stops the click from leaving the page.
const linkChosen = fn();
export const LinkItem: Story = {
  render: () => () => page("Menu with a link", menu({}, [
    h(UiMenuItem, { icon: "edit", onClick: spies.edit }, () => "Edit"),
    h(UiMenuItem, {
      icon: "open_in_new",
      to: "/somewhere",
      onClick: (event: MouseEvent) => {
        event.preventDefault();
        linkChosen();
      },
    }, () => "Somewhere"),
  ])),
  async play({ canvasElement }) {
    clearSpies();
    linkChosen.mockClear();

    let panel = await openByKey(canvasElement);
    const link = item(panel, "Somewhere");
    expect(link.tagName).toBe("A");
    expect(link).toHaveAttribute("href", "/somewhere");
    // As tall and as wide as the button item beside it, once R04 has played.
    await settled();
    const [first, second] = [
      item(panel, "Edit").getBoundingClientRect(),
      link.getBoundingClientRect(),
    ];
    expect([second.width, second.height].map(Math.round)).toEqual([first.width, first.height].map(Math.round));
    expect(Math.round(second.height)).toBe(44);
    expect(getComputedStyle(link).textDecorationLine).toBe("none");

    // ArrowDown reaches it, Space chooses it, and the menu closes onto its trigger.
    await waitFor(() => expect(item(panel, "Edit")).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}");
    expect(link).toHaveFocus();
    await userEvent.keyboard(" ");
    expect(linkChosen).toHaveBeenCalledOnce();
    await expectClosed(canvasElement);
    expect(triggerOf(canvasElement)).toHaveFocus();

    // Enter chooses it too, once.
    panel = await openByKey(canvasElement);
    await waitFor(() => expect(item(panel, "Edit")).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(linkChosen).toHaveBeenCalledTimes(2);
    expect(spies.edit).not.toHaveBeenCalled();
    await expectClosed(canvasElement);

    // The picture is the open menu.
    await openByClick(canvasElement);
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Motion: Story = {
  render: () => () => page("Menu motion", menu({}, plainItems())),
  async play({ canvasElement }) {
    // Reduced first: it opens and closes at once and the engine starts nothing.
    await expectQuietAfter(async () => {
      await openByClick(canvasElement);
      await userEvent.keyboard("{Escape}");
      await expectClosed(canvasElement);
    });

    await withMotion("full", async () => {
      const panel = await openByClick(canvasElement);
      const wrapper = wrapperOf(canvasElement);
      // R04: the panel's own animation and one for each of its seven children.
      expect(panel.getAnimations({ subtree: true })).toHaveLength(1 + 7);
      await settled();

      // R05 plays on a popover that is still in the top layer: it leaves only after the animation has ended.
      await userEvent.keyboard("{Escape}");
      await frames(1);
      const leaving = wrapper.getAnimations({ subtree: true }).filter(a => a.playState === "running");
      expect(leaving.length).toBeGreaterThan(0);
      expect(isOpen(wrapper)).toBe(true);
      await Promise.all(leaving.map(a => a.finished));
      await expectClosed(canvasElement, wrapper);

      // R04 lifts the items into place inside the panel's padding: no frame of it draws a scrollbar (#570).
      expect(await overflowWhileOpening(() => openByClick(canvasElement).then(() => undefined))).toBe(0);
      await userEvent.keyboard("{Escape}");
      await expectClosed(canvasElement, wrapper);
    });
    await parkPointer();
    await finish(canvasElement);
  },
};

const WINNIES = [
  "Kitty vs. the world",
  "Hollow Knight Any%",
  "Extremely Long Winnie Name Run",
  "Elden Ring Randomizer",
  "Celeste Farewell",
  "Tunic Blindfolded",
  "Hades II Hell Mode",
  "Outer Wilds Speedrun",
  "Dark Souls No Hit",
  "Portal Glitchless",
  "Spelunky 2 Eggplant",
  "Pizza Tower Pacifist",
];

export const Wide: Story = {
  render: () => () => page(
    "Menu wide",
    h(UiMenu, { wide: true, align: "start" }, {
      trigger: ({ trigger }: { trigger: Record<string, unknown> }) => h(UiButton, {
        ...trigger,
        variant: "secondary",
        trailingIcon: "expand_more",
      }, () => "Kitty vs. the world"),
      default: () => WINNIES.map((name, i) => h(UiMenuItem, { current: i === 1, meta: "12.11.2026" }, () => name)),
      footer: () => h(UiMenuItem, { icon: "add", onClick: spies.add }, () => "New Winnie"),
    }),
  ),
  async play({ canvasElement }) {
    const trigger = triggerOf(canvasElement, "Kitty vs. the world");
    const panel = await openByClick(canvasElement, "Kitty vs. the world");
    await settled();

    // The marked item takes the focus and the panel's left edge is the trigger's: `align="start"`, 340px wide.
    expect(item(panel, /^Hollow Knight/)).toHaveFocus();
    const box = panel.getBoundingClientRect();
    expect(box.width).toBeCloseTo(340, 0);
    expect(Math.abs(box.left - trigger.getBoundingClientRect().left)).toBeLessThanOrEqual(1);

    // A name of 30 characters is cut with an ellipsis, not wrapped.
    const long = item(panel, /^Extremely Long/).querySelector<HTMLElement>("[data-menu-label]")!;
    expect(long.scrollWidth).toBeGreaterThan(long.clientWidth);

    // Twelve items are more than the panel shows: it is capped, and only its list scrolls (#607). The footer sits below
    // the list, whole inside the panel, at the top of the list and at its end.
    const list = panel.querySelector<HTMLElement>("[data-menu-list]")!;
    const footer = item(panel, "New Winnie");
    const whole = (el: HTMLElement, box: HTMLElement) => {
      const { top, bottom } = el.getBoundingClientRect();
      const outer = box.getBoundingClientRect();
      expect(top).toBeGreaterThanOrEqual(outer.top - 1);
      expect(bottom).toBeLessThanOrEqual(outer.bottom + 1);
    };
    expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
    expect(panel.scrollHeight).toBe(panel.clientHeight);
    expect(list.contains(footer)).toBe(false);
    whole(footer, panel);
    expect(footer.getBoundingClientRect().top).toBeGreaterThanOrEqual(list.getBoundingClientRect().bottom - 1);

    // End is the footer, the menu's last stop; ArrowUp from it is the list's last item, scrolled into the list's view.
    await userEvent.keyboard("{End}");
    expect(footer).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    const last = item(panel, /^Pizza Tower/);
    expect(last).toHaveFocus();
    await waitFor(() => whole(last, list));
    whole(footer, panel);

    // ArrowDown from the last item is the footer again, Enter presses it and closes the menu.
    spies.add.mockClear();
    await userEvent.keyboard("{ArrowDown}");
    expect(footer).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(spies.add).toHaveBeenCalledOnce();
    await expectClosed(canvasElement);
    expect(trigger).toHaveFocus();

    // The picture is of the top of the list.
    await openByClick(canvasElement, "Kitty vs. the world");
    await settled();
    await parkPointer();
    await finish(canvasElement);
    expect(isOpen(wrapperOf(canvasElement))).toBe(true);
  },
};

export const Edges: Story = {
  render: () => () => page(
    "Menu edges",
    menu({}, [], "Empty"),
    menu({}, [
      h(UiMenuItem, { icon: "edit" }, () => "Only"),
    ], "Single"),
    menu({}, [
      h(UiMenuItem, { icon: "edit", disabled: true }, () => "First"),
      h(UiMenuItem, { icon: "delete", disabled: true }, () => "Second"),
    ], "Locked"),
  ),
  async play({ canvasElement }) {
    const cases = [
      {
        name: "Empty",
        focused: (panel: HTMLElement) => panel,
      },
      {
        name: "Single",
        focused: (panel: HTMLElement) => item(panel, "Only"),
      },
      {
        name: "Locked",
        focused: (panel: HTMLElement) => panel,
      },
    ];
    for (const { name, focused } of cases) {
      const panel = await openByClick(canvasElement, name);
      const wrapper = panel.parentElement!;
      await waitFor(() => expect(focused(panel)).toHaveFocus());
      // No key moves a focus that has nowhere to go.
      await userEvent.keyboard("{ArrowDown}{ArrowUp}{Home}{End}");
      expect(focused(panel)).toHaveFocus();
      await userEvent.keyboard("{Escape}");
      await expectClosed(canvasElement, wrapper);
      expect(triggerOf(canvasElement, name)).toHaveFocus();
    }
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Fallback: Story = {
  render: () => () => page("Menu fallback", menu({ anchored: false }, plainItems())),
  async play({ canvasElement }) {
    const trigger = triggerOf(canvasElement);
    // The fallback measures the trigger once, when the menu opens. The heading and the buttons are in the display font, so
    // a font that arrives later moves the trigger from under the menu (#376): the page is laid out in its own fonts first.
    await frames();
    await document.fonts.ready;
    const panel = await openByClick(canvasElement);
    await settled();

    // Without anchor positioning the wrapper is put with a fixed `top` and `left`, below the trigger and lined up on its
    // right where the page has room.
    const wrapper = wrapperOf(canvasElement);
    expect(wrapper.style.top).not.toBe("");
    expect(wrapper.style.left).not.toBe("");
    expect(panel.getBoundingClientRect().top).toBeGreaterThanOrEqual(trigger.getBoundingClientRect().bottom);
    expectEndAligned(panel, trigger, FALLBACK_MARGIN);

    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
    expect(trigger).toHaveFocus();

    // The picture is of the closed menu, as the other plays that end closed.
    await parkPointer();
    await finish(canvasElement);
  },
};

// On a phone (#673, frames 08a to 08e -phone): below 640px the menu opens as a sheet docked to the bottom edge at the
// full width, titled by its heading, with the same keys. The scrim, the close button, Esc and a choice close it, and the
// focus goes back to the trigger.
export const SheetOnAPhone: Story = {
  render: () => () => page("Menu on a phone", menu({ heading: "Logged in as Kitty" }, fullItems())),
  parameters: PHONE,
  async play({ canvasElement }) {
    const trigger = triggerOf(canvasElement);
    let panel = await openByClick(canvasElement);
    await settled();
    await expectDockedSheet(panel);
    const sheet = panel.closest<HTMLElement>("[data-sheet-dialog]")!;
    expect(sheet).toHaveAccessibleName("Logged in as Kitty");
    // The heading is the sheet's title, not a line of the list.
    expect(within(panel).queryByText("Logged in as Kitty")).toBeNull();
    // The keys are the menu's: the marked item has the focus, ArrowDown moves it on.
    await waitFor(() => expect(item(panel, "Kitty vs. the world")).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}");
    expect(item(panel, "Delete")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(canvasElement).queryByRole("menu")).toBeNull());
    expect(trigger).toHaveFocus();

    panel = await openByClick(canvasElement);
    await settled();
    await userEvent.click(within(panel.closest<HTMLElement>("[data-sheet-dialog]")!).getByRole("button", {
      name: t("common.close"),
    }));
    await waitFor(() => expect(within(canvasElement).queryByRole("menu")).toBeNull());
    expect(trigger).toHaveFocus();

    await parkPointer();
    await finish(canvasElement);
  },
};
